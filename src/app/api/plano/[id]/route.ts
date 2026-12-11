import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { z } from "zod"
import { authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { verifyPlanoToken, type PlanoFinanceiroPayload } from "@/lib/plano-financeiro"

export const dynamic = "force-dynamic"
export const revalidate = 0

function isAdmin(user: { role?: string | null; email?: string | null } | null): boolean {
    if (!user) return false
    return user.role === "ADMIN" || Boolean(user.email?.toLowerCase().includes("lucas"))
}

const patchSchema = z.object({
    status: z.enum(["rascunho", "em_revisao", "publicado"]).optional(),
    recomendacoes: z
        .object({
            m1: z.array(z.string()),
            m2: z.array(z.string()),
            m3: z.array(z.string()),
            m4: z.array(z.string()),
            m5: z.array(z.string()),
            m6: z.array(z.string()),
            carteira: z.array(z.string()),
        })
        .optional(),
    acoes: z
        .array(
            z.tuple([
                z.enum(["Alta", "Média", "Baixa"]),
                z.string().min(1),
                z.string().min(1),
                z.string().min(1),
            ])
        )
        .optional(),
    aliquotaItcmd: z.number().min(0).max(20).optional(),
    proximaRevisao: z.string().min(4).max(30).optional(),
})

export async function GET(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params
        const url = new URL(req.url)
        const token = url.searchParams.get("token")

        const plano = await prisma.planoFinanceiro.findUnique({
            where: { id },
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
        })

        if (!plano) {
            return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 })
        }

        // 1. Verifica token assinado de uso temporário
        const verified = verifyPlanoToken(token, id)
        if (!verified) {
            // 2. Caso contrário exige sessão do dono ou administrador
            const session = await getServerSession(authOptions)
            if (!session?.user?.email) {
                return NextResponse.json({ error: "Não autorizado." }, { status: 401 })
            }
            const currentUser = await prisma.user.findUnique({
                where: { email: session.user.email },
            })
            const allowed =
                currentUser &&
                (currentUser.id === plano.userId || isAdmin(currentUser))
            if (!allowed) {
                return NextResponse.json({ error: "Acesso negado a este plano." }, { status: 403 })
            }
        }

        return NextResponse.json(plano)
    } catch (error) {
        console.error("GET /api/plano/[id] error:", error)
        return NextResponse.json({ error: "Erro ao consultar plano." }, { status: 500 })
    }
}

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params
        const session = await getServerSession(authOptions)
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Não autorizado." }, { status: 401 })
        }

        const currentUser = await prisma.user.findUnique({
            where: { email: session.user.email },
        })
        if (!isAdmin(currentUser)) {
            return NextResponse.json(
                { error: "Apenas o planejador responsável pode editar ou publicar planos." },
                { status: 403 }
            )
        }

        const plano = await prisma.planoFinanceiro.findUnique({ where: { id } })
        if (!plano) {
            return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 })
        }

        const raw = await req.json()
        const parsed = patchSchema.safeParse(raw)
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Dados de atualização inválidos.", details: parsed.error.flatten() },
                { status: 400 }
            )
        }

        const existingPayload = plano.payload as unknown as PlanoFinanceiroPayload
        const updatedPayload: PlanoFinanceiroPayload = {
            ...existingPayload,
            documento: {
                ...existingPayload.documento,
                proximaRevisao: parsed.data.proximaRevisao ?? existingPayload.documento.proximaRevisao,
                exemplo: false,
            },
            legado: {
                ...existingPayload.legado,
                aliquotaItcmd:
                    typeof parsed.data.aliquotaItcmd === "number"
                        ? parsed.data.aliquotaItcmd
                        : existingPayload.legado.aliquotaItcmd,
            },
            recomendacoes: parsed.data.recomendacoes ?? existingPayload.recomendacoes,
            acoes: parsed.data.acoes ?? existingPayload.acoes,
        }

        const nextStatus = parsed.data.status ?? plano.status
        const isPublishing = nextStatus === "publicado"

        const updated = await prisma.planoFinanceiro.update({
            where: { id },
            data: {
                status: nextStatus,
                payload: updatedPayload as any,
                revisadoPor: currentUser?.name || currentUser?.email || "Lucas Matos",
                ...(isPublishing ? { publicadoEm: plano.publicadoEm ?? new Date() } : {}),
            },
        })

        return NextResponse.json(updated)
    } catch (error) {
        console.error("PATCH /api/plano/[id] error:", error)
        return NextResponse.json({ error: "Erro ao atualizar plano." }, { status: 500 })
    }
}

export async function DELETE(
    _req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params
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
        await prisma.planoFinanceiro.delete({ where: { id } })
        return NextResponse.json({ deleted: true })
    } catch (error) {
        console.error("DELETE /api/plano/[id] error:", error)
        return NextResponse.json({ error: "Erro ao remover plano." }, { status: 500 })
    }
}
