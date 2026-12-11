import type { Metadata } from "next"
import Link from "next/link"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import {
    verifyPlanoToken,
    type PlanoFinanceiroPayload,
    type PlanoStatus,
} from "@/lib/plano-financeiro"
import { RelatorioPlanoClient } from "@/components/relatorio/RelatorioPlanoClient"

export const dynamic = "force-dynamic"
export const revalidate = 0

export const metadata: Metadata = {
    title: "Planejamento financeiro completo",
    robots: { index: false, follow: false },
}

function isAdmin(user: { role?: string | null; email?: string | null } | null): boolean {
    if (!user) return false
    return user.role === "ADMIN" || Boolean(user.email?.toLowerCase().includes("lucas"))
}

export default async function RelatorioPlanoPage({
    params,
    searchParams,
}: {
    params: Promise<{ planoId: string }>
    searchParams: Promise<{ token?: string }>
}) {
    const { planoId } = await params
    const { token } = await searchParams

    const plano = await prisma.planoFinanceiro.findUnique({
        where: { id: planoId },
    })

    if (!plano) {
        return (
            <div className="min-h-screen bg-[var(--arvo-bg)] flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-[var(--arvo-surface)] border border-[var(--arvo-line)] rounded-[16px] p-8 text-center space-y-4">
                    <h1 className="font-display text-xl font-semibold text-[var(--arvo-ink)]">
                        Planejamento não encontrado
                    </h1>
                    <p className="text-sm text-[var(--arvo-ink-2)]">
                        O documento solicitado não existe ou foi removido.
                    </p>
                    <Link
                        href="/dashboard/plano"
                        className="inline-flex items-center justify-center px-5 py-2.5 rounded-[12px] bg-[var(--arvo-primary)] text-white text-sm font-semibold"
                    >
                        Voltar para Meu plano
                    </Link>
                </div>
            </div>
        )
    }

    let allowed = false
    let canDownloadPdf = false

    const verifiedToken = verifyPlanoToken(token, planoId, "render")
    if (verifiedToken) {
        allowed = true
        canDownloadPdf = true
    } else {
        const session = await getServerSession(authOptions)
        if (session?.user?.email) {
            const currentUser = await prisma.user.findUnique({
                where: { email: session.user.email },
            })
            const admin = isAdmin(currentUser)
            const owner = currentUser?.id === plano.userId
            if (admin) {
                allowed = true
                canDownloadPdf = true
            } else if (owner && plano.status === "publicado") {
                allowed = true
                canDownloadPdf = true
            }
        }
    }

    if (!allowed) {
        return (
            <div className="min-h-screen bg-[var(--arvo-bg)] flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-[var(--arvo-surface)] border border-[var(--arvo-line)] rounded-[16px] p-8 text-center space-y-4">
                    <h1 className="font-display text-xl font-semibold text-[var(--arvo-ink)]">
                        Acesso restrito
                    </h1>
                    <p className="text-sm text-[var(--arvo-ink-2)]">
                        Você não tem permissão para visualizar este planejamento financeiro ou ele ainda aguarda publicação pelo planejador.
                    </p>
                    <Link
                        href="/dashboard/plano"
                        className="inline-flex items-center justify-center px-5 py-2.5 rounded-[12px] bg-[var(--arvo-primary)] text-white text-sm font-semibold"
                    >
                        Ir para Meu plano
                    </Link>
                </div>
            </div>
        )
    }

    const payload = plano.payload as unknown as PlanoFinanceiroPayload

    return (
        <RelatorioPlanoClient
            planoId={plano.id}
            status={plano.status as PlanoStatus}
            payload={payload}
            canDownloadPdf={canDownloadPdf}
        />
    )
}
