import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import {
    buildChecklistFromUser,
    montarPlanoFinanceiro,
    type PlanoStatus,
} from "@/lib/plano-financeiro"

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

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            include: {
                profile: true,
                financialPlan: true,
                assets: true,
                planosFinanceiros: {
                    orderBy: { versao: "desc" },
                    select: {
                        id: true,
                        versao: true,
                        dataBase: true,
                        status: true,
                        revisadoPor: true,
                        publicadoEm: true,
                        downloadCount: true,
                        lastDownloadedAt: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                },
            },
        })

        if (!user) {
            return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 })
        }

        const checklist = buildChecklistFromUser(user)

        return NextResponse.json({
            checklist,
            planos: user.planosFinanceiros,
            isAdmin: isAdmin(user),
            clienteNome: user.name || user.email,
        })
    } catch (error) {
        console.error("GET /api/plano error:", error)
        return NextResponse.json(
            { error: "Erro ao carregar dados do seu plano financeiro." },
            { status: 500 }
        )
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
        if (!currentUser) {
            return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 })
        }

        let body: { userId?: string; status?: PlanoStatus } = {}
        try {
            body = await req.json()
        } catch {
            body = {}
        }

        const admin = isAdmin(currentUser)
        const targetUserId = body.userId && admin ? body.userId : currentUser.id
        const desiredStatus: PlanoStatus =
            admin && body.status && ["rascunho", "em_revisao"].includes(body.status)
                ? body.status
                : "em_revisao"

        const latest = await prisma.planoFinanceiro.findFirst({
            where: { userId: targetUserId },
            orderBy: { versao: "desc" },
            select: { versao: true },
        })
        const nextVersao = (latest?.versao ?? 0) + 1

        const payload = await montarPlanoFinanceiro(targetUserId, nextVersao)

        const created = await prisma.planoFinanceiro.create({
            data: {
                userId: targetUserId,
                versao: nextVersao,
                dataBase: new Date(),
                status: desiredStatus,
                payload: payload as any,
            },
        })

        return NextResponse.json(
            {
                id: created.id,
                versao: created.versao,
                status: created.status,
                dataBase: created.dataBase,
                createdAt: created.createdAt,
            },
            { status: 201 }
        )
    } catch (error) {
        console.error("POST /api/plano error:", error)
        return NextResponse.json(
            { error: "Não foi possível gerar o snapshot do planejamento financeiro." },
            { status: 500 }
        )
    }
}
