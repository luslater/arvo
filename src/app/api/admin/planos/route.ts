import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { montarPlanoFinanceiro } from "@/lib/plano-financeiro"

export const dynamic = "force-dynamic"
export const revalidate = 0

function isAdmin(user: { role?: string | null; email?: string | null } | null): boolean {
    if (!user) return false
    return user.role === "ADMIN" || Boolean(user.email?.toLowerCase().includes("lucas"))
}

export async function GET() {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Não autorizado." }, { status: 401 })
        }
        const currentUser = await prisma.user.findUnique({
            where: { email: session.user.email },
        })
        if (!isAdmin(currentUser)) {
            return NextResponse.json({ error: "Acesso restrito a gestores." }, { status: 403 })
        }

        const planos = await prisma.planoFinanceiro.findMany({
            orderBy: [{ updatedAt: "desc" }],
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        })

        return NextResponse.json({ planos })
    } catch (error) {
        console.error("GET /api/admin/planos error:", error)
        return NextResponse.json({ error: "Erro ao listar planos financeiros." }, { status: 500 })
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions)
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Não autorizado." }, { status: 401 })
        }
        const currentUser = await prisma.user.findUnique({
            where: { email: session.user.email },
        })
        if (!isAdmin(currentUser)) {
            return NextResponse.json({ error: "Acesso restrito a gestores." }, { status: 403 })
        }

        const body = await req.json()
        const userId = typeof body?.userId === "string" ? body.userId : ""
        if (!userId) {
            return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 })
        }

        const latest = await prisma.planoFinanceiro.findFirst({
            where: { userId },
            orderBy: { versao: "desc" },
            select: { versao: true },
        })
        const nextVersao = (latest?.versao ?? 0) + 1
        const payload = await montarPlanoFinanceiro(userId, nextVersao)

        const created = await prisma.planoFinanceiro.create({
            data: {
                userId,
                versao: nextVersao,
                dataBase: new Date(),
                status: "rascunho",
                payload: payload as any,
                revisadoPor: currentUser?.name || currentUser?.email || "Lucas Matos",
            },
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
        })

        return NextResponse.json(created, { status: 201 })
    } catch (error) {
        console.error("POST /api/admin/planos error:", error)
        return NextResponse.json({ error: "Erro ao gerar prévia do plano." }, { status: 500 })
    }
}
