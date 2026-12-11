"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
    CheckCircle2,
    Circle,
    ArrowRight,
    Download,
    FileText,
    Clock,
    ShieldCheck,
    ExternalLink,
    Loader2,
    RefreshCw,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PageHeader, EmptyState } from "@/components/ui/arvo-primitives"
import type { PlanoChecklist, PlanoStatus } from "@/lib/plano-financeiro"

interface PlanoResumo {
    id: string
    versao: number
    dataBase: string
    status: PlanoStatus
    revisadoPor: string | null
    publicadoEm: string | null
    downloadCount: number
    lastDownloadedAt: string | null
    createdAt: string
    updatedAt: string
}

const STATUS_META: Record<
    PlanoStatus,
    { label: string; badgeVariant: "neutral" | "attention" | "positive"; description: string }
> = {
    rascunho: {
        label: "Rascunho",
        badgeVariant: "neutral",
        description: "Fotografia inicial preparada pelo planejador antes da revisão final.",
    },
    em_revisao: {
        label: "Em revisão pelo planejador",
        badgeVariant: "attention",
        description:
            "Seus dados foram fotografados com sucesso. O planejador está revisando as recomendações e o plano de ação antes de liberar o PDF.",
    },
    publicado: {
        label: "Publicado",
        badgeVariant: "positive",
        description:
            "Seu planejamento financeiro completo foi revisado e assinado pelo planejador. Você já pode baixar o PDF.",
    },
}

function formatDateBr(iso: string | null | undefined): string {
    if (!iso) return "—"
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleDateString("pt-BR")
}

export default function MeuPlanoPage() {
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [checklist, setChecklist] = useState<PlanoChecklist | null>(null)
    const [planos, setPlanos] = useState<PlanoResumo[]>([])
    const [isAdmin, setIsAdmin] = useState(false)
    const [generating, setGenerating] = useState(false)
    const [downloadingId, setDownloadingId] = useState<string | null>(null)
    const [feedback, setFeedback] = useState<string | null>(null)

    const loadData = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch("/api/plano", { cache: "no-store" })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Não foi possível carregar seu plano.")
            setChecklist(data.checklist)
            setPlanos(Array.isArray(data.planos) ? data.planos : [])
            setIsAdmin(Boolean(data.isAdmin))
        } catch (err: any) {
            setError(err?.message || "Erro ao carregar os dados.")
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    const handleGerarPlano = async () => {
        setGenerating(true)
        setError(null)
        setFeedback(null)
        try {
            const res = await fetch("/api/plano", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Não foi possível gerar o plano.")
            setFeedback(
                `Versão v${data.versao} gerada e enviada para revisão do planejador. Assim que for publicada, o download do PDF ficará disponível aqui.`
            )
            await loadData()
        } catch (err: any) {
            setError(err?.message || "Erro ao gerar o plano.")
        } finally {
            setGenerating(false)
        }
    }

    const handleDownloadPdf = async (planoId: string) => {
        setDownloadingId(planoId)
        setError(null)
        try {
            const res = await fetch(`/api/plano/${planoId}/pdf`, { method: "POST" })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Não foi possível gerar o PDF.")
            const a = document.createElement("a")
            a.href = data.downloadUrl
            a.download = data.filename || "Planejamento-Financeiro-ARVO.pdf"
            document.body.appendChild(a)
            a.click()
            a.remove()
            setTimeout(() => loadData(), 1200)
        } catch (err: any) {
            setError(err?.message || "Erro ao baixar PDF.")
        } finally {
            setDownloadingId(null)
        }
    }

    const latestPlano = planos[0] || null
    const latestPublished = planos.find((p) => p.status === "publicado") || null
    const activeDownloadTarget = latestPublished || (isAdmin ? latestPlano : null)

    if (loading) {
        return (
            <div className="space-y-6">
                <PageHeader
                    eyebrow="Planejamento"
                    title="Meu plano"
                    description="Acompanhe os pré-requisitos, a revisão pelo planejador e baixe o seu planejamento financeiro completo em PDF."
                />
                <Card className="p-10 flex items-center justify-center gap-3 text-sm text-[var(--arvo-muted)]">
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--arvo-primary)]" />
                    Carregando situação do seu plano...
                </Card>
            </div>
        )
    }

    return (
        <div className="space-y-6 pb-12">
            <PageHeader
                eyebrow="Planejamento"
                title="Meu plano"
                description="Reúne seus 6 marcos da Jornada, a simulação de aposentadoria, a estratégia da Bússola e suas carteiras em um relatório completo revisado pelo planejador."
                actions={
                    <div className="flex items-center gap-2">
                        {isAdmin && (
                            <Button asChild variant="secondary" size="sm">
                                <Link href="/dashboard/admin">
                                    Revisar no Painel do Gestor
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            onClick={handleGerarPlano}
                            disabled={generating}
                        >
                            {generating ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <RefreshCw className="w-4 h-4" />
                            )}
                            {latestPlano ? "Gerar nova versão" : "Gerar meu plano"}
                        </Button>
                    </div>
                }
            />

            {error && (
                <Card className="p-4 border-[var(--arvo-danger)]/40 bg-[var(--arvo-danger-bg)] text-sm text-[var(--arvo-danger)]">
                    {error}
                </Card>
            )}

            {feedback && (
                <Card className="p-4 border-[var(--arvo-positive)]/40 bg-[var(--arvo-positive-bg)] text-sm text-[var(--arvo-positive)]">
                    {feedback}
                </Card>
            )}

            {/* Situação atual + botão principal de download */}
            <Card variant="tint" className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-2 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-primary)]">
                                Situação do plano
                            </span>
                            {latestPlano ? (
                                <Badge variant={STATUS_META[latestPlano.status]?.badgeVariant || "neutral"}>
                                    {STATUS_META[latestPlano.status]?.label || latestPlano.status}
                                </Badge>
                            ) : (
                                <Badge variant="neutral">Ainda não gerado</Badge>
                            )}
                            {latestPlano && (
                                <span className="text-xs text-[var(--arvo-muted)] num">
                                    Versão v{latestPlano.versao} · Data-base {formatDateBr(latestPlano.dataBase)}
                                </span>
                            )}
                        </div>
                        <h2 className="font-display text-2xl font-semibold text-[var(--arvo-ink)]">
                            {latestPublished
                                ? "Planejamento financeiro pronto para download"
                                : latestPlano
                                ? "Aguardando revisão do planejador"
                                : "Complete o checklist e solicite o seu planejamento"}
                        </h2>
                        <p className="text-sm text-[var(--arvo-ink-2)] leading-relaxed">
                            {latestPlano
                                ? STATUS_META[latestPlano.status]?.description
                                : "Assim que você clicar em “Gerar meu plano”, fotografamos os números das suas telas e encaminhamos para revisão humana antes da publicação."}
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
                        <Button
                            variant="conclude"
                            size="lg"
                            disabled={!activeDownloadTarget || downloadingId !== null}
                            onClick={() => activeDownloadTarget && handleDownloadPdf(activeDownloadTarget.id)}
                        >
                            {downloadingId ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Download className="w-4 h-4" />
                            )}
                            Baixar planejamento financeiro completo
                        </Button>
                        {activeDownloadTarget && (
                            <Link
                                href={`/relatorio/${activeDownloadTarget.id}`}
                                target="_blank"
                                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--arvo-primary)] hover:underline"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                {latestPublished ? "Abrir versão A4 no navegador" : "Abrir prévia A4 (gestor)"}
                            </Link>
                        )}
                        {!latestPublished && !isAdmin && (
                            <span className="text-xs text-[var(--arvo-muted)]">
                                O download é liberado após a publicação pelo planejador.
                            </span>
                        )}
                    </div>
                </div>
            </Card>

            {/* Checklist de pré-requisitos (§8.1) */}
            {checklist && (
                <Card className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--arvo-line-soft)]">
                        <div>
                            <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                                Checklist do planejamento
                            </h2>
                            <p className="text-sm text-[var(--arvo-ink-2)]">
                                Confira o que já está preenchido para montar o seu relatório completo.
                            </p>
                        </div>
                        <Badge variant={checklist.ready ? "positive" : "primary"} className="self-start sm:self-center num">
                            {checklist.completedCount} de {checklist.totalCount} concluídos
                        </Badge>
                    </div>

                    <div className="divide-y divide-[var(--arvo-line-soft)]">
                        {checklist.items.map((item) => (
                            <div
                                key={item.id}
                                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="flex items-start gap-3">
                                    {item.done ? (
                                        <CheckCircle2 className="w-5 h-5 text-[var(--arvo-positive)] shrink-0 mt-0.5" />
                                    ) : (
                                        <Circle className="w-5 h-5 text-[var(--arvo-muted)] shrink-0 mt-0.5" />
                                    )}
                                    <div>
                                        <div className="text-sm font-medium text-[var(--arvo-ink)]">
                                            {item.label}
                                        </div>
                                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5">
                                            {item.detail}
                                        </div>
                                    </div>
                                </div>
                                <Link
                                    href={item.href}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--arvo-primary)] hover:underline shrink-0 pl-8 sm:pl-0"
                                >
                                    {item.linkLabel}
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Fluxo transparente de revisão fee-only */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                    </div>
                    <div>
                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">1. Fotografia congelada</div>
                        <p className="text-xs text-[var(--arvo-ink-2)] mt-1 leading-relaxed">
                            Cada versão guarda os números exatos da data-base, preservando o histórico do seu plano.
                        </p>
                    </div>
                </Card>
                <Card className="p-5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">2. Revisão humana</div>
                        <p className="text-xs text-[var(--arvo-ink-2)] mt-1 leading-relaxed">
                            O planejador revisa recomendações, ajustes de carteira e plano de ação antes da assinatura.
                        </p>
                    </div>
                </Card>
                <Card className="p-5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4" />
                    </div>
                    <div>
                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">3. Privacidade e LGPD</div>
                        <p className="text-xs text-[var(--arvo-ink-2)] mt-1 leading-relaxed">
                            Links de download são individuais, assinados com expiração de 10 minutos e acesso exclusivo.
                        </p>
                    </div>
                </Card>
            </div>

            {/* Histórico de versões (§8.1) */}
            <Card className="p-6 space-y-4">
                <div>
                    <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                        Versões anteriores
                    </h2>
                    <p className="text-sm text-[var(--arvo-ink-2)]">
                        Histórico de todas as fotografias geradas do seu planejamento financeiro.
                    </p>
                </div>

                {planos.length === 0 ? (
                    <EmptyState
                        icon={<FileText className="w-5 h-5" />}
                        title="Nenhuma versão gerada ainda"
                        description="Clique em “Gerar meu plano” acima para criar a primeira versão e enviar para revisão do planejador."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm border-collapse">
                            <thead>
                                <tr className="border-y border-[var(--arvo-line)] bg-[var(--arvo-paper)] text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)] text-left">
                                    <th className="py-2.5 px-3">Versão</th>
                                    <th className="py-2.5 px-3">Data-base</th>
                                    <th className="py-2.5 px-3">Situação</th>
                                    <th className="py-2.5 px-3">Publicado em</th>
                                    <th className="py-2.5 px-3 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                {planos.map((p) => {
                                    const meta = STATUS_META[p.status] || STATUS_META.rascunho
                                    const canDownload = p.status === "publicado" || isAdmin
                                    return (
                                        <tr key={p.id} className="hover:bg-[var(--arvo-paper)]/60">
                                            <td className="py-3 px-3 font-semibold text-[var(--arvo-ink)] num">
                                                v{p.versao}
                                            </td>
                                            <td className="py-3 px-3 text-[var(--arvo-ink-2)] num">
                                                {formatDateBr(p.dataBase)}
                                            </td>
                                            <td className="py-3 px-3">
                                                <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                                            </td>
                                            <td className="py-3 px-3 text-[var(--arvo-muted)] num">
                                                {formatDateBr(p.publicadoEm)}
                                            </td>
                                            <td className="py-3 px-3 text-right">
                                                <div className="inline-flex items-center justify-end gap-2">
                                                    {canDownload ? (
                                                        <>
                                                            <Link
                                                                href={`/relatorio/${p.id}`}
                                                                target="_blank"
                                                                className="text-xs font-semibold text-[var(--arvo-ink-2)] hover:text-[var(--arvo-primary)] px-2.5 py-1.5 rounded-[12px] border border-[var(--arvo-line)]"
                                                            >
                                                                Visualizar
                                                            </Link>
                                                            <Button
                                                                size="sm"
                                                                variant="primary"
                                                                disabled={downloadingId === p.id}
                                                                onClick={() => handleDownloadPdf(p.id)}
                                                            >
                                                                {downloadingId === p.id ? (
                                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                ) : (
                                                                    <Download className="w-3.5 h-3.5" />
                                                                )}
                                                                Baixar PDF
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <span className="text-xs text-[var(--arvo-muted)]">
                                                            Aguardando publicação
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    )
}
