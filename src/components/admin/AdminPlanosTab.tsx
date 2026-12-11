"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
    FileText,
    Download,
    ExternalLink,
    CheckCircle2,
    Plus,
    Trash2,
    Save,
    Loader2,
    RefreshCw,
    Eye,
    X,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { PlanoFinanceiroPayload, PlanoStatus } from "@/lib/plano-financeiro"

interface AdminPlanoRecord {
    id: string
    userId: string
    versao: number
    dataBase: string
    status: PlanoStatus
    revisadoPor: string | null
    publicadoEm: string | null
    downloadCount: number
    createdAt: string
    updatedAt: string
    payload: PlanoFinanceiroPayload
    user: {
        id: string
        name: string | null
        email: string | null
    }
}

interface AdminClientOption {
    id: string
    name: string | null
    email: string | null
}

const REC_SECTIONS: { key: keyof PlanoFinanceiroPayload["recomendacoes"]; label: string }[] = [
    { key: "m1", label: "Marco 1 · Raio-X e Reserva" },
    { key: "m2", label: "Marco 2 · Proteção Pessoal" },
    { key: "m3", label: "Marco 3 · Metas e Aportes" },
    { key: "m4", label: "Marco 4 · Aposentadoria" },
    { key: "carteira", label: "Carteira Consolidada e Rebalanceamento" },
    { key: "m5", label: "Marco 5 · Inteligência Fiscal" },
    { key: "m6", label: "Marco 6 · Legado e Sucessão" },
]

const STATUS_LABEL: Record<PlanoStatus, { text: string; variant: "neutral" | "attention" | "positive" }> = {
    rascunho: { text: "Rascunho", variant: "neutral" },
    em_revisao: { text: "Em revisão", variant: "attention" },
    publicado: { text: "Publicado", variant: "positive" },
}

export function AdminPlanosTab({ clients }: { clients: AdminClientOption[] }) {
    const [planos, setPlanos] = useState<AdminPlanoRecord[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [filterStatus, setFilterStatus] = useState<"ALL" | PlanoStatus>("ALL")
    const [selectedClientId, setSelectedClientId] = useState<string>("")
    const [generating, setGenerating] = useState(false)

    // Editor state
    const [editing, setEditing] = useState<AdminPlanoRecord | null>(null)
    const [recDraft, setRecDraft] = useState<Record<string, string>>({})
    const [acoesDraft, setAcoesDraft] = useState<["Alta" | "Média" | "Baixa", string, string, string][]>([])
    const [itcmdDraft, setItcmdDraft] = useState<string>("8")
    const [proximaRevisaoDraft, setProximaRevisaoDraft] = useState<string>("")
    const [saving, setSaving] = useState(false)
    const [downloadingId, setDownloadingId] = useState<string | null>(null)
    const [feedback, setFeedback] = useState<string | null>(null)

    const fetchPlanos = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch("/api/admin/planos", { cache: "no-store" })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Erro ao listar planos.")
            setPlanos(Array.isArray(data.planos) ? data.planos : [])
        } catch (err: any) {
            setError(err?.message || "Erro ao carregar planos financeiros.")
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchPlanos()
    }, [fetchPlanos])

    const openEditor = (p: AdminPlanoRecord) => {
        setEditing(p)
        setFeedback(null)
        const recs: Record<string, string> = {}
        for (const s of REC_SECTIONS) {
            recs[s.key] = (p.payload?.recomendacoes?.[s.key] || []).join("\n")
        }
        setRecDraft(recs)
        setAcoesDraft((p.payload?.acoes || []).map((a) => [...a] as ["Alta" | "Média" | "Baixa", string, string, string]))
        setItcmdDraft(String(p.payload?.legado?.aliquotaItcmd ?? 8))
        setProximaRevisaoDraft(p.payload?.documento?.proximaRevisao || "")
    }

    const handleGeneratePreview = async () => {
        if (!selectedClientId) return
        setGenerating(true)
        setError(null)
        setFeedback(null)
        try {
            const res = await fetch("/api/admin/planos", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId: selectedClientId }),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Erro ao gerar prévia.")
            await fetchPlanos()
            openEditor(data)
            setFeedback(`Prévia v${data.versao} gerada para revisão.`)
        } catch (err: any) {
            setError(err?.message || "Erro ao gerar prévia.")
        } finally {
            setGenerating(false)
        }
    }

    const handleSave = async (nextStatus?: PlanoStatus) => {
        if (!editing) return
        setSaving(true)
        setError(null)
        setFeedback(null)
        try {
            const recomendacoes = {
                m1: (recDraft.m1 || "").split("\n").map((s) => s.trim()).filter(Boolean),
                m2: (recDraft.m2 || "").split("\n").map((s) => s.trim()).filter(Boolean),
                m3: (recDraft.m3 || "").split("\n").map((s) => s.trim()).filter(Boolean),
                m4: (recDraft.m4 || "").split("\n").map((s) => s.trim()).filter(Boolean),
                m5: (recDraft.m5 || "").split("\n").map((s) => s.trim()).filter(Boolean),
                m6: (recDraft.m6 || "").split("\n").map((s) => s.trim()).filter(Boolean),
                carteira: (recDraft.carteira || "").split("\n").map((s) => s.trim()).filter(Boolean),
            }
            const cleanAcoes = acoesDraft.filter(([, acao]) => acao.trim().length > 0)
            const itcmd = parseFloat(itcmdDraft.replace(",", "."))

            const res = await fetch(`/api/plano/${editing.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...(nextStatus ? { status: nextStatus } : {}),
                    recomendacoes,
                    acoes: cleanAcoes,
                    ...(Number.isFinite(itcmd) ? { aliquotaItcmd: itcmd } : {}),
                    ...(proximaRevisaoDraft.trim() ? { proximaRevisao: proximaRevisaoDraft.trim() } : {}),
                }),
            })
            const updated = await res.json()
            if (!res.ok) throw new Error(updated.error || "Erro ao salvar plano.")

            setEditing({ ...editing, ...updated })
            setFeedback(
                nextStatus === "publicado"
                    ? `Plano v${editing.versao} publicado com sucesso! O cliente já pode baixar o PDF.`
                    : `Alterações salvas na versão v${editing.versao}.`
            )
            await fetchPlanos()
        } catch (err: any) {
            setError(err?.message || "Erro ao salvar alterações.")
        } finally {
            setSaving(false)
        }
    }

    const handleDownloadPdf = async (planoId: string) => {
        setDownloadingId(planoId)
        try {
            const res = await fetch(`/api/plano/${planoId}/pdf`, { method: "POST" })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Erro ao gerar PDF.")
            const a = document.createElement("a")
            a.href = data.downloadUrl
            a.download = data.filename || "Planejamento-Financeiro-ARVO.pdf"
            document.body.appendChild(a)
            a.click()
            a.remove()
        } catch (err: any) {
            setError(err?.message || "Erro ao baixar PDF.")
        } finally {
            setDownloadingId(null)
        }
    }

    const filteredPlanos = planos.filter((p) => (filterStatus === "ALL" ? true : p.status === filterStatus))

    return (
        <div className="space-y-6">
            {/* Barra superior: gerar prévia + filtros */}
            <Card className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={selectedClientId}
                        onChange={(e) => setSelectedClientId(e.target.value)}
                        className="h-10 px-3 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] text-sm text-[var(--arvo-ink)] min-w-[240px]"
                    >
                        <option value="">Selecionar cliente para gerar prévia...</option>
                        {clients.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name || c.email} ({c.email})
                            </option>
                        ))}
                    </select>
                    <Button
                        variant="primary"
                        size="sm"
                        disabled={!selectedClientId || generating}
                        onClick={handleGeneratePreview}
                    >
                        {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                        Gerar prévia
                    </Button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                    {(["ALL", "em_revisao", "rascunho", "publicado"] as const).map((st) => (
                        <button
                            key={st}
                            type="button"
                            onClick={() => setFilterStatus(st)}
                            className={`px-3 py-1.5 rounded-[12px] text-xs font-semibold cursor-pointer transition-colors ${
                                filterStatus === st
                                    ? "bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)]"
                                    : "bg-[var(--arvo-paper)] text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)]"
                            }`}
                        >
                            {st === "ALL"
                                ? `Todos (${planos.length})`
                                : `${STATUS_LABEL[st].text} (${planos.filter((p) => p.status === st).length})`}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={fetchPlanos}
                        className="p-2 rounded-[12px] border border-[var(--arvo-line)] text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] cursor-pointer"
                        title="Atualizar lista"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                </div>
            </Card>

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

            {/* Editor de revisão do planejador */}
            {editing && (
                <Card className="p-6 space-y-6 border-2 border-[var(--arvo-primary)]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--arvo-line)]">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-primary)]">
                                    Revisão do Planejador
                                </span>
                                <Badge variant={STATUS_LABEL[editing.status]?.variant || "neutral"}>
                                    {STATUS_LABEL[editing.status]?.text || editing.status}
                                </Badge>
                            </div>
                            <h3 className="font-display text-xl font-semibold text-[var(--arvo-ink)] mt-1">
                                {editing.user?.name || editing.user?.email} · Versão v{editing.versao}
                            </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={`/relatorio/${editing.id}`}
                                target="_blank"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-[var(--arvo-line)] text-xs font-semibold text-[var(--arvo-ink)] hover:bg-[var(--arvo-paper)]"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                Abrir prévia A4
                            </Link>
                            <Button
                                size="sm"
                                variant="secondary"
                                disabled={downloadingId === editing.id}
                                onClick={() => handleDownloadPdf(editing.id)}
                            >
                                {downloadingId === editing.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <Download className="w-3.5 h-3.5" />
                                )}
                                Baixar PDF
                            </Button>
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="p-2 rounded-[12px] text-[var(--arvo-muted)] hover:bg-[var(--arvo-paper)] cursor-pointer"
                                title="Fechar revisão"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Parâmetros ajustáveis pelo planejador */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-[var(--arvo-ink)] mb-1">
                                Alíquota de ITCMD (%) — UF {editing.payload?.cliente?.uf || "SP"}
                            </label>
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="20"
                                value={itcmdDraft}
                                onChange={(e) => setItcmdDraft(e.target.value)}
                                className="w-full h-10 px-3 rounded-[12px] border border-[var(--arvo-line)] text-sm num"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-[var(--arvo-ink)] mb-1">
                                Data da próxima revisão trimestral
                            </label>
                            <input
                                type="text"
                                value={proximaRevisaoDraft}
                                onChange={(e) => setProximaRevisaoDraft(e.target.value)}
                                placeholder="DD/MM/AAAA"
                                className="w-full h-10 px-3 rounded-[12px] border border-[var(--arvo-line)] text-sm num"
                            />
                        </div>
                    </div>

                    {/* Recomendações "O que fazer" por seção */}
                    <div className="space-y-4">
                        <h4 className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                            Recomendações (“O que fazer”) — uma por linha
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {REC_SECTIONS.map((s) => (
                                <div key={s.key}>
                                    <label className="block text-xs font-semibold text-[var(--arvo-ink-2)] mb-1">
                                        {s.label}
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={recDraft[s.key] || ""}
                                        onChange={(e) =>
                                            setRecDraft((prev) => ({ ...prev, [s.key]: e.target.value }))
                                        }
                                        className="w-full p-3 rounded-[12px] border border-[var(--arvo-line)] text-xs text-[var(--arvo-ink)] leading-relaxed"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Plano de ação */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                                Plano de ação assinado
                            </h4>
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                    setAcoesDraft((prev) => [
                                        ...prev,
                                        ["Média", "", "Próximos 30 dias", "Cliente + Planejador"],
                                    ])
                                }
                            >
                                <Plus className="w-3.5 h-3.5" />
                                Adicionar ação
                            </Button>
                        </div>

                        <div className="space-y-2">
                            {acoesDraft.map((row, idx) => (
                                <div
                                    key={idx}
                                    className="grid grid-cols-1 sm:grid-cols-[110px_1fr_130px_150px_36px] gap-2 items-center"
                                >
                                    <select
                                        value={row[0]}
                                        onChange={(e) => {
                                            const val = e.target.value as "Alta" | "Média" | "Baixa"
                                            setAcoesDraft((prev) =>
                                                prev.map((r, i) => (i === idx ? [val, r[1], r[2], r[3]] : r))
                                            )
                                        }}
                                        className="h-9 px-2 rounded-[12px] border border-[var(--arvo-line)] text-xs font-semibold bg-[var(--arvo-surface)]"
                                    >
                                        <option value="Alta">Alta</option>
                                        <option value="Média">Média</option>
                                        <option value="Baixa">Baixa</option>
                                    </select>
                                    <input
                                        type="text"
                                        value={row[1]}
                                        placeholder="Descrição da ação"
                                        onChange={(e) =>
                                            setAcoesDraft((prev) =>
                                                prev.map((r, i) => (i === idx ? [r[0], e.target.value, r[2], r[3]] : r))
                                            )
                                        }
                                        className="h-9 px-3 rounded-[12px] border border-[var(--arvo-line)] text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={row[2]}
                                        placeholder="Prazo"
                                        onChange={(e) =>
                                            setAcoesDraft((prev) =>
                                                prev.map((r, i) => (i === idx ? [r[0], r[1], e.target.value, r[3]] : r))
                                            )
                                        }
                                        className="h-9 px-2.5 rounded-[12px] border border-[var(--arvo-line)] text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={row[3]}
                                        placeholder="Responsável"
                                        onChange={(e) =>
                                            setAcoesDraft((prev) =>
                                                prev.map((r, i) => (i === idx ? [r[0], r[1], r[2], e.target.value] : r))
                                            )
                                        }
                                        className="h-9 px-2.5 rounded-[12px] border border-[var(--arvo-line)] text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setAcoesDraft((prev) => prev.filter((_, i) => i !== idx))
                                        }
                                        className="h-9 w-9 inline-flex items-center justify-center rounded-[12px] text-[var(--arvo-muted)] hover:text-[var(--arvo-danger)] hover:bg-[var(--arvo-danger-bg)] cursor-pointer"
                                        title="Remover ação"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Botões de salvar / publicar */}
                    <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[var(--arvo-line)]">
                        <Button
                            variant="secondary"
                            disabled={saving}
                            onClick={() => handleSave()}
                        >
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Salvar revisão
                        </Button>
                        <Button
                            variant="conclude"
                            disabled={saving}
                            onClick={() => handleSave("publicado")}
                        >
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                            Publicar plano para o cliente
                        </Button>
                    </div>
                </Card>
            )}

            {/* Tabela de planos financeiros */}
            <Card className="overflow-hidden">
                {loading ? (
                    <div className="p-10 flex items-center justify-center gap-2 text-sm text-[var(--arvo-muted)]">
                        <Loader2 className="w-4 h-4 animate-spin text-[var(--arvo-primary)]" />
                        Carregando planos financeiros...
                    </div>
                ) : filteredPlanos.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[var(--arvo-muted)]">
                        Nenhum planejamento financeiro encontrado neste filtro. Selecione um cliente acima para gerar uma prévia.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm border-collapse">
                            <thead>
                                <tr className="bg-[var(--arvo-paper)] border-b border-[var(--arvo-line)] text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)] text-left">
                                    <th className="py-3 px-4">Cliente</th>
                                    <th className="py-3 px-3">Versão</th>
                                    <th className="py-3 px-3">Data-base</th>
                                    <th className="py-3 px-3">Situação</th>
                                    <th className="py-3 px-3 text-center">Downloads</th>
                                    <th className="py-3 px-4 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                {filteredPlanos.map((p) => {
                                    const st = STATUS_LABEL[p.status] || STATUS_LABEL.rascunho
                                    return (
                                        <tr key={p.id} className="hover:bg-[var(--arvo-paper)]/50">
                                            <td className="py-3 px-4">
                                                <div className="font-semibold text-[var(--arvo-ink)]">
                                                    {p.user?.name || "Sem nome"}
                                                </div>
                                                <div className="text-xs text-[var(--arvo-muted)]">
                                                    {p.user?.email}
                                                </div>
                                            </td>
                                            <td className="py-3 px-3 font-semibold text-[var(--arvo-ink)] num">
                                                v{p.versao}
                                            </td>
                                            <td className="py-3 px-3 text-[var(--arvo-ink-2)] num">
                                                {new Date(p.dataBase).toLocaleDateString("pt-BR")}
                                            </td>
                                            <td className="py-3 px-3">
                                                <Badge variant={st.variant}>{st.text}</Badge>
                                            </td>
                                            <td className="py-3 px-3 text-center text-[var(--arvo-muted)] num">
                                                {p.downloadCount}
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="primary"
                                                        onClick={() => openEditor(p)}
                                                    >
                                                        Revisar / Editar
                                                    </Button>
                                                    <Link
                                                        href={`/relatorio/${p.id}`}
                                                        target="_blank"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[12px] border border-[var(--arvo-line)] text-xs font-semibold text-[var(--arvo-ink-2)] hover:text-[var(--arvo-primary)]"
                                                        title="Visualizar A4"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        disabled={downloadingId === p.id}
                                                        onClick={() => handleDownloadPdf(p.id)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[12px] border border-[var(--arvo-line)] text-xs font-semibold text-[var(--arvo-ink-2)] hover:text-[var(--arvo-primary)] cursor-pointer disabled:opacity-50"
                                                        title="Baixar PDF"
                                                    >
                                                        {downloadingId === p.id ? (
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                        ) : (
                                                            <Download className="w-3.5 h-3.5" />
                                                        )}
                                                    </button>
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
