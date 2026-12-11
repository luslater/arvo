"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Download, Printer, Loader2 } from "lucide-react"
import { ArvoLogo } from "@/components/brand/ArvoLogo"
import {
    computePlanoDerived,
    formatDataBaseBr,
    type PlanoFinanceiroPayload,
    type PlanoStatus,
} from "@/lib/plano-financeiro"
import { formatMonthOffset, formatTempoMeses } from "@/lib/retirement-engine"
import { brl, pct } from "@/lib/format"

interface RelatorioPlanoClientProps {
    planoId: string
    status: PlanoStatus
    payload: PlanoFinanceiroPayload
    canDownloadPdf: boolean
}

function SheetChrome({
    clienteNome,
    dataBaseBr,
    versao,
    pageNum,
    totalPages,
    isPreview,
    isExemplo,
    children,
}: {
    clienteNome: string
    dataBaseBr: string
    versao: number
    pageNum: number
    totalPages: number
    isPreview: boolean
    isExemplo?: boolean
    children: React.ReactNode
}) {
    return (
        <section className="arvo-a4-sheet">
            <header className="arvo-a4-header">
                <ArvoLogo height={16} color="#123044" />
                <span className="text-xs text-[var(--arvo-muted)] truncate max-w-[130mm]">
                    Planejamento financeiro completo · {clienteNome}
                </span>
            </header>

            <div className="arvo-a4-body">{children}</div>

            <footer className="arvo-a4-footer">
                <span className={isPreview ? "text-[var(--arvo-warning)] font-semibold" : "text-[var(--arvo-muted)]"}>
                    {isPreview
                        ? `Prévia · não publicado · Data-base ${dataBaseBr} · v${versao}`
                        : isExemplo
                        ? `Dados de exemplo · Data-base ${dataBaseBr} · v${versao}`
                        : `ARVO · Data-base ${dataBaseBr} · Versão v${versao}`}
                </span>
                <span className="font-semibold text-[var(--arvo-muted)] num">
                    Página {pageNum} de {totalPages}
                </span>
            </footer>
        </section>
    )
}

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
    return (
        <div className="mb-4 pb-3 border-b border-[var(--arvo-line)]">
            <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-primary)]">
                {eyebrow}
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[var(--arvo-ink)] mt-0.5">
                {title}
            </h2>
            {subtitle && <p className="text-xs text-[var(--arvo-ink-2)] mt-1 leading-relaxed">{subtitle}</p>}
        </div>
    )
}

function RecommendationBlock({ title, items }: { title: string; items: string[] }) {
    if (!items || items.length === 0) return null
    return (
        <div className="mt-4 p-4 rounded-[12px] bg-[var(--arvo-primary-tint)] border border-[var(--arvo-line)] border-l-[3px] border-l-[var(--arvo-primary)] break-inside-avoid">
            <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-primary)] mb-1.5">
                {title}
            </div>
            <ul className="space-y-1.5 text-xs text-[var(--arvo-ink)] leading-relaxed">
                {items.map((txt, idx) => (
                    <li key={idx}>· {txt}</li>
                ))}
            </ul>
        </div>
    )
}

function RetirementSvgChart({ payload }: { payload: PlanoFinanceiroPayload }) {
    const derived = useMemo(() => computePlanoDerived(payload), [payload])
    const sim = derived.retirementSim
    const inp = derived.retirementInput
    const N = Math.max(12, sim.N)
    const steps = Math.min(60, N)

    const W = 640
    const H = 200
    const padL = 62
    const padR = 16
    const padT = 18
    const padB = 30
    const plotW = W - padL - padR
    const plotH = H - padT - padB

    const points = useMemo(() => {
        const arr: { m: number; p: number; b: number; d: number }[] = []
        let maxV = Math.max(sim.CB, sim.CD, sim.PN, 10000)
        for (let i = 0; i <= steps; i++) {
            const m = Math.round((i / steps) * N)
            const p = sim.patrimonioProjetado(m)
            const b = sim.minimoBase(m)
            const d = sim.minimoPlano(m)
            if (p > maxV) maxV = p
            arr.push({ m, p, b, d })
        }
        return { arr, maxV: maxV * 1.08 }
    }, [N, sim, steps])

    const xOf = (m: number) => padL + (m / N) * plotW
    const yOf = (v: number) => padT + plotH - (v / points.maxV) * plotH

    const toPath = (fn: (pt: { m: number; p: number; b: number; d: number }) => number) =>
        points.arr
            .map((pt, i) => `${i === 0 ? "M" : "L"}${xOf(pt.m).toFixed(1)},${yOf(fn(pt)).toFixed(1)}`)
            .join(" ")

    const splitX = sim.mB > 0 && sim.mB < N ? xOf(sim.mB) : null

    return (
        <div className="mt-4 p-4 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] break-inside-avoid">
            <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold text-[var(--arvo-ink)]">
                    Projeção patrimonial em duas fases (poder de compra de hoje)
                </div>
                <div className="flex items-center gap-4 text-xs text-[var(--arvo-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-[var(--arvo-primary)] inline-block" /> Projetado
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-[var(--arvo-warning)] inline-block" /> Mínimo base
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-0.5 border-t border-dashed border-[var(--arvo-navy)] inline-block" /> Mínimo plano
                    </span>
                </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
                {splitX ? (
                    <>
                        <rect x={padL} y={padT} width={splitX - padL} height={plotH} fill="#F4F5F3" />
                        <rect x={splitX} y={padT} width={padL + plotW - splitX} height={plotH} fill="#E3EEEF" />
                        <line x1={splitX} y1={padT} x2={splitX} y2={padT + plotH} stroke="#2B6E76" strokeWidth={1.2} />
                        <text
                            x={Math.min(splitX + 6, W - 140)}
                            y={padT + 12}
                            fontSize={10}
                            fontWeight={600}
                            fill="#2B6E76"
                        >
                            Base garantida · {formatMonthOffset(sim.mB)}
                        </text>
                    </>
                ) : (
                    <rect
                        x={padL}
                        y={padT}
                        width={plotW}
                        height={plotH}
                        fill={sim.mB === 0 ? "#E3EEEF" : "#F4F5F3"}
                    />
                )}

                {[0, 1, 2, 3, 4].map((g) => {
                    const v = (points.maxV * g) / 4
                    const py = yOf(v)
                    const lbl =
                        v >= 1_000_000
                            ? `R$ ${(v / 1_000_000).toFixed(1).replace(".", ",")}M`
                            : `R$ ${Math.round(v / 1000)}k`
                    return (
                        <g key={g}>
                            <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke="#DDE1E3" strokeWidth={0.7} />
                            <text x={padL - 8} y={py + 3} fontSize={10} fill="#64748B" textAnchor="end">
                                {lbl}
                            </text>
                        </g>
                    )
                })}

                <path d={toPath((pt) => pt.d)} fill="none" stroke="#123044" strokeWidth={1.3} strokeDasharray="4 3" />
                <path d={toPath((pt) => pt.b)} fill="none" stroke="#A0772F" strokeWidth={1.6} />
                <path d={toPath((pt) => pt.p)} fill="none" stroke="#2B6E76" strokeWidth={2.4} />

                {[0, 0.25, 0.5, 0.75, 1].map((f, idx) => {
                    const age = Math.round(inp.idadeAtual + (inp.idadeAposentadoria - inp.idadeAtual) * f)
                    return (
                        <text
                            key={idx}
                            x={padL + plotW * f}
                            y={H - 8}
                            fontSize={10}
                            fill="#64748B"
                            textAnchor="middle"
                        >
                            {age} anos
                        </text>
                    )
                })}
            </svg>
        </div>
    )
}

export function RelatorioPlanoClient({
    planoId,
    status,
    payload,
    canDownloadPdf,
}: RelatorioPlanoClientProps) {
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState<string | null>(null)
    const derived = useMemo(() => computePlanoDerived(payload), [payload])
    const isPreview = status !== "publicado"
    const dataBaseBr = formatDataBaseBr(payload.documento.dataBase)

    useEffect(() => {
        document.body.dataset.pronto = "1"
        return () => {
            delete document.body.dataset.pronto
        }
    }, [])

    const handleDownloadPdf = async () => {
        setDownloading(true)
        setDownloadError(null)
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
        } catch (err: any) {
            setDownloadError(err?.message || "Erro ao baixar PDF.")
        } finally {
            setDownloading(false)
        }
    }

    // Monta lista ordenada de seções visíveis (§8.6) para numerar páginas e o índice
    const sections = useMemo(() => {
        const list: { id: number; title: string }[] = []
        const catalog: [number, string][] = [
            [1, "1. Sumário executivo"],
            [2, "2. Marco 1 · Raio-X"],
            [3, "3. Marco 2 · Proteção"],
            [4, "4. Marco 3 · Metas"],
            [5, "5. Marco 4 · Aposentadoria"],
            [6, "6. Estratégia (Bússola)"],
            [7, "7. Carteira consolidada"],
            [8, "8. Carteiras por instituição"],
            [9, "9. Marco 5 · Fiscal"],
            [10, "10. Marco 6 · Legado"],
            [11, "11. Plano de ação"],
            [12, "12. Premissas e avisos"],
        ]
        for (const [id, title] of catalog) {
            if (derived.hasSection[id]) list.push({ id, title })
        }
        return list
    }, [derived.hasSection])

    // Página 1 = Capa, Página 2 = Índice, Página 3+ = seções visíveis
    const totalPages = 2 + sections.length
    const pageOf = (sectionId: number) => {
        const idx = sections.findIndex((s) => s.id === sectionId)
        return idx >= 0 ? 3 + idx : 3
    }

    const sim = derived.retirementSim
    const inp = derived.retirementInput

    return (
        <div className="min-h-screen bg-[var(--arvo-bg)] pb-16 print:bg-white print:pb-0">
            <style>{`
                @page {
                    size: A4;
                    margin: 0;
                }
                .arvo-a4-sheet {
                    width: 210mm;
                    min-height: 297mm;
                    margin: 20px auto;
                    background: #FFFFFF;
                    border: 1px solid #DDE1E3;
                    box-shadow: 0 8px 28px rgba(18, 48, 68, 0.06);
                    padding: 14mm 16mm 12mm;
                    display: flex;
                    flex-direction: column;
                    box-sizing: border-box;
                    page-break-after: always;
                    break-after: page;
                }
                .arvo-a4-sheet:last-of-type {
                    page-break-after: auto;
                    break-after: auto;
                }
                .arvo-a4-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding-bottom: 8px;
                    margin-bottom: 16px;
                    border-bottom: 1px solid #DDE1E3;
                }
                .arvo-a4-body {
                    flex: 1;
                }
                .arvo-a4-footer {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding-top: 8px;
                    margin-top: 16px;
                    border-top: 1px solid #DDE1E3;
                    font-size: 12px;
                }
                @media print {
                    body { background: #FFFFFF !important; }
                    .arvo-no-print { display: none !important; }
                    .arvo-a4-sheet {
                        margin: 0 !important;
                        border: none !important;
                        box-shadow: none !important;
                        width: 210mm !important;
                        min-height: 297mm !important;
                    }
                    thead { display: table-header-group; }
                    tr { break-inside: avoid; }
                }
                @media (max-width: 820px) {
                    .arvo-a4-sheet {
                        width: 100%;
                        min-height: auto;
                        margin: 12px 0;
                        padding: 20px 16px;
                        border-left: none;
                        border-right: none;
                    }
                }
            `}</style>

            {/* Barra de ações (oculta na impressão) */}
            <div className="arvo-no-print sticky top-0 z-20 bg-[var(--arvo-surface)]/95 backdrop-blur border-b border-[var(--arvo-line)] px-4 py-3">
                <div className="max-w-[210mm] mx-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/dashboard/plano"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--arvo-ink-2)] hover:text-[var(--arvo-ink)]"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Voltar
                        </Link>
                        <span className="text-xs text-[var(--arvo-muted)]">
                            Versão v{payload.documento.versao} · Data-base {dataBaseBr}
                            {isPreview ? " · Prévia (não publicado)" : " · Publicado"}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] hover:bg-[var(--arvo-paper)] text-xs font-semibold text-[var(--arvo-ink)] cursor-pointer"
                        >
                            <Printer className="w-4 h-4 text-[var(--arvo-muted)]" />
                            Imprimir A4
                        </button>
                        {canDownloadPdf && (
                            <button
                                type="button"
                                disabled={downloading}
                                onClick={handleDownloadPdf}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-[var(--arvo-navy)] hover:bg-[var(--arvo-navy-hover)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                                {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                                {downloading ? "Gerando PDF..." : "Baixar PDF"}
                            </button>
                        )}
                    </div>
                </div>
                {downloadError && (
                    <div className="max-w-[210mm] mx-auto mt-2 text-xs text-[var(--arvo-danger)]">
                        {downloadError}
                    </div>
                )}
            </div>

            {/* ── PÁGINA 1: CAPA ────────────────────────────────────────────── */}
            <section className="arvo-a4-sheet justify-between">
                <div>
                    <div className="h-1.5 w-full bg-[var(--arvo-primary)] rounded-full mb-10" />
                    <ArvoLogo height={26} color="#123044" />
                    <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--arvo-primary)] mt-2">
                        Orientação financeira independente · fee-only
                    </div>

                    <div className="mt-14">
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-primary)]">
                            Planejamento financeiro completo
                        </div>
                        <h1 className="font-display text-4xl font-semibold tracking-[-0.025em] text-[var(--arvo-ink)] mt-2 leading-tight">
                            {payload.cliente.nome}
                        </h1>
                        <p className="text-sm text-[var(--arvo-ink-2)] mt-3 max-w-xl leading-relaxed">
                            Diagnóstico integrado dos 6 marcos da Jornada ARVO, estratégia da Bússola, consolidação de
                            carteiras por instituição e plano de ação priorizado.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-10 p-5 rounded-[16px] bg-[var(--arvo-paper)] border border-[var(--arvo-line)]">
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Data-base</div>
                            <div className="text-sm font-semibold text-[var(--arvo-ink)] mt-1 num">{dataBaseBr}</div>
                        </div>
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Versão</div>
                            <div className="text-sm font-semibold text-[var(--arvo-ink)] mt-1 num">v{payload.documento.versao}</div>
                        </div>
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Próxima revisão</div>
                            <div className="text-sm font-semibold text-[var(--arvo-ink)] mt-1 num">{payload.documento.proximaRevisao}</div>
                        </div>
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Situação</div>
                            <div className="text-sm font-semibold text-[var(--arvo-ink)] mt-1">
                                {status === "publicado" ? "Publicado" : status === "em_revisao" ? "Em revisão" : "Prévia"}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                        <div className="p-4 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)]">
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Patrimônio líquido</div>
                            <div className="font-display text-lg font-semibold text-[var(--arvo-ink)] mt-1 num">
                                {brl(derived.patrimonioTotalLiquido)}
                            </div>
                        </div>
                        <div className="p-4 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)]">
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Sobra mensal</div>
                            <div className="font-display text-lg font-semibold text-[var(--arvo-ink)] mt-1 num">
                                {brl(derived.sobraMensal)}
                            </div>
                        </div>
                        <div className="p-4 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-primary-tint)]">
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-primary)]">Estratégia alvo</div>
                            <div className="font-display text-lg font-semibold text-[var(--arvo-primary)] mt-1">
                                {payload.bussola.perfil}
                            </div>
                        </div>
                        <div className="p-4 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)]">
                            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">Renda aos {inp.idadeAposentadoria}</div>
                            <div className="font-display text-lg font-semibold text-[var(--arvo-ink)] mt-1 num">
                                {brl(sim.rendaN)}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="pt-6 border-t border-[var(--arvo-line)] space-y-3">
                    <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-muted)]">
                            Planejador responsável
                        </div>
                        <div className="text-base font-semibold text-[var(--arvo-ink)] mt-0.5">
                            {payload.planejador.nome}, {payload.planejador.certificacao}
                        </div>
                        <div className="text-xs text-[var(--arvo-ink-2)]">
                            {payload.planejador.empresa} · {payload.planejador.contato}
                        </div>
                    </div>
                    {isPreview && (
                        <div className="p-3 rounded-[12px] bg-[var(--arvo-warning-bg)] border border-[var(--arvo-warning)]/30 text-xs font-semibold text-[var(--arvo-warning)]">
                            Prévia · não publicado — Documento em revisão interna antes da liberação ao cliente.
                        </div>
                    )}
                </div>
            </section>

            {/* ── PÁGINA 2: ÍNDICE ──────────────────────────────────────────── */}
            <SheetChrome
                clienteNome={payload.cliente.nome}
                dataBaseBr={dataBaseBr}
                versao={payload.documento.versao}
                pageNum={2}
                totalPages={totalPages}
                isPreview={isPreview}
                isExemplo={payload.documento.exemplo}
            >
                <SectionHeading eyebrow="Sumário do documento" title="Índice" />
                <div className="divide-y divide-[var(--arvo-line-soft)]">
                    {sections.map((s) => (
                        <div key={s.id} className="flex items-center justify-between py-3 text-sm">
                            <span className="text-[var(--arvo-ink)] font-medium">{s.title}</span>
                            <span className="font-semibold text-[var(--arvo-primary)] num">{pageOf(s.id)}</span>
                        </div>
                    ))}
                </div>
            </SheetChrome>

            {/* ── SEÇÃO 1: SUMÁRIO EXECUTIVO ────────────────────────────────── */}
            <SheetChrome
                clienteNome={payload.cliente.nome}
                dataBaseBr={dataBaseBr}
                versao={payload.documento.versao}
                pageNum={pageOf(1)}
                totalPages={totalPages}
                isPreview={isPreview}
                isExemplo={payload.documento.exemplo}
            >
                <SectionHeading
                    eyebrow="Visão geral"
                    title="1. Sumário executivo"
                    subtitle={`Síntese do diagnóstico patrimonial e prioridades de ${payload.cliente.nome}.`}
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Patrimônio investido</div>
                        <div className="font-display text-lg font-semibold text-[var(--arvo-ink)] mt-1 num">
                            {brl(derived.totalCarteiraConsolidada)}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5">{payload.carteiras.length} carteira(s)</div>
                    </div>
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Reserva atual</div>
                        <div className="font-display text-lg font-semibold text-[var(--arvo-ink)] mt-1 num">
                            {brl(payload.raioX.reserva.atual)}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5">Meta: {brl(derived.reservaMeta)}</div>
                    </div>
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Capacidade de aporte</div>
                        <div className="font-display text-lg font-semibold text-[var(--arvo-ink)] mt-1 num">
                            {brl(derived.sobraMensal)}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5 num">{pct(derived.taxaPoupanca * 100, 1)} da renda</div>
                    </div>
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-primary-tint)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-primary)]">Renda projetada</div>
                        <div className="font-display text-lg font-semibold text-[var(--arvo-primary)] mt-1 num">
                            {brl(sim.rendaN)}/mês
                        </div>
                        <div className="text-xs text-[var(--arvo-ink-2)] mt-0.5 num">{pct(derived.pctRendaDesejada, 0)} da desejada</div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 text-xs">
                    <div className="p-4 rounded-[12px] bg-[var(--arvo-paper)] border border-[var(--arvo-line)] space-y-1">
                        <div className="font-semibold text-[var(--arvo-ink)]">Perfil do cliente</div>
                        <div className="text-[var(--arvo-ink-2)]">Idade: <span className="num">{payload.cliente.idade} anos</span> · Profissão: {payload.cliente.profissao}</div>
                        <div className="text-[var(--arvo-ink-2)]">Vínculo: {payload.cliente.vinculo} · UF: {payload.cliente.uf}</div>
                        <div className="text-[var(--arvo-ink-2)]">Estado civil: {payload.cliente.estadoCivil} · Regime: {payload.cliente.regimeBens}</div>
                    </div>
                    <div className="p-4 rounded-[12px] bg-[var(--arvo-paper)] border border-[var(--arvo-line)] space-y-1">
                        <div className="font-semibold text-[var(--arvo-ink)]">Base · Plano · Carteira</div>
                        <div className="text-[var(--arvo-ink-2)]">
                            Base garantida: <strong>{sim.mB === 0 ? "já garantida hoje" : sim.mB > 0 ? formatMonthOffset(sim.mB) : "após a idade-alvo"}</strong>
                        </div>
                        <div className="text-[var(--arvo-ink-2)]">
                            Plano patrimonial: <strong className="num">{pct(derived.pctRendaDesejada, 0)}</strong> da renda desejada aos {inp.idadeAposentadoria} anos
                        </div>
                        <div className="text-[var(--arvo-ink-2)]">
                            Carteira Bússola: <strong>{payload.bussola.perfil}</strong> ({payload.bussola.familia})
                        </div>
                    </div>
                </div>

                <table className="w-full text-xs border-collapse mb-4">
                    <thead>
                        <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-left text-[var(--arvo-muted)] uppercase">
                            <th className="py-2 px-2.5 font-semibold">Marco</th>
                            <th className="py-2 px-2.5 font-semibold">Situação</th>
                            <th className="py-2 px-2.5 font-semibold">Síntese</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                        <tr>
                            <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">1. Raio-X</td>
                            <td className="py-2 px-2.5">{derived.reservaFalta <= 0.01 ? "Estruturado" : "Em ajuste"}</td>
                            <td className="py-2 px-2.5 text-[var(--arvo-ink-2)]">
                                {derived.reservaFalta <= 0.01 ? "Reserva concluída" : `Completar ${brl(derived.reservaFalta)} na reserva`}
                            </td>
                        </tr>
                        <tr>
                            <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">2. Proteção</td>
                            <td className="py-2 px-2.5">{derived.totalLacunaSeguro <= 0 ? "Adequado" : "Atenção"}</td>
                            <td className="py-2 px-2.5 text-[var(--arvo-ink-2)]">
                                {derived.totalLacunaSeguro <= 0 ? "Coberturas alinhadas" : `Lacuna estimada de ${brl(derived.totalLacunaSeguro)}`}
                            </td>
                        </tr>
                        <tr>
                            <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">3. Metas</td>
                            <td className="py-2 px-2.5">{payload.metas.length > 0 ? "Mapeado" : "Foco aposentadoria"}</td>
                            <td className="py-2 px-2.5 text-[var(--arvo-ink-2)]">
                                {payload.metas.length > 0 ? `${payload.metas.length} meta(s) (${brl(derived.totalAportesMetas)}/mês)` : "Sem metas intermediárias cadastradas"}
                            </td>
                        </tr>
                        <tr>
                            <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">4. Aposentadoria</td>
                            <td className="py-2 px-2.5">{derived.pctRendaDesejada >= 99.5 ? "No caminho" : "Calibrar"}</td>
                            <td className="py-2 px-2.5 text-[var(--arvo-ink-2)] num">
                                {brl(sim.rendaN)}/mês projetados ({pct(derived.pctRendaDesejada, 0)} da meta)
                            </td>
                        </tr>
                        <tr>
                            <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">5. Fiscal</td>
                            <td className="py-2 px-2.5">{derived.pgblEspaco > 500 ? "Oportunidade" : "Otimizado"}</td>
                            <td className="py-2 px-2.5 text-[var(--arvo-ink-2)]">
                                Declaração {payload.fiscal.declaracao} · IR diferido potencial {brl(derived.irDiferidoAnual)}/ano
                            </td>
                        </tr>
                        <tr>
                            <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">6. Legado</td>
                            <td className="py-2 px-2.5">{derived.checklistConcluidos === derived.checklistTotal ? "Estruturado" : "Pendências"}</td>
                            <td className="py-2 px-2.5 text-[var(--arvo-ink-2)]">
                                {derived.checklistConcluidos}/{derived.checklistTotal} itens · custo estimado de inventário {brl(derived.custoTotalInventario)}
                            </td>
                        </tr>
                    </tbody>
                </table>

                <RecommendationBlock
                    title="Prioridades dos próximos 90 dias"
                    items={payload.acoes.filter(([p]) => p === "Alta").map(([, a, pr, r]) => `${a} (${pr} · ${r})`)}
                />
            </SheetChrome>

            {/* ── SEÇÃO 2: MARCO 1 · RAIO-X ─────────────────────────────────── */}
            {derived.hasSection[2] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(2)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Marco 1"
                        title="2. Raio-X financeiro e fluxo de caixa"
                        subtitle={`Inflação pessoal estimada em ${pct(payload.raioX.inflacaoPessoal, 2)} a.a. (IPCA de referência: ${pct(payload.raioX.ipca, 2)} a.a.).`}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-4">
                        {payload.raioX.entradas.length > 0 && (
                            <div>
                                <h3 className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Entradas líquidas mensais</h3>
                                <table className="w-full text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                            <th className="py-1.5 px-2 text-left">Origem</th>
                                            <th className="py-1.5 px-2 text-right">Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                        {payload.raioX.entradas.map(([k, v], i) => (
                                            <tr key={i}>
                                                <td className="py-1.5 px-2 text-[var(--arvo-ink)]">{k}</td>
                                                <td className="py-1.5 px-2 text-right num font-medium">{brl(v)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-[var(--arvo-paper)] font-semibold border-t border-[var(--arvo-line)]">
                                            <td className="py-1.5 px-2">Total</td>
                                            <td className="py-1.5 px-2 text-right num">{brl(derived.totalEntradas)}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        )}

                        {payload.raioX.gastos.length > 0 && (
                            <div>
                                <h3 className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Gastos mensais por categoria</h3>
                                <table className="w-full text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                            <th className="py-1.5 px-2 text-left">Categoria</th>
                                            <th className="py-1.5 px-2 text-right">Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                        {payload.raioX.gastos.map(([k, v], i) => (
                                            <tr key={i}>
                                                <td className="py-1.5 px-2 text-[var(--arvo-ink)]">{k}</td>
                                                <td className="py-1.5 px-2 text-right num font-medium">{brl(v)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-[var(--arvo-paper)] font-semibold border-t border-[var(--arvo-line)]">
                                            <td className="py-1.5 px-2">Total</td>
                                            <td className="py-1.5 px-2 text-right num">{brl(derived.totalGastos)}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        )}
                    </div>

                    <div className="p-4 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] text-xs mb-4">
                        <div className="font-semibold text-[var(--arvo-ink)]">Reserva de emergência ({payload.raioX.reserva.mesesMeta} meses)</div>
                        <div className="text-[var(--arvo-ink-2)] mt-1">
                            Guardada hoje: <strong className="num">{brl(payload.raioX.reserva.atual)}</strong> ({payload.raioX.reserva.onde}) ·
                            Meta técnica: <strong className="num">{brl(derived.reservaMeta)}</strong> ·
                            {derived.reservaFalta > 0 ? ` Faltam ${brl(derived.reservaFalta)}.` : " Meta integralmente atendida."}
                        </div>
                    </div>

                    {payload.raioX.dividas.length > 0 && (
                        <div className="mb-4">
                            <h3 className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Dívidas e financiamentos</h3>
                            <table className="w-full text-xs border-collapse">
                                <thead>
                                    <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                        <th className="py-1.5 px-2 text-left">Passivo</th>
                                        <th className="py-1.5 px-2 text-right">Saldo</th>
                                        <th className="py-1.5 px-2 text-right">Parcela/mês</th>
                                        <th className="py-1.5 px-2 text-left">Custo</th>
                                        <th className="py-1.5 px-2 text-left">Término</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                    {payload.raioX.dividas.map(([n, s, p, c, t], i) => (
                                        <tr key={i}>
                                            <td className="py-1.5 px-2 font-medium">{n}</td>
                                            <td className="py-1.5 px-2 text-right num">{brl(s)}</td>
                                            <td className="py-1.5 px-2 text-right num">{brl(p)}</td>
                                            <td className="py-1.5 px-2">{c}</td>
                                            <td className="py-1.5 px-2">{t}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <RecommendationBlock title="O que fazer · Marco 1" items={payload.recomendacoes.m1} />
                </SheetChrome>
            )}

            {/* ── SEÇÃO 3: MARCO 2 · PROTEÇÃO ───────────────────────────────── */}
            {derived.hasSection[3] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(3)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Marco 2"
                        title="3. Proteção pessoal e gestão de riscos"
                        subtitle="Comparativo entre o capital recomendado para blindagem familiar e as apólices ativas."
                    />
                    {derived.protecaoLinhas.length > 0 && (
                        <table className="w-full text-xs border-collapse mb-4">
                            <thead>
                                <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                    <th className="py-2 px-2.5 text-left">Risco</th>
                                    <th className="py-2 px-2.5 text-right">Necessário</th>
                                    <th className="py-2 px-2.5 text-right">Existente</th>
                                    <th className="py-2 px-2.5 text-right">Lacuna</th>
                                    <th className="py-2 px-2.5 text-left">Observação</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                {derived.protecaoLinhas.map((l, idx) => (
                                    <tr key={idx}>
                                        <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">{l.risco}</td>
                                        <td className="py-2 px-2.5 text-right num">{brl(l.necessario)}</td>
                                        <td className="py-2 px-2.5 text-right num">{brl(l.existente)}</td>
                                        <td className={`py-2 px-2.5 text-right num font-semibold ${l.lacuna > 0 ? "text-[var(--arvo-danger)]" : "text-[var(--arvo-positive)]"}`}>
                                            {l.lacuna > 0 ? brl(l.lacuna) : "Coberto"}
                                        </td>
                                        <td className="py-2 px-2.5 text-[var(--arvo-ink-2)]">{l.observacao}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                    <div className="p-3.5 rounded-[12px] bg-[var(--arvo-paper)] border border-[var(--arvo-line)] text-xs text-[var(--arvo-ink-2)]">
                        <strong className="text-[var(--arvo-ink)]">Plano de saúde:</strong> {payload.protecao.saude}
                    </div>
                    <RecommendationBlock title="O que fazer · Marco 2" items={payload.recomendacoes.m2} />
                </SheetChrome>
            )}

            {/* ── SEÇÃO 4: MARCO 3 · METAS ──────────────────────────────────── */}
            {derived.hasSection[4] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(4)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Marco 3"
                        title="4. Metas patrimoniais e distribuição dos aportes"
                        subtitle="Aporte mensal necessário por meta na carteira compatível com o horizonte."
                    />
                    {derived.metasCalculadas.length > 0 && (
                        <table className="w-full text-xs border-collapse mb-5">
                            <thead>
                                <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                    <th className="py-2 px-2.5 text-left">Meta</th>
                                    <th className="py-2 px-2.5 text-center">Ano-alvo</th>
                                    <th className="py-2 px-2.5 text-right">Valor</th>
                                    <th className="py-2 px-2.5 text-center">Carteira</th>
                                    <th className="py-2 px-2.5 text-right">Aporte/mês</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                {derived.metasCalculadas.map((m, idx) => (
                                    <tr key={idx}>
                                        <td className="py-2 px-2.5 font-medium text-[var(--arvo-ink)]">{m.nome}</td>
                                        <td className="py-2 px-2.5 text-center num">{m.ano}</td>
                                        <td className="py-2 px-2.5 text-right num">{brl(m.valor)}</td>
                                        <td className="py-2 px-2.5 text-center">{m.carteira}</td>
                                        <td className="py-2 px-2.5 text-right num font-semibold text-[var(--arvo-primary)]">
                                            {brl(m.aporteMensalNecessario)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="bg-[var(--arvo-paper)] font-semibold border-t border-[var(--arvo-line)]">
                                    <td colSpan={4} className="py-2 px-2.5">Total mensal estimado para metas</td>
                                    <td className="py-2 px-2.5 text-right num">{brl(derived.totalAportesMetas)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    )}

                    {payload.distribuicaoAportes.length > 0 && (
                        <div className="mb-4">
                            <h3 className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Distribuição mensal dos aportes</h3>
                            <table className="w-full text-xs border-collapse">
                                <thead>
                                    <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                        <th className="py-1.5 px-2.5 text-left">Destino</th>
                                        <th className="py-1.5 px-2.5 text-right">Valor mensal</th>
                                        <th className="py-1.5 px-2.5 text-right">% do total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                    {payload.distribuicaoAportes.map(([dest, val], i) => (
                                        <tr key={i}>
                                            <td className="py-1.5 px-2.5">{dest}</td>
                                            <td className="py-1.5 px-2.5 text-right num font-medium">{brl(val)}</td>
                                            <td className="py-1.5 px-2.5 text-right num">
                                                {derived.totalDistribuicaoAportes > 0 ? pct((val / derived.totalDistribuicaoAportes) * 100, 1) : "0,0%"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <RecommendationBlock title="O que fazer · Marco 3" items={payload.recomendacoes.m3} />
                </SheetChrome>
            )}

            {/* ── SEÇÃO 5: MARCO 4 · APOSENTADORIA ──────────────────────────── */}
            <SheetChrome
                clienteNome={payload.cliente.nome}
                dataBaseBr={dataBaseBr}
                versao={payload.documento.versao}
                pageNum={pageOf(5)}
                totalPages={totalPages}
                isPreview={isPreview}
                isExemplo={payload.documento.exemplo}
            >
                <SectionHeading
                    eyebrow="Marco 4"
                    title="5. Aposentadoria · Base e plano patrimonial"
                    subtitle={`Carteira ${inp.usarTaxaPropria ? `taxa própria (${pct(inp.taxaPropria, 1)} real)` : inp.carteira} · Ganho real líquido: IPCA + ${pct(sim.ra * 100, 2)} (nominal ${pct(sim.nominalAnnual * 100, 1)} a.a.).`}
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                    <div className="p-3 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Aposentadoria base</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">
                            {inp.prazoBaseMeses === 0 ? brl(sim.pvB) : `${brl(sim.apB)}/mês`}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5">
                            {inp.prazoBaseMeses === 0 ? `À vista hoje (falta ${brl(sim.vista)})` : `Por ${sim.Me} meses · ${brl(inp.rendaBase)}/mês`}
                        </div>
                    </div>
                    <div className="p-3 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Base garantida</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">
                            {sim.mB === 0 ? "Hoje" : sim.mB > 0 ? formatMonthOffset(sim.mB) : "Após meta"}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5">
                            {sim.mB > 0 ? formatTempoMeses(sim.mB) : `Capital base: ${brl(sim.CB)}`}
                        </div>
                    </div>
                    <div className="p-3 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-primary-tint)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-primary)]">Renda aos {inp.idadeAposentadoria}</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-primary)] mt-1 num">
                            {brl(sim.rendaN)}/mês
                        </div>
                        <div className="text-xs text-[var(--arvo-ink-2)] mt-0.5 num">
                            {pct(derived.pctRendaDesejada, 0)} de {brl(inp.rendaDesejada)}
                        </div>
                    </div>
                    <div className="p-3 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Patrimônio aos {inp.idadeAposentadoria}</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">
                            {brl(sim.PN)}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5 num">
                            Nominal: {brl(sim.PN * sim.nominalFactor)}
                        </div>
                    </div>
                </div>

                <RetirementSvgChart payload={payload} />

                <div className="mt-4">
                    <h3 className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Sensibilidade por carteira ARVO</h3>
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                <th className="py-1.5 px-2 text-left">Carteira</th>
                                <th className="py-1.5 px-2 text-right">Hist. 36m</th>
                                <th className="py-1.5 px-2 text-right">Retorno real</th>
                                <th className="py-1.5 px-2 text-right">Aporte base</th>
                                <th className="py-1.5 px-2 text-center">Base garantida</th>
                                <th className="py-1.5 px-2 text-right">Renda plano</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                            {derived.retirementSensitivity.map((s) => (
                                <tr key={s.nome} className={s.nome === inp.carteira && !inp.usarTaxaPropria ? "bg-[var(--arvo-primary-tint)]/60 font-semibold" : ""}>
                                    <td className="py-1.5 px-2">{s.nome}</td>
                                    <td className="py-1.5 px-2 text-right num">{pct(s.historico36m, 1)}</td>
                                    <td className="py-1.5 px-2 text-right num">IPCA + {pct(s.retornoReal, 2)}</td>
                                    <td className="py-1.5 px-2 text-right num">{inp.prazoBaseMeses === 0 ? brl(s.sim.pvB) : brl(s.sim.apB)}</td>
                                    <td className="py-1.5 px-2 text-center num">{s.sim.mB === 0 ? "Hoje" : s.sim.mB > 0 ? formatMonthOffset(s.sim.mB) : "Após meta"}</td>
                                    <td className="py-1.5 px-2 text-right num">{brl(s.sim.rendaN)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <RecommendationBlock title="O que fazer · Marco 4" items={payload.recomendacoes.m4} />
            </SheetChrome>

            {/* ── SEÇÃO 6: ESTRATÉGIA (BÚSSOLA) ─────────────────────────────── */}
            {derived.hasSection[6] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(6)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Estratégia recomendada"
                        title={`6. Bússola ARVO · ${payload.bussola.perfil}`}
                        subtitle={`${payload.bussola.familia} · Volatilidade: ${payload.bussola.volatilidade} · Histórico: ${payload.bussola.historico}`}
                    />
                    <p className="text-xs text-[var(--arvo-ink-2)] mb-4 leading-relaxed">{payload.bussola.descricao}</p>

                    <div className="mb-5">
                        <div className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Alocação alvo por classe</div>
                        <div className="flex h-4 w-full rounded-full overflow-hidden border border-[var(--arvo-line)]">
                            {payload.bussola.classes.map(([cls, peso, cor]) => (
                                <div key={cls} style={{ width: `${peso}%`, backgroundColor: cor }} title={`${cls}: ${pct(peso, 1)}`} />
                            ))}
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-2.5 text-xs">
                            {payload.bussola.classes.map(([cls, peso, cor]) => (
                                <div key={cls} className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: cor }} />
                                    <span className="text-[var(--arvo-ink-2)] truncate">{cls}:</span>
                                    <span className="font-semibold text-[var(--arvo-ink)] num">{pct(peso, 1)}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                <th className="py-1.5 px-2 text-left">Ativo recomendado</th>
                                <th className="py-1.5 px-2 text-left">Classe</th>
                                <th className="py-1.5 px-2 text-left">Gestora</th>
                                <th className="py-1.5 px-2 text-right">Peso alvo</th>
                                <th className="py-1.5 px-2 text-right">Valor alvo</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                            {payload.bussola.ativos.map(([ativo, classe, gestora, peso], idx) => {
                                const baseVal = derived.totalCarteiraConsolidada > 0 ? derived.totalCarteiraConsolidada : inp.patrimonioInicial
                                return (
                                    <tr key={idx}>
                                        <td className="py-1.5 px-2 font-medium text-[var(--arvo-ink)]">{ativo}</td>
                                        <td className="py-1.5 px-2 text-[var(--arvo-ink-2)]">{classe}</td>
                                        <td className="py-1.5 px-2 text-[var(--arvo-muted)]">{gestora}</td>
                                        <td className="py-1.5 px-2 text-right num font-semibold">{pct(peso, 1)}</td>
                                        <td className="py-1.5 px-2 text-right num">{baseVal > 0 ? brl((baseVal * peso) / 100) : "—"}</td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </SheetChrome>
            )}

            {/* ── SEÇÃO 7: CARTEIRA CONSOLIDADA ─────────────────────────────── */}
            {derived.hasSection[7] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(7)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Diagnóstico da carteira"
                        title="7. Carteira consolidada e ajustes"
                        subtitle={`Total investido de ${brl(derived.totalCarteiraConsolidada)}. Desvios abaixo de 2 p.p. são considerados em dia.`}
                    />

                    <table className="w-full text-xs border-collapse mb-5">
                        <thead>
                            <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                <th className="py-1.5 px-2 text-left">Classe</th>
                                <th className="py-1.5 px-2 text-right">Atual</th>
                                <th className="py-1.5 px-2 text-right">Alvo</th>
                                <th className="py-1.5 px-2 text-right">Desvio</th>
                                <th className="py-1.5 px-2 text-right">Ajuste (R$)</th>
                                <th className="py-1.5 px-2 text-center">Situação</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                            {derived.alocacaoPorClasse.map((a) => (
                                <tr key={a.classe}>
                                    <td className="py-1.5 px-2 font-medium text-[var(--arvo-ink)]">{a.classe}</td>
                                    <td className="py-1.5 px-2 text-right num">{pct(a.pesoAtual, 1)}</td>
                                    <td className="py-1.5 px-2 text-right num">{pct(a.pesoAlvo, 1)}</td>
                                    <td className="py-1.5 px-2 text-right num">
                                        {a.ajustePp >= 0 ? "+" : ""}{a.ajustePp.toFixed(1).replace(".", ",")} p.p.
                                    </td>
                                    <td className="py-1.5 px-2 text-right num">
                                        {a.status === "Em dia" ? "—" : `${a.valorAjuste >= 0 ? "+" : ""}${brl(a.valorAjuste)}`}
                                    </td>
                                    <td className="py-1.5 px-2 text-center font-semibold text-[var(--arvo-primary)]">{a.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <h3 className="text-xs font-semibold text-[var(--arvo-ink)] mb-2">Ativos consolidados</h3>
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                <th className="py-1.5 px-2 text-left">Ativo</th>
                                <th className="py-1.5 px-2 text-left">Classe</th>
                                <th className="py-1.5 px-2 text-right">Valor</th>
                                <th className="py-1.5 px-2 text-right">% total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                            {derived.ativosConsolidados.map((a) => (
                                <tr key={a.ativo}>
                                    <td className="py-1.5 px-2 font-medium text-[var(--arvo-ink)]">{a.ativo}</td>
                                    <td className="py-1.5 px-2 text-[var(--arvo-ink-2)]">{a.classe}</td>
                                    <td className="py-1.5 px-2 text-right num">{brl(a.valor)}</td>
                                    <td className="py-1.5 px-2 text-right num">{pct(a.pctTotal, 1)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <RecommendationBlock title="O que fazer · Carteira" items={payload.recomendacoes.carteira} />
                </SheetChrome>
            )}

            {/* ── SEÇÃO 8: CARTEIRAS POR INSTITUIÇÃO ────────────────────────── */}
            {derived.hasSection[8] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(8)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Detalhamento por custódia"
                        title="8. Carteiras por instituição"
                        subtitle="Abertura individual por banco ou corretora."
                    />
                    <div className="space-y-5">
                        {derived.totalPorInstituicao.map((cart, cIdx) => (
                            <div key={cIdx} className="break-inside-avoid">
                                <div className="flex items-center justify-between mb-1.5">
                                    <h3 className="text-xs font-semibold text-[var(--arvo-ink)]">
                                        {cart.instituicao} — {cart.nome}
                                    </h3>
                                    <span className="text-xs font-semibold text-[var(--arvo-primary)] num">
                                        {brl(cart.valor)} ({pct(cart.pctTotal, 1)} do total)
                                    </span>
                                </div>
                                <table className="w-full text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                            <th className="py-1.5 px-2 text-left">Ativo</th>
                                            <th className="py-1.5 px-2 text-left">Classe</th>
                                            <th className="py-1.5 px-2 text-right">Valor</th>
                                            <th className="py-1.5 px-2 text-right">% carteira</th>
                                            <th className="py-1.5 px-2 text-right">% total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                        {cart.ativos.map((a, aIdx) => (
                                            <tr key={aIdx}>
                                                <td className="py-1.5 px-2 font-medium text-[var(--arvo-ink)]">{a.ativo}</td>
                                                <td className="py-1.5 px-2 text-[var(--arvo-ink-2)]">{a.classe}</td>
                                                <td className="py-1.5 px-2 text-right num">{brl(a.valor)}</td>
                                                <td className="py-1.5 px-2 text-right num">{pct(a.pctCarteira, 1)}</td>
                                                <td className="py-1.5 px-2 text-right num">{pct(a.pctTotal, 1)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                </SheetChrome>
            )}

            {/* ── SEÇÃO 9: MARCO 5 · FISCAL ─────────────────────────────────── */}
            <SheetChrome
                clienteNome={payload.cliente.nome}
                dataBaseBr={dataBaseBr}
                versao={payload.documento.versao}
                pageNum={pageOf(9)}
                totalPages={totalPages}
                isPreview={isPreview}
                isExemplo={payload.documento.exemplo}
            >
                <SectionHeading
                    eyebrow="Marco 5"
                    title="9. Inteligência fiscal e eficiência tributária"
                    subtitle="Análise de declaração do IR, limite dedutível em PGBL (12%), títulos isentos e estrutura societária."
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Declaração</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1">{payload.fiscal.declaracao}</div>
                        <div className="text-xs text-[var(--arvo-muted)] num">Alíquota {pct(payload.fiscal.aliquotaMarginal, 1)}</div>
                    </div>
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Renda tributável</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">{brl(payload.fiscal.rendaTributavelAnual)}</div>
                        <div className="text-xs text-[var(--arvo-muted)]">Anual</div>
                    </div>
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Limite PGBL (12%)</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">{brl(derived.pgblLimite)}</div>
                        <div className="text-xs text-[var(--arvo-muted)] num">Atual: {brl(payload.fiscal.pgblAtual)}</div>
                    </div>
                    <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-primary-tint)]">
                        <div className="text-xs font-semibold uppercase text-[var(--arvo-primary)]">IR diferido potencial</div>
                        <div className="font-display text-base font-semibold text-[var(--arvo-primary)] mt-1 num">{brl(derived.irDiferidoAnual)}/ano</div>
                        <div className="text-xs text-[var(--arvo-ink-2)] num">Espaço: {brl(derived.pgblEspaco)}</div>
                    </div>
                </div>
                <div className="space-y-2 text-xs text-[var(--arvo-ink-2)] mb-4">
                    <p><strong className="text-[var(--arvo-ink)]">Societário e rendimentos:</strong> {payload.fiscal.societario}</p>
                    <p>
                        <strong className="text-[var(--arvo-ink)]">Ativos isentos mapeados:</strong>{" "}
                        {payload.fiscal.isentos.length > 0 ? payload.fiscal.isentos.join(", ") : "Nenhum título isento declarado."}
                    </p>
                </div>
                <RecommendationBlock title="O que fazer · Marco 5" items={payload.recomendacoes.m5} />
            </SheetChrome>

            {/* ── SEÇÃO 10: MARCO 6 · LEGADO ────────────────────────────────── */}
            {derived.hasSection[10] && (
                <SheetChrome
                    clienteNome={payload.cliente.nome}
                    dataBaseBr={dataBaseBr}
                    versao={payload.documento.versao}
                    pageNum={pageOf(10)}
                    totalPages={totalPages}
                    isPreview={isPreview}
                    isExemplo={payload.documento.exemplo}
                >
                    <SectionHeading
                        eyebrow="Marco 6"
                        title="10. Legado e estrutura sucessória"
                        subtitle={`Estimativa com ITCMD de ${pct(payload.legado.aliquotaItcmd, 1)} (UF ${payload.cliente.uf}) e custas de ${pct(payload.legado.custosInventario, 1)}.`}
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                        <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                            <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Inventariável</div>
                            <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">{brl(derived.patrimonioInventariavel)}</div>
                        </div>
                        <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                            <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">ITCMD ({pct(payload.legado.aliquotaItcmd, 1)})</div>
                            <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">{brl(derived.custoItcmd)}</div>
                        </div>
                        <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)]">
                            <div className="text-xs font-semibold uppercase text-[var(--arvo-muted)]">Custas ({pct(payload.legado.custosInventario, 1)})</div>
                            <div className="font-display text-base font-semibold text-[var(--arvo-ink)] mt-1 num">{brl(derived.custoHonorarios)}</div>
                        </div>
                        <div className="p-3.5 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-primary-tint)]">
                            <div className="text-xs font-semibold uppercase text-[var(--arvo-primary)]">Custo total</div>
                            <div className="font-display text-base font-semibold text-[var(--arvo-primary)] mt-1 num">{brl(derived.custoTotalInventario)}</div>
                        </div>
                    </div>

                    {payload.legado.imoveis.length > 0 && (
                        <table className="w-full text-xs border-collapse mb-4">
                            <thead>
                                <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                    <th className="py-1.5 px-2 text-left">Imóvel / Bem</th>
                                    <th className="py-1.5 px-2 text-right">Valor</th>
                                    <th className="py-1.5 px-2 text-right">Dívida</th>
                                    <th className="py-1.5 px-2 text-right">Líquido</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                {payload.legado.imoveis.map(([bem, v, d], i) => (
                                    <tr key={i}>
                                        <td className="py-1.5 px-2 font-medium">{bem}</td>
                                        <td className="py-1.5 px-2 text-right num">{brl(v)}</td>
                                        <td className="py-1.5 px-2 text-right num">{brl(d)}</td>
                                        <td className="py-1.5 px-2 text-right num font-semibold">{brl(Math.max(0, v - d))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                                <th className="py-1.5 px-2.5 text-left">Checklist de governança</th>
                                <th className="py-1.5 px-2.5 text-center">Situação</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                            {payload.legado.checklist.map(([item, feito], i) => (
                                <tr key={i}>
                                    <td className="py-1.5 px-2.5 text-[var(--arvo-ink)]">{item}</td>
                                    <td className={`py-1.5 px-2.5 text-center font-semibold ${feito ? "text-[var(--arvo-positive)]" : "text-[var(--arvo-warning)]"}`}>
                                        {feito ? "Concluído" : "Pendente"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <RecommendationBlock title="O que fazer · Marco 6" items={payload.recomendacoes.m6} />
                </SheetChrome>
            )}

            {/* ── SEÇÃO 11: PLANO DE AÇÃO ───────────────────────────────────── */}
            <SheetChrome
                clienteNome={payload.cliente.nome}
                dataBaseBr={dataBaseBr}
                versao={payload.documento.versao}
                pageNum={pageOf(11)}
                totalPages={totalPages}
                isPreview={isPreview}
                isExemplo={payload.documento.exemplo}
            >
                <SectionHeading
                    eyebrow="Execução"
                    title="11. Plano de ação"
                    subtitle={`Prioridades revisadas pelo planejador. Próxima revisão trimestral: ${payload.documento.proximaRevisao}.`}
                />
                <table className="w-full text-xs border-collapse">
                    <thead>
                        <tr className="bg-[var(--arvo-paper)] border-y border-[var(--arvo-line)] text-[var(--arvo-muted)] uppercase">
                            <th className="py-2 px-2 text-center">Prioridade</th>
                            <th className="py-2 px-2 text-left">Ação recomendada</th>
                            <th className="py-2 px-2 text-left">Prazo</th>
                            <th className="py-2 px-2 text-left">Responsável</th>
                            <th className="py-2 px-2 text-center">Feito</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                        {payload.acoes.map(([prio, acao, prazo, resp], idx) => (
                            <tr key={idx}>
                                <td className="py-2.5 px-2 text-center">
                                    <span
                                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                                            prio === "Alta"
                                                ? "bg-[var(--arvo-danger-bg)] text-[var(--arvo-danger)]"
                                                : prio === "Média"
                                                ? "bg-[var(--arvo-warning-bg)] text-[var(--arvo-warning)]"
                                                : "bg-[var(--arvo-paper)] text-[var(--arvo-muted)]"
                                        }`}
                                    >
                                        {prio}
                                    </span>
                                </td>
                                <td className="py-2.5 px-2 text-[var(--arvo-ink)] font-medium">{acao}</td>
                                <td className="py-2.5 px-2 text-[var(--arvo-ink-2)]">{prazo}</td>
                                <td className="py-2.5 px-2 text-[var(--arvo-ink-2)]">{resp}</td>
                                <td className="py-2.5 px-2 text-center">
                                    <span className="inline-block w-3.5 h-3.5 border border-[var(--arvo-muted)] rounded-[3px]" />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </SheetChrome>

            {/* ── SEÇÃO 12: PREMISSAS E AVISOS ──────────────────────────────── */}
            <SheetChrome
                clienteNome={payload.cliente.nome}
                dataBaseBr={dataBaseBr}
                versao={payload.documento.versao}
                pageNum={pageOf(12)}
                totalPages={totalPages}
                isPreview={isPreview}
                isExemplo={payload.documento.exemplo}
            >
                <SectionHeading
                    eyebrow="Transparência e metodologia"
                    title="12. Premissas, fórmulas e avisos legais"
                />
                <ul className="space-y-2 text-xs text-[var(--arvo-ink-2)] leading-relaxed mb-6">
                    <li>· <strong>Retorno real líquido:</strong> (1 + retorno histórico 36 meses) ÷ (1 + inflação) − 1 − deságio, capitalizado mensalmente pela taxa equivalente.</li>
                    <li>· <strong>Aposentadoria:</strong> modo preservar = renda × 12 ÷ taxa de retirada; modo consumir = valor presente da série até a idade-limite.</li>
                    <li>· <strong>Base garantida:</strong> primeiro mês em que o patrimônio projetado alcança o valor presente do capital da base.</li>
                    <li>· <strong>Reserva de emergência:</strong> gastos mensais × 6 meses (estáveis) ou × 12 meses (renda variável / PJ).</li>
                    <li>· <strong>Rebalanceamento:</strong> ajuste por classe = peso alvo da Bússola − peso atual. Desvios menores que 2 pontos percentuais são considerados em dia.</li>
                    <li>· <strong>PGBL:</strong> teto de 12% da renda tributável anual exclusivo para declaração completa; IR diferido = espaço adicional × alíquota marginal.</li>
                    <li>· <strong>Sucessão:</strong> patrimônio inventariável = imóveis líquidos + investimentos − VGBL + reserva; custo estimado = patrimônio × (ITCMD + custas).</li>
                </ul>

                <div className="p-4 rounded-[12px] bg-[var(--arvo-paper)] border border-[var(--arvo-line)] text-xs text-[var(--arvo-muted)] leading-relaxed mb-10">
                    Este planejamento foi elaborado em modelo fee-only (livre de comissões de produtos) com base nas
                    informações fornecidas pelo cliente na data-base indicada. Projeções financeiras dependem das
                    premissas adotadas e não representam garantia de rentabilidade futura. Rentabilidade passada não
                    garante resultados futuros.
                </div>

                <div className="grid grid-cols-2 gap-10 mt-10 pt-6">
                    <div className="border-t border-[var(--arvo-line)] pt-2">
                        <div className="text-xs font-semibold text-[var(--arvo-ink)]">
                            {payload.planejador.nome}, {payload.planejador.certificacao}
                        </div>
                        <div className="text-xs text-[var(--arvo-muted)]">{payload.planejador.empresa}</div>
                    </div>
                    <div className="border-t border-[var(--arvo-line)] pt-2">
                        <div className="text-xs font-semibold text-[var(--arvo-ink)]">{payload.cliente.nome}</div>
                        <div className="text-xs text-[var(--arvo-muted)]">Ciente em ____/____/________</div>
                    </div>
                </div>
            </SheetChrome>
        </div>
    )
}
