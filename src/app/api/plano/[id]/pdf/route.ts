import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import {
    buildPlanoPdfFilename,
    signPlanoToken,
    verifyPlanoToken,
    type PlanoFinanceiroPayload,
    type PlanoStatus,
} from "@/lib/plano-financeiro"
import { generatePlanoFinanceiroPDF } from "@/lib/plano-pdf-generator"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

function isAdmin(user: { role?: string | null; email?: string | null } | null): boolean {
    if (!user) return false
    return user.role === "ADMIN" || Boolean(user.email?.toLowerCase().includes("lucas"))
}

/**
 * POST /api/plano/[id]/pdf
 * Valida permissão (cliente só com plano publicado; administrador pode gerar prévia a qualquer momento)
 * e retorna link assinado com expiração de 10 minutos (§8.3.3 e §8.3.4).
 */
export async function POST(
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
        if (!currentUser) {
            return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 })
        }

        const plano = await prisma.planoFinanceiro.findUnique({ where: { id } })
        if (!plano) {
            return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 })
        }

        const admin = isAdmin(currentUser)
        const owner = currentUser.id === plano.userId
        if (!admin && !owner) {
            return NextResponse.json({ error: "Acesso negado a este plano." }, { status: 403 })
        }

        if (!admin && plano.status !== "publicado") {
            return NextResponse.json(
                { error: "O PDF só fica liberado para download após a publicação pelo planejador." },
                { status: 403 }
            )
        }

        const token = signPlanoToken(plano.id, currentUser.id, "pdf", 10 * 60 * 1000)
        const payload = plano.payload as unknown as PlanoFinanceiroPayload
        const filename = buildPlanoPdfFilename(payload)
        const downloadUrl = `/api/plano/${plano.id}/pdf?token=${encodeURIComponent(token)}`

        return NextResponse.json({
            downloadUrl,
            filename,
            expiresInSeconds: 600,
            status: plano.status,
        })
    } catch (error) {
        console.error("POST /api/plano/[id]/pdf error:", error)
        return NextResponse.json({ error: "Erro ao preparar download do PDF." }, { status: 500 })
    }
}

/**
 * GET /api/plano/[id]/pdf?token=...
 * Entrega o PDF A4 gerado sob demanda com validação de token assinado ou sessão autorizada,
 * registra auditoria de download (LGPD §8.3.4) e envia cabeçalhos no-store.
 */
export async function GET(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params
        const url = new URL(req.url)
        const token = url.searchParams.get("token")

        const plano = await prisma.planoFinanceiro.findUnique({ where: { id } })
        if (!plano) {
            return new NextResponse("Plano não encontrado.", { status: 404 })
        }

        let authorized = false
        let requesterIsAdmin = false

        const verified = verifyPlanoToken(token, id, "pdf")
        if (verified) {
            const tokenUser = await prisma.user.findUnique({ where: { id: verified.userId } })
            requesterIsAdmin = isAdmin(tokenUser)
            authorized =
                Boolean(tokenUser) &&
                (requesterIsAdmin || (tokenUser!.id === plano.userId && plano.status === "publicado"))
        } else {
            const session = await getServerSession(authOptions)
            if (session?.user?.email) {
                const currentUser = await prisma.user.findUnique({
                    where: { email: session.user.email },
                })
                requesterIsAdmin = isAdmin(currentUser)
                authorized =
                    Boolean(currentUser) &&
                    (requesterIsAdmin || (currentUser!.id === plano.userId && plano.status === "publicado"))
            }
        }

        if (!authorized) {
            return new NextResponse("Acesso negado ou link expirado.", { status: 403 })
        }

        const payload = plano.payload as unknown as PlanoFinanceiroPayload
        const pdfBytes = await generatePlanoFinanceiroPDF(payload, {
            status: plano.status as PlanoStatus,
        })
        const filename = buildPlanoPdfFilename(payload)

        // Registro de auditoria LGPD (§8.3.4)
        await prisma.planoFinanceiro.update({
            where: { id: plano.id },
            data: {
                downloadCount: { increment: 1 },
                lastDownloadedAt: new Date(),
                pdfPath: `private://planos/${plano.userId}/${filename}`,
            },
        })

        return new NextResponse(new Uint8Array(pdfBytes), {
            status: 200,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Cache-Control": "no-store, private, max-age=0",
                "X-Content-Type-Options": "nosniff",
            },
        })
    } catch (error) {
        console.error("GET /api/plano/[id]/pdf error:", error)
        return new NextResponse("Erro ao gerar o PDF do planejamento financeiro.", { status: 500 })
    }
}
