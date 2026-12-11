"use client"

import React, { useState, useMemo, useEffect, useRef, useCallback } from "react"
import { Link2, Check, Loader2, AlertCircle, Plus, Minus } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/arvo-primitives"
import { brl, pct, anos } from "@/lib/format"
import {
    DEFAULT_RETIREMENT_INPUT,
    getArvoPortfolios36m,
    calcRealReturn,
    validateRetirementInput,
    simulateRetirement,
    formatMil,
    formatTempoMeses,
    formatMonthOffset,
    type RetirementInput,
    type RetirementPortfolioName,
} from "@/lib/retirement-engine"

function formatBrlInput(val: number): string {
    const safe = Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0
    return safe.toLocaleString("pt-BR")
}

function parseBrlInput(raw: string): number {
    const digits = raw.replace(/\D/g, "")
    return digits ? Number(digits) : 0
}

function parseDecimalInput(raw: string): number {
    const cleaned = raw.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")
    const n = Number(cleaned)
    return Number.isFinite(n) ? n : 0
}

function formatDecimalInput(val: number): string {
    return val.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export interface CalculadoraAposentadoriaUnificadaProps {
    /** Oculta PageHeader quando embutida dentro da Central de Calculadoras */
    compactHeader?: boolean
}

export function CalculadoraAposentadoriaUnificada({
    compactHeader = false,
}: CalculadoraAposentadoriaUnificadaProps) {
    const portfolios = useMemo(() => getArvoPortfolios36m("Geral", "Normal"), [])

    const [input, setInput] = useState<RetirementInput>(DEFAULT_RETIREMENT_INPUT)
    const [rawDecimals, setRawDecimals] = useState({
        desagio: formatDecimalInput(DEFAULT_RETIREMENT_INPUT.desagio),
        inflacao: formatDecimalInput(DEFAULT_RETIREMENT_INPUT.inflacao),
        taxaPropria: formatDecimalInput(DEFAULT_RETIREMENT_INPUT.taxaPropria),
        retiradaOutra: formatDecimalInput(DEFAULT_RETIREMENT_INPUT.retiradaOutra),
    })
    const [chartMode, setChartMode] = useState<"real" | "nominal">("real")
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [saveTime, setSaveTime] = useState<string | null>(null)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [detailsOpen, setDetailsOpen] = useState(false)

    // Chart geometry & hover state
    const chartWrapRef = useRef<HTMLDivElement | null>(null)
    const [chartWidth, setChartWidth] = useState(860)
    const [hoverMonth, setHoverMonth] = useState<number | null>(null)
    const [hoverX, setHoverX] = useState(0)

    useEffect(() => {
        let active = true
        async function loadSaved() {
            try {
                const res = await fetch("/api/user/aposentadoria")
                if (!res.ok) return
                const data = await res.json()
                if (!active || !data?.aposentadoria) return
                const loaded: RetirementInput = data.aposentadoria
                setInput(loaded)
                setRawDecimals({
                    desagio: formatDecimalInput(loaded.desagio),
                    inflacao: formatDecimalInput(loaded.inflacao),
                    taxaPropria: formatDecimalInput(loaded.taxaPropria),
                    retiradaOutra: formatDecimalInput(loaded.retiradaOutra),
                })
                if (data.updatedAt) {
                    const d = new Date(data.updatedAt)
                    if (!Number.isNaN(d.getTime())) {
                        setSaveTime(
                            d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                        )
                    }
                }
            } catch {
                // fallback silencioso aos valores padrão
            } finally {
                if (active) setIsLoading(false)
            }
        }
        loadSaved()
        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        const el = chartWrapRef.current
        if (!el || typeof ResizeObserver === "undefined") return
        const update = () => {
            if (el.clientWidth > 0) setChartWidth(el.clientWidth)
        }
        update()
        const ro = new ResizeObserver(update)
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    const updateField = useCallback(<K extends keyof RetirementInput>(key: K, val: RetirementInput[K]) => {
        setInput((prev) => ({ ...prev, [key]: val }))
    }, [])

    const handleDecimalChange = (
        key: "desagio" | "inflacao" | "taxaPropria" | "retiradaOutra",
        raw: string
    ) => {
        setRawDecimals((prev) => ({ ...prev, [key]: raw }))
        updateField(key, parseDecimalInput(raw))
    }

    const { errors, ra } = useMemo(
        () => validateRetirementInput(input, portfolios),
        [input, portfolios]
    )

    const sim = useMemo(() => {
        if (errors.length > 0) return null
        return simulateRetirement(ra, input)
    }, [errors.length, ra, input])

    const handleSave = async () => {
        if (errors.length > 0) return
        setIsSaving(true)
        setSaveError(null)
        try {
            const res = await fetch("/api/user/aposentadoria", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(input),
            })
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}))
                throw new Error(errData?.error || "Não foi possível salvar agora.")
            }
            const now = new Date()
            setSaveTime(now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))
        } catch (err: any) {
            setSaveError(err?.message || "Erro ao salvar simulação.")
        } finally {
            setIsSaving(false)
        }
    }

    // Sensibilidade por carteira ARVO
    const sensitivityRows = useMemo(() => {
        if (errors.length > 0) return []
        return portfolios.map((c) => {
            const cRa = calcRealReturn(c.historical36m, input.inflacao, input.desagio)
            if (!(cRa > 0 && cRa < 0.2)) {
                return { portfolio: c, valid: false as const, ra: cRa }
            }
            const cSim = simulateRetirement(cRa, { ...input, carteira: c.name, usarTaxaPropria: false })
            return { portfolio: c, valid: true as const, ra: cRa, sim: cSim }
        })
    }, [portfolios, input, errors.length])

    // Gráfico SVG responsivo (reproduz exatamente arvo-aposentadoria-unificada.html)
    const chartData = useMemo(() => {
        if (!sim) return null
        const W = Math.max(300, chartWidth)
        const sm = W < 640
        const H = sm ? 320 : 420
        const L = sm ? 48 : 64
        const R = sm ? 12 : 168
        const T = 34
        const B = 30
        const N = sim.N
        const inf = input.inflacao / 100

        const nf = (m: number) => (chartMode === "nominal" ? Math.pow(1 + inf, m / 12) : 1)
        const fP = (m: number) => sim.patrimonioProjetado(m) * nf(m)
        const fB = (m: number) => sim.minimoBase(m) * nf(m)
        const fD = (m: number) => sim.minimoPlano(m) * nf(m)

        const rawMax = Math.max(fD(N), fP(N), fB(N), 1000) * 1.05
        const mag = Math.pow(10, Math.floor(Math.log10(rawMax / 4)))
        const stp = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => rawMax / v <= 5) || mag * 10
        const top = Math.ceil(rawMax / stp) * stp

        const x = (m: number) => L + ((W - L - R) * m) / N
        const y = (v: number) => T + (H - T - B) * (1 - Math.min(Math.max(0, v), top) / top)
        const step = Math.max(1, Math.round(N / 160))

        const buildPath = (fn: (m: number) => number) => {
            const pts: string[] = []
            for (let m = 0; m <= N; m += step) {
                pts.push(`${pts.length === 0 ? "M" : "L"}${x(m).toFixed(1)} ${y(fn(m)).toFixed(1)}`)
            }
            pts.push(`L${x(N).toFixed(1)} ${y(fn(N)).toFixed(1)}`)
            return pts.join(" ")
        }

        const pathP = buildPath(fP)
        const pathB = buildPath(fB)
        const pathD = buildPath(fD)
        const areaP = `${pathP} L${x(N).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`

        const yTicks: number[] = []
        for (let i = 0, nt = Math.round(top / stp); i <= nt; i++) {
            yTicks.push(stp * i)
        }

        const span = input.idadeAposentadoria - input.idadeAtual
        const ys = span <= 15 ? (sm ? 5 : 2) : span <= 30 ? (sm ? 10 : 5) : 10
        const xTicks: { age: number; pos: number; anchor: "start" | "middle" | "end"; label: string }[] = []
        for (let a = input.idadeAtual; a <= input.idadeAposentadoria; a++) {
            if (a !== input.idadeAtual && a !== input.idadeAposentadoria && a % ys !== 0) continue
            if (
                a !== input.idadeAposentadoria &&
                a !== input.idadeAtual &&
                (input.idadeAposentadoria - a < ys * 0.6 || a - input.idadeAtual < ys * 0.6)
            ) {
                continue
            }
            xTicks.push({
                age: a,
                pos: x((a - input.idadeAtual) * 12),
                anchor: a === input.idadeAtual ? "start" : a === input.idadeAposentadoria ? "end" : "middle",
                label: a === input.idadeAposentadoria ? `${input.idadeAposentadoria} anos` : String(a),
            })
        }

        const endLabels = sm
            ? []
            : [
                  { v: fD(N), t: `Plano ${formatMil(fD(N))}`, c: "#123044", yy: y(fD(N)) },
                  { v: fP(N), t: `Projeção ${formatMil(fP(N))}`, c: "#2B6E76", yy: y(fP(N)) },
                  { v: fB(N), t: `Base ${formatMil(fB(N))}`, c: "#7A5A20", yy: y(fB(N)) },
              ].sort((a, b) => a.yy - b.yy)

        for (let i = 1; i < endLabels.length; i++) {
            if (endLabels[i].yy - endLabels[i - 1].yy < 18) {
                endLabels[i].yy = endLabels[i - 1].yy + 18
            }
        }

        const xb = sim.mB < 0 ? x(N) : x(sim.mB)

        return {
            W,
            H,
            L,
            R,
            T,
            B,
            N,
            sm,
            x,
            y,
            fP,
            fB,
            fD,
            pathP,
            pathB,
            pathD,
            areaP,
            yTicks,
            xTicks,
            endLabels,
            xb,
        }
    }, [sim, chartWidth, chartMode, input.inflacao, input.idadeAtual, input.idadeAposentadoria])

    const handleChartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!chartData || !chartWrapRef.current) return
        const rect = chartWrapRef.current.getBoundingClientRect()
        const px = e.clientX - rect.left
        if (px < chartData.L || px > chartData.W - chartData.R) {
            setHoverMonth(null)
            return
        }
        const m = Math.max(
            0,
            Math.min(
                chartData.N,
                Math.round(((px - chartData.L) / (chartData.W - chartData.L - chartData.R)) * chartData.N)
            )
        )
        setHoverMonth(m)
        setHoverX(px)
    }

    const yearsTotal = Math.max(1, input.idadeAposentadoria - input.idadeAtual)
    const swrPct = sim ? sim.swr * 100 : input.retirada === "classica" ? 4 : input.retiradaOutra
    const raPct = ra * 100

    const withdrawalMessage =
        swrPct < raPct - 0.05
            ? `Sacar ${pct(swrPct, 1)} ao ano. Menos que o rendimento: o patrimônio continua crescendo em poder de compra.`
            : swrPct <= raPct + 0.05
                ? `Sacar ${pct(swrPct, 1)} ao ano. Igual ao rendimento: o patrimônio se mantém em poder de compra.`
                : `Sacar ${pct(swrPct, 1)} ao ano. Mais que o rendimento: o patrimônio diminui com o tempo, mesmo preservando o principal no papel.`

    // Camadas do patrimônio na aposentadoria
    const layers = useMemo(() => {
        if (!sim) return null
        const tot = Math.max(sim.CD, sim.PN, 1)
        const baseAmt = Math.min(sim.PN, sim.CB)
        const planAmt = Math.max(0, Math.min(sim.PN, sim.CD) - sim.CB)
        const gapAmt = Math.max(0, sim.CD - sim.PN)
        const surplusAmt = Math.max(0, sim.PN - sim.CD)
        return {
            tot,
            baseAmt,
            planAmt,
            gapAmt,
            surplusAmt,
            pctOf: (v: number) => `${((v / tot) * 100).toFixed(2)}%`,
        }
    }, [sim])

    return (
        <div className="w-full space-y-5">
            {/* Cabeçalho */}
            {!compactHeader ? (
                <PageHeader
                    eyebrow="Plano de aposentadoria"
                    title="Aposentadoria base e plano patrimonial"
                    description="A base é o mínimo garantido, como uma aposentadoria do governo que você mesmo constrói. O plano é a aposentadoria que você quer. Os dois saem do mesmo patrimônio, em poder de compra de hoje."
                    actions={
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--arvo-ink-2)] bg-[var(--arvo-paper)] border border-[var(--arvo-line)] rounded-full px-3 py-1.5 whitespace-nowrap">
                                <span className="w-2 h-2 rounded-full bg-[var(--arvo-primary)]" />
                                Valores em reais de hoje
                            </span>
                            {saveTime && (
                                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--arvo-muted)]">
                                    <Check className="w-3.5 h-3.5 text-[var(--arvo-positive)]" />
                                    Salvo às {saveTime}
                                </span>
                            )}
                            <Button
                                type="button"
                                variant="conclude"
                                size="default"
                                onClick={handleSave}
                                disabled={isSaving || errors.length > 0}
                            >
                                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                                {isSaving ? "Salvando..." : "Salvar"}
                            </Button>
                        </div>
                    }
                />
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--arvo-ink-2)] bg-[var(--arvo-paper)] border border-[var(--arvo-line)] rounded-full px-3 py-1.5">
                        <span className="w-2 h-2 rounded-full bg-[var(--arvo-primary)]" />
                        Valores em reais de hoje
                    </span>
                    <div className="flex items-center gap-3">
                        {saveTime && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--arvo-muted)]">
                                <Check className="w-3.5 h-3.5 text-[var(--arvo-positive)]" />
                                Salvo às {saveTime}
                            </span>
                        )}
                        <Button
                            type="button"
                            variant="conclude"
                            size="compact"
                            onClick={handleSave}
                            disabled={isSaving || errors.length > 0}
                        >
                            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                            {isSaving ? "Salvando..." : "Salvar"}
                        </Button>
                    </div>
                </div>
            )}

            {saveError && (
                <div className="flex items-center gap-2 rounded-[12px] bg-[var(--arvo-negative-tint)] text-[var(--arvo-negative)] px-4 py-2.5 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{saveError}</span>
                </div>
            )}

            {/* Grid principal: Entradas (4 etapas) à esquerda + Resultados fixos à direita */}
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(340px,0.9fr)_minmax(0,1.1fr)] gap-5 items-start">
                {/* ─── ENTRADAS (4 ETAPAS) ─────────────────────────────────── */}
                <Card className="p-5 sm:p-6">
                    <form onSubmit={(e) => e.preventDefault()} noValidate className="divide-y divide-[var(--arvo-line-soft)]">
                        {/* ETAPA 1: Ponto de partida */}
                        <section className="pb-5">
                            <div className="flex items-center gap-2.5 mb-3.5">
                                <span className="w-6 h-6 rounded-full grid place-items-center text-xs font-semibold bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] shrink-0">
                                    1
                                </span>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                                    Seu ponto de partida
                                </h2>
                                <span className="ml-auto text-xs text-[var(--arvo-muted)]">vale para os dois</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="apos-ia" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Idade atual
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <input
                                            id="apos-ia"
                                            type="text"
                                            inputMode="numeric"
                                            value={input.idadeAtual || ""}
                                            onChange={(e) => updateField("idadeAtual", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">anos</span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="apos-ip" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Aposentar aos
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <input
                                            id="apos-ip"
                                            type="text"
                                            inputMode="numeric"
                                            value={input.idadeAposentadoria || ""}
                                            onChange={(e) => updateField("idadeAposentadoria", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">anos</span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5 sm:col-span-2">
                                    <label htmlFor="apos-pa" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Quanto você já tem investido
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">R$</span>
                                        <input
                                            id="apos-pa"
                                            type="text"
                                            inputMode="numeric"
                                            value={formatBrlInput(input.patrimonioInicial)}
                                            onChange={(e) => updateField("patrimonioInicial", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                    </div>
                                    <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                        Sem contar a reserva de emergência. Deixe 0 se está começando agora.
                                    </span>
                                </div>
                            </div>
                        </section>

                        {/* ETAPA 2: Aposentadoria base */}
                        <section className="py-5 border-l-[3px] border-l-[var(--arvo-attention)] -ml-5 sm:-ml-6 pl-[17px] sm:pl-[21px]">
                            <div className="flex items-center gap-2.5 mb-3.5">
                                <span className="w-6 h-6 rounded-full grid place-items-center text-xs font-semibold bg-[var(--arvo-attention-tint)] text-[#7A5A20] shrink-0">
                                    2
                                </span>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                                    Aposentadoria base
                                </h2>
                                <span className="ml-auto text-xs text-[var(--arvo-muted)]">o mínimo garantido</span>
                            </div>

                            <div className="grid grid-cols-1 gap-3.5">
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="apos-rb" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Renda mensal na aposentadoria
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">R$</span>
                                        <input
                                            id="apos-rb"
                                            type="text"
                                            inputMode="numeric"
                                            value={formatBrlInput(input.rendaBase)}
                                            onChange={(e) => updateField("rendaBase", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">/mês</span>
                                    </div>
                                    <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                        Poder de compra mensal a ser garantido para sempre ou até a idade escolhida.
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="apos-mb" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Por quanto tempo quer aportar para a base?
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <input
                                            id="apos-mb"
                                            type="text"
                                            inputMode="numeric"
                                            value={input.prazoBaseMeses}
                                            onChange={(e) => updateField("prazoBaseMeses", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">meses</span>
                                    </div>
                                    <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                        Aportes corrigidos pela inflação. Coloque 0 para ver o valor que você precisa ter hoje, à vista.
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <span className="text-sm font-medium text-[var(--arvo-ink-2)]">Como receber</span>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Como receber">
                                        <button
                                            type="button"
                                            aria-pressed={input.modo === "preservar"}
                                            onClick={() => updateField("modo", "preservar")}
                                            className={`rounded-[12px] p-3 text-left transition-colors cursor-pointer flex flex-col gap-0.5 min-h-[44px] ${
                                                input.modo === "preservar"
                                                    ? "border-[1.5px] border-[var(--arvo-primary)] bg-[var(--arvo-primary-tint)]"
                                                    : "border border-[var(--arvo-line)] bg-[var(--arvo-surface)] hover:bg-[var(--arvo-paper)]"
                                            }`}
                                        >
                                            <strong className="text-sm font-semibold text-[var(--arvo-ink)]">
                                                Preservar o principal
                                            </strong>
                                            <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                                Renda perpétua, mantém o poder de compra e deixa herança.
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            aria-pressed={input.modo === "consumir"}
                                            onClick={() => updateField("modo", "consumir")}
                                            className={`rounded-[12px] p-3 text-left transition-colors cursor-pointer flex flex-col gap-0.5 min-h-[44px] ${
                                                input.modo === "consumir"
                                                    ? "border-[1.5px] border-[var(--arvo-primary)] bg-[var(--arvo-primary-tint)]"
                                                    : "border border-[var(--arvo-line)] bg-[var(--arvo-surface)] hover:bg-[var(--arvo-paper)]"
                                            }`}
                                        >
                                            <strong className="text-sm font-semibold text-[var(--arvo-ink)]">
                                                Usar todo o patrimônio
                                            </strong>
                                            <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                                Recebe até uma idade limite e consome o saldo até zerar.
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                {input.modo === "consumir" ? (
                                    <div className="flex flex-col gap-1.5">
                                        <label htmlFor="apos-lim" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                            Receber até os
                                        </label>
                                        <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                            <input
                                                id="apos-lim"
                                                type="text"
                                                inputMode="numeric"
                                                value={input.idadeLimite || ""}
                                                onChange={(e) => updateField("idadeLimite", parseBrlInput(e.target.value))}
                                                className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                            />
                                            <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">anos</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-2">
                                        <span className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                            Taxa anual de retirada
                                        </span>
                                        <div
                                            className="grid grid-cols-1 sm:grid-cols-3 gap-1 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] p-1"
                                            role="group"
                                            aria-label="Taxa anual de retirada"
                                        >
                                            {(
                                                [
                                                    { id: "classica", label: "Clássica", sub: "4% a.a." },
                                                    { id: "carteira", label: "Da carteira", sub: `= ${pct(raPct, 1)}` },
                                                    { id: "outra", label: "Outra", sub: "personalizar" },
                                                ] as const
                                            ).map((opt) => {
                                                const active = input.retirada === opt.id
                                                return (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        aria-pressed={active}
                                                        onClick={() => updateField("retirada", opt.id)}
                                                        className={`min-h-[44px] rounded-[10px] px-2 py-1.5 text-center transition-all cursor-pointer leading-tight ${
                                                            active
                                                                ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] font-semibold shadow-[var(--arvo-shadow-control)]"
                                                                : "text-[var(--arvo-ink-2)] hover:text-[var(--arvo-ink)]"
                                                        }`}
                                                    >
                                                        <span className="block text-[13px]">{opt.label}</span>
                                                        <span className="block text-xs text-[var(--arvo-muted)] font-normal mt-0.5 num">
                                                            {opt.sub}
                                                        </span>
                                                    </button>
                                                )
                                            })}
                                        </div>

                                        {input.retirada === "outra" && (
                                            <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    aria-label="Taxa de retirada personalizada"
                                                    value={rawDecimals.retiradaOutra}
                                                    onChange={(e) => handleDecimalChange("retiradaOutra", e.target.value)}
                                                    className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                                />
                                                <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">% a.a.</span>
                                            </div>
                                        )}

                                        <p className="text-[13px] text-[var(--arvo-ink-2)] bg-[var(--arvo-paper)] rounded-[12px] px-3 py-2 leading-snug">
                                            {withdrawalMessage}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* ETAPA 3: Plano patrimonial */}
                        <section className="py-5 border-l-[3px] border-l-[var(--arvo-primary)] -ml-5 sm:-ml-6 pl-[17px] sm:pl-[21px]">
                            <div className="flex items-center gap-2.5 mb-3.5">
                                <span className="w-6 h-6 rounded-full grid place-items-center text-xs font-semibold bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] shrink-0">
                                    3
                                </span>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                                    Plano patrimonial
                                </h2>
                                <span className="ml-auto text-xs text-[var(--arvo-muted)]">a aposentadoria que você quer</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="apos-rd" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Renda desejada
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">R$</span>
                                        <input
                                            id="apos-rd"
                                            type="text"
                                            inputMode="numeric"
                                            value={formatBrlInput(input.rendaDesejada)}
                                            onChange={(e) => updateField("rendaDesejada", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">/mês</span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="apos-ap" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Aporte mensal
                                    </label>
                                    <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                        <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">R$</span>
                                        <input
                                            id="apos-ap"
                                            type="text"
                                            inputMode="numeric"
                                            value={formatBrlInput(input.aporteMensal)}
                                            onChange={(e) => updateField("aporteMensal", parseBrlInput(e.target.value))}
                                            className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                        />
                                    </div>
                                </div>

                                <p className="sm:col-span-2 text-xs text-[var(--arvo-muted)] leading-snug">
                                    O aporte que você consegue fazer hoje, corrigido pela inflação até a aposentadoria. A forma de receber e a taxa de retirada são as mesmas da base.
                                </p>
                            </div>
                        </section>

                        {/* ETAPA 4: Seu investimento */}
                        <section className="pt-5">
                            <div className="flex items-center gap-2.5 mb-3.5">
                                <span className="w-6 h-6 rounded-full grid place-items-center text-xs font-semibold bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] shrink-0">
                                    4
                                </span>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                                    Seu investimento
                                </h2>
                                <span className="ml-auto text-xs text-[var(--arvo-muted)]">mesma taxa para os dois</span>
                            </div>

                            <div className="flex flex-col gap-3">
                                <div className="flex flex-col gap-1.5">
                                    <span className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                        Carteira ARVO recomendada
                                    </span>
                                    <div
                                        className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] p-1"
                                        role="group"
                                        aria-label="Carteira ARVO recomendada"
                                    >
                                        {portfolios.map((c) => {
                                            const active = !input.usarTaxaPropria && input.carteira === c.name
                                            const cRealPct = calcRealReturn(c.historical36m, input.inflacao, input.desagio) * 100
                                            return (
                                                <button
                                                    key={c.name}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => {
                                                        updateField("carteira", c.name as RetirementPortfolioName)
                                                        if (input.usarTaxaPropria) updateField("usarTaxaPropria", false)
                                                    }}
                                                    className={`min-h-[44px] rounded-[10px] px-2 py-1.5 text-center transition-all cursor-pointer leading-tight ${
                                                        active
                                                            ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] font-semibold shadow-[var(--arvo-shadow-control)]"
                                                            : "text-[var(--arvo-ink-2)] hover:text-[var(--arvo-ink)]"
                                                    }`}
                                                >
                                                    <span className="block text-[13px]">{c.name}</span>
                                                    <span className="block text-xs text-[var(--arvo-muted)] font-normal mt-0.5 num">
                                                        IPCA + {pct(cRealPct, 1)}
                                                    </span>
                                                    <span className="block text-xs text-[var(--arvo-muted)] font-normal num">
                                                        hist. {pct(c.historical36m, 1)}
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                    <div>
                                        <button
                                            type="button"
                                            onClick={() => updateField("usarTaxaPropria", !input.usarTaxaPropria)}
                                            className="text-[13px] font-semibold text-[var(--arvo-primary)] underline underline-offset-4 py-1 cursor-pointer"
                                        >
                                            {input.usarTaxaPropria ? "Usar carteira ARVO" : "Usar taxa própria"}
                                        </button>
                                    </div>
                                </div>

                                {!input.usarTaxaPropria ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="apos-des" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                                Deságio de projeção
                                            </label>
                                            <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                                <span className="text-sm text-[var(--arvo-muted)]">−</span>
                                                <input
                                                    id="apos-des"
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={rawDecimals.desagio}
                                                    onChange={(e) => handleDecimalChange("desagio", e.target.value)}
                                                    className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                                />
                                                <span className="text-sm text-[var(--arvo-muted)]">pp</span>
                                            </div>
                                            <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                                Reduz o retorno histórico dos últimos 36 meses por prudência.
                                            </span>
                                        </div>

                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="apos-inf" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                                Inflação média
                                            </label>
                                            <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                                <input
                                                    id="apos-inf"
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={rawDecimals.inflacao}
                                                    onChange={(e) => handleDecimalChange("inflacao", e.target.value)}
                                                    className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                                />
                                                <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">% a.a.</span>
                                            </div>
                                            <span className="text-xs text-[var(--arvo-muted)] leading-snug">
                                                Usada no deságio e nos valores nominais.
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="apos-rr" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                                Retorno real próprio
                                            </label>
                                            <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                                <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">IPCA +</span>
                                                <input
                                                    id="apos-rr"
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={rawDecimals.taxaPropria}
                                                    onChange={(e) => handleDecimalChange("taxaPropria", e.target.value)}
                                                    className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                                />
                                                <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">% a.a.</span>
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="apos-inf2" className="text-sm font-medium text-[var(--arvo-ink-2)]">
                                                Inflação média
                                            </label>
                                            <div className="flex items-center h-[46px] rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] px-3 gap-1.5 focus-within:border-[var(--arvo-primary)] focus-within:ring-2 focus-within:ring-[var(--arvo-primary-tint)]">
                                                <input
                                                    id="apos-inf2"
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={rawDecimals.inflacao}
                                                    onChange={(e) => handleDecimalChange("inflacao", e.target.value)}
                                                    className="w-full bg-transparent outline-none text-base font-semibold num text-[var(--arvo-ink)] text-right"
                                                />
                                                <span className="text-sm text-[var(--arvo-muted)] whitespace-nowrap">% a.a.</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--arvo-primary-tint)] px-3.5 py-3 text-sm text-[var(--arvo-ink-2)]">
                                    <span>Ganho real líquido</span>
                                    <strong className="font-display text-lg font-semibold text-[var(--arvo-ink)] num whitespace-nowrap">
                                        IPCA + {pct(raPct, 1)}
                                    </strong>
                                </div>

                                {ra > 0.065 && errors.length === 0 && (
                                    <p className="text-[13px] text-[#7A5A20] bg-[var(--arvo-attention-tint)] rounded-[12px] px-3 py-2.5 leading-snug">
                                        Retorno real elevado (IPCA + {pct(raPct, 1)}). Projetar esse retorno líquido por{" "}
                                        {anos(yearsTotal)} é um cenário otimista. Recomendamos manter o deságio para ter margem de segurança.
                                    </p>
                                )}

                                {errors.length > 0 && (
                                    <p className="text-[13px] text-[var(--arvo-negative)] bg-[var(--arvo-negative-tint)] rounded-[12px] px-3 py-2.5 leading-snug">
                                        {errors[0]}
                                    </p>
                                )}
                            </div>
                        </section>
                    </form>
                </Card>

                {/* ─── SAÍDAS FIXAS À DIREITA ───────────────────────────────── */}
                <div className="grid gap-4 xl:sticky xl:top-5" aria-live="polite">
                    {isLoading ? (
                        <Card className="p-8 text-center text-sm text-[var(--arvo-muted)]">
                            Carregando sua simulação...
                        </Card>
                    ) : !sim ? (
                        <Card className="p-6 text-sm text-[var(--arvo-negative)]">
                            Ajuste os campos indicados à esquerda para calcular a projeção.
                        </Card>
                    ) : (
                        <>
                            {/* CARD 1: Aposentadoria base */}
                            <Card className="relative overflow-hidden p-5 sm:p-6">
                                <span
                                    aria-hidden="true"
                                    className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--arvo-attention)]"
                                />
                                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                                    <span className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#7A5A20]">
                                        Aposentadoria base
                                    </span>
                                    <span className="text-sm text-[var(--arvo-muted)]">
                                        Renda <strong className="font-semibold text-[var(--arvo-ink)] num">{brl(input.rendaBase)}/mês</strong>
                                    </span>
                                </div>

                                <p className="text-[15px] text-[var(--arvo-ink-2)] mt-3">
                                    {input.prazoBaseMeses === 0
                                        ? "Valor que você precisa ter investido hoje"
                                        : "Seu aporte mensal recomendado"}
                                </p>

                                <div className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.05] text-[var(--arvo-ink)] num mt-2 mb-1.5">
                                    {input.prazoBaseMeses === 0 ? (
                                        brl(sim.pvB, 2)
                                    ) : sim.apB === 0 ? (
                                        "Já coberto"
                                    ) : (
                                        <>
                                            {brl(sim.apB, 2)}
                                            <span className="font-sans text-base font-medium text-[var(--arvo-muted)] tracking-normal ml-1">
                                                /mês
                                            </span>
                                        </>
                                    )}
                                </div>

                                <p className="text-[15px] text-[var(--arvo-ink-2)] leading-snug">
                                    {input.prazoBaseMeses === 0 ? (
                                        sim.vista === 0 ? (
                                            <>
                                                Você já tem {brl(input.patrimonioInicial)}. Sua base está garantida hoje: deixe esse valor render até os{" "}
                                                {input.idadeAposentadoria} anos.
                                            </>
                                        ) : (
                                            <>
                                                Você tem {brl(input.patrimonioInicial)}. Faltam {brl(sim.vista)} à vista para garantir a base agora.
                                            </>
                                        )
                                    ) : sim.apB === 0 ? (
                                        "O que você já tem investido garante a base sem novos aportes."
                                    ) : (
                                        <>
                                            Aporte durante {sim.Me} meses ({formatTempoMeses(sim.Me)}) e depois deixe o patrimônio render sozinho até a aposentadoria.
                                            {input.prazoBaseMeses > sim.N
                                                ? " O prazo foi limitado à data da aposentadoria."
                                                : ""}
                                        </>
                                    )}
                                </p>

                                <div className="flex flex-wrap gap-1.5 mt-3">
                                    {input.prazoBaseMeses === 0 ? (
                                        sim.vista === 0 ? (
                                            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-[var(--arvo-positive-tint)] text-[var(--arvo-positive)]">
                                                Base garantida hoje
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-[var(--arvo-attention-tint)] text-[#7A5A20]">
                                                Faltam {brl(sim.vista)}
                                            </span>
                                        )
                                    ) : sim.apB === 0 ? (
                                        <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-[var(--arvo-positive-tint)] text-[var(--arvo-positive)]">
                                            Base garantida hoje
                                        </span>
                                    ) : (
                                        <>
                                            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs bg-[var(--arvo-paper)] border border-[var(--arvo-line)] text-[var(--arvo-ink-2)] num">
                                                Total a aportar:{" "}
                                                <strong className="font-semibold text-[var(--arvo-ink)]">
                                                    {brl(sim.totalAporteBase, 2)}
                                                </strong>
                                            </span>
                                            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs bg-[var(--arvo-paper)] border border-[var(--arvo-line)] text-[var(--arvo-ink-2)] num">
                                                Ou{" "}
                                                <strong className="font-semibold text-[var(--arvo-ink)]">
                                                    {brl(sim.vista, 2)}
                                                </strong>{" "}
                                                à vista
                                            </span>
                                        </>
                                    )}
                                    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs bg-[var(--arvo-paper)] border border-[var(--arvo-line)] text-[var(--arvo-ink-2)] num">
                                        Retorno real:{" "}
                                        <strong className="font-semibold text-[var(--arvo-ink)]">
                                            IPCA + {pct(raPct, 1)}
                                        </strong>
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4">
                                    <div className="rounded-[12px] bg-[var(--arvo-paper)] p-3 text-xs text-[var(--arvo-muted)] leading-snug">
                                        Patrimônio na aposentadoria
                                        <strong className="block text-[17px] font-semibold text-[var(--arvo-ink)] num my-1 whitespace-nowrap">
                                            {formatMil(sim.CB)}
                                        </strong>
                                        <span className="num">
                                            {formatMil(sim.CB * sim.nominalFactor)} nominais aos {input.idadeAposentadoria}
                                        </span>
                                    </div>
                                    <div className="rounded-[12px] bg-[var(--arvo-paper)] p-3 text-xs text-[var(--arvo-muted)] leading-snug">
                                        Retorno real projetado
                                        <strong className="block text-[17px] font-semibold text-[var(--arvo-ink)] num my-1 whitespace-nowrap">
                                            IPCA + {pct(raPct, 1)}
                                        </strong>
                                        <span className="num">= {pct(sim.nominalAnnual * 100, 1)} nominal ao ano</span>
                                    </div>
                                    <div className="rounded-[12px] bg-[var(--arvo-paper)] p-3 text-xs text-[var(--arvo-muted)] leading-snug">
                                        {input.modo === "preservar"
                                            ? "Renda perpétua"
                                            : `Renda até os ${input.idadeLimite}`}
                                        <strong className="block text-[17px] font-semibold text-[var(--arvo-ink)] num my-1 whitespace-nowrap">
                                            {brl(input.rendaBase)}/mês
                                        </strong>
                                        <span className="num">
                                            {input.modo === "preservar"
                                                ? `Retirada de ${pct(swrPct, 1)} a.a.`
                                                : `Patrimônio zera aos ${input.idadeLimite}`}
                                        </span>
                                    </div>
                                </div>

                                {/* Frase de ligação */}
                                <div className="mt-3.5 pt-3.5 border-t border-[var(--arvo-line-soft)] text-sm text-[var(--arvo-ink-2)] flex items-start gap-2.5 leading-snug">
                                    <Link2 className="w-[18px] h-[18px] text-[var(--arvo-attention)] shrink-0 mt-0.5" />
                                    <span>
                                        {sim.mB === 0 ? (
                                            <>
                                                Com o que você já tem,{" "}
                                                <strong className="text-[var(--arvo-ink)]">a base está garantida hoje</strong>. Todo aporte a partir de agora vai para o plano.
                                            </>
                                        ) : sim.mB > 0 ? (
                                            <>
                                                Com seu aporte atual de{" "}
                                                <strong className="text-[var(--arvo-ink)] num">{brl(input.aporteMensal)}/mês</strong>, a base fica garantida em{" "}
                                                <strong className="text-[var(--arvo-ink)]">{formatMonthOffset(sim.mB)}</strong>, aos{" "}
                                                {Math.floor(input.idadeAtual + sim.mB / 12)} anos. Daí em diante, todo aporte vai para o plano.
                                            </>
                                        ) : (
                                            <>
                                                Com seu aporte atual de{" "}
                                                <strong className="text-[var(--arvo-ink)] num">{brl(input.aporteMensal)}/mês</strong>, a base{" "}
                                                <strong className="text-[var(--arvo-ink)]">não fica garantida</strong> até os{" "}
                                                {input.idadeAposentadoria} anos.
                                            </>
                                        )}
                                    </span>
                                </div>
                            </Card>

                            {/* CARD 2: Plano patrimonial */}
                            <Card className="relative overflow-hidden p-5 sm:p-6">
                                <span
                                    aria-hidden="true"
                                    className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--arvo-primary)]"
                                />
                                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                                    <span className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--arvo-primary)]">
                                        Plano patrimonial
                                    </span>
                                    <span className="text-sm text-[var(--arvo-muted)]">
                                        Renda desejada{" "}
                                        <strong className="font-semibold text-[var(--arvo-ink)] num">
                                            {brl(input.rendaDesejada)}/mês
                                        </strong>
                                    </span>
                                </div>

                                <p className="text-[15px] text-[var(--arvo-ink-2)] mt-3">
                                    Renda projetada aos {input.idadeAposentadoria} anos
                                </p>

                                <div className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.05] text-[var(--arvo-ink)] num mt-2 mb-1.5">
                                    {brl(sim.rendaN)}
                                    <span className="font-sans text-base font-medium text-[var(--arvo-muted)] tracking-normal ml-1">
                                        /mês
                                    </span>
                                </div>

                                {(() => {
                                    const pc = Math.min(1, sim.rendaN / input.rendaDesejada)
                                    const fb = Math.min(1, input.rendaBase / input.rendaDesejada)
                                    const faltaMes = Math.max(0, input.rendaDesejada - sim.rendaN)
                                    return (
                                        <>
                                            <p className="text-[15px] text-[var(--arvo-ink-2)] leading-snug">
                                                {sim.mD >= 0 ? (
                                                    <>
                                                        O plano completo fica garantido em {formatMonthOffset(sim.mD)}, aos{" "}
                                                        {Math.floor(input.idadeAtual + sim.mD / 12)} anos.
                                                    </>
                                                ) : (
                                                    <>
                                                        {pct(pc * 100, 0)} da renda desejada.
                                                        {sim.mD2 > 0
                                                            ? ` Mantendo o aporte, o plano fecha aos ${Math.floor(input.idadeAtual + sim.mD2 / 12)} anos.`
                                                            : ""}
                                                    </>
                                                )}
                                            </p>

                                            <div className="flex flex-wrap gap-1.5 mt-3">
                                                {sim.mD >= 0 ? (
                                                    <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-[var(--arvo-positive-tint)] text-[var(--arvo-positive)]">
                                                        Plano atingido
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold bg-[var(--arvo-attention-tint)] text-[#7A5A20] num">
                                                        Faltam {brl(faltaMes)}/mês
                                                    </span>
                                                )}
                                                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs bg-[var(--arvo-paper)] border border-[var(--arvo-line)] text-[var(--arvo-ink-2)] num">
                                                    Aporte:{" "}
                                                    <strong className="font-semibold text-[var(--arvo-ink)]">
                                                        {brl(input.aporteMensal)}/mês
                                                    </strong>
                                                </span>
                                            </div>

                                            <div className="mt-4">
                                                <div className="h-2 rounded-full bg-[var(--arvo-line-soft)] overflow-hidden flex">
                                                    <div
                                                        style={{ width: `${(Math.min(pc, fb) * 100).toFixed(1)}%` }}
                                                        className="h-full bg-[var(--arvo-attention)]"
                                                    />
                                                    <div
                                                        style={{ width: `${(Math.max(0, pc - fb) * 100).toFixed(1)}%` }}
                                                        className="h-full bg-[var(--arvo-primary)]"
                                                    />
                                                </div>
                                                <div className="flex justify-between text-xs text-[var(--arvo-muted)] mt-1.5 num">
                                                    <span>Base {brl(input.rendaBase)}</span>
                                                    <span>Plano {brl(input.rendaDesejada)}</span>
                                                </div>
                                            </div>
                                        </>
                                    )
                                })()}

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4">
                                    <div className="rounded-[12px] bg-[var(--arvo-paper)] p-3 text-xs text-[var(--arvo-muted)] leading-snug">
                                        Capital do plano
                                        <strong className="block text-[17px] font-semibold text-[var(--arvo-ink)] num my-1 whitespace-nowrap">
                                            {formatMil(sim.CD)}
                                        </strong>
                                        <span className="num">{formatMil(sim.CD * sim.nominalFactor)} nominais</span>
                                    </div>
                                    <div className="rounded-[12px] bg-[var(--arvo-paper)] p-3 text-xs text-[var(--arvo-muted)] leading-snug">
                                        Patrimônio projetado
                                        <strong className="block text-[17px] font-semibold text-[var(--arvo-ink)] num my-1 whitespace-nowrap">
                                            {formatMil(sim.PN)}
                                        </strong>
                                        <span className="num">{formatMil(sim.PN * sim.nominalFactor)} nominais</span>
                                    </div>
                                    <div className="rounded-[12px] bg-[var(--arvo-paper)] p-3 text-xs text-[var(--arvo-muted)] leading-snug">
                                        Aporte para o plano completo
                                        <strong className="block text-[17px] font-semibold text-[var(--arvo-ink)] num my-1 whitespace-nowrap">
                                            {sim.apD === 0 ? "Já coberto" : `${brl(sim.apD)}/mês`}
                                        </strong>
                                        <span>até a aposentadoria</span>
                                    </div>
                                </div>
                            </Card>
                        </>
                    )}
                </div>
            </div>

            {/* ─── GRÁFICO ÚNICO DAS DUAS FASES + LINHA DO TEMPO ─────────── */}
            {sim && chartData && (
                <Card className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h2 className="font-display text-xl font-semibold text-[var(--arvo-ink)]">
                                O mesmo patrimônio, em duas fases
                            </h2>
                            <p className="text-sm text-[var(--arvo-muted)] mt-1 max-w-[64ch]">
                                {sim.mB > 0
                                    ? `Até ${formatMonthOffset(sim.mB)}, seu patrimônio trava a base de ${brl(input.rendaBase)}/mês. Depois, o mesmo dinheiro segue construindo o plano de ${brl(input.rendaDesejada)}/mês.`
                                    : sim.mB === 0
                                        ? `A base de ${brl(input.rendaBase)}/mês já está garantida hoje. Todo aporte daqui em diante constrói o plano.`
                                        : `Com o aporte atual, a base de ${brl(input.rendaBase)}/mês ainda não fica garantida até a aposentadoria.`}
                            </p>
                        </div>

                        <div
                            className="inline-flex items-center gap-1 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] p-1"
                            role="group"
                            aria-label="Valores do gráfico"
                        >
                            {(
                                [
                                    { id: "real", label: "Real" },
                                    { id: "nominal", label: "Nominal" },
                                ] as const
                            ).map((m) => (
                                <button
                                    key={m.id}
                                    type="button"
                                    aria-pressed={chartMode === m.id}
                                    onClick={() => setChartMode(m.id)}
                                    className={`h-9 px-3.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
                                        chartMode === m.id
                                            ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] shadow-[var(--arvo-shadow-control)]"
                                            : "text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)]"
                                    }`}
                                >
                                    {m.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-[var(--arvo-ink-2)] mt-3.5">
                        <span className="inline-flex items-center gap-2">
                            <span className="w-[18px] border-t-[2.5px] border-[var(--arvo-primary)]" />
                            Patrimônio projetado com seu aporte
                        </span>
                        <span className="inline-flex items-center gap-2">
                            <span className="w-[18px] border-t-[2.5px] border-[var(--arvo-attention)]" />
                            Mínimo para a base (também o caminho se parar de aportar)
                        </span>
                        <span className="inline-flex items-center gap-2">
                            <span className="w-[18px] border-t-[2px] border-dashed border-[var(--arvo-ink)]" />
                            Mínimo para o plano
                        </span>
                    </div>

                    <div
                        ref={chartWrapRef}
                        onPointerMove={handleChartPointerMove}
                        onPointerLeave={() => setHoverMonth(null)}
                        className="relative w-full h-[320px] sm:h-[420px] mt-2 select-none"
                    >
                        <svg
                            viewBox={`0 0 ${chartData.W} ${chartData.H}`}
                            className="w-full h-full overflow-visible"
                            role="img"
                            aria-label="Gráfico do patrimônio projetado com as fases de construção da base e do plano"
                        >
                            {/* Sombreamento das fases */}
                            {sim.mB !== 0 && (
                                <rect
                                    x={chartData.L}
                                    y={chartData.T}
                                    width={Math.max(0, chartData.xb - chartData.L)}
                                    height={chartData.H - chartData.T - chartData.B}
                                    fill="#F6EEDF"
                                    opacity={0.6}
                                />
                            )}
                            {sim.mB >= 0 && (
                                <rect
                                    x={chartData.xb}
                                    y={chartData.T}
                                    width={Math.max(0, chartData.x(chartData.N) - chartData.xb)}
                                    height={chartData.H - chartData.T - chartData.B}
                                    fill="#E3EEEF"
                                    opacity={0.55}
                                />
                            )}

                            {/* Rótulos das fases */}
                            {sim.mB !== 0 && chartData.xb - chartData.L > 80 && (
                                <text
                                    x={chartData.L + 10}
                                    y={chartData.T + 18}
                                    fill="#7A5A20"
                                    fontSize={12}
                                    fontWeight={600}
                                    letterSpacing="0.04em"
                                >
                                    {chartData.sm || chartData.xb - chartData.L < 230
                                        ? "FASE 1 · BASE"
                                        : "FASE 1 · CONSTRUINDO A BASE"}
                                </text>
                            )}
                            {sim.mB >= 0 && chartData.x(chartData.N) - chartData.xb > 80 && (
                                <text
                                    x={chartData.xb + 10}
                                    y={chartData.T + 18}
                                    fill="#2B6E76"
                                    fontSize={12}
                                    fontWeight={600}
                                    letterSpacing="0.04em"
                                >
                                    {chartData.sm || chartData.x(chartData.N) - chartData.xb < 230
                                        ? "FASE 2 · PLANO"
                                        : "FASE 2 · CONSTRUINDO O PLANO"}
                                </text>
                            )}

                            {/* Grade horizontal e eixo Y */}
                            {chartData.yTicks.map((v, i) => (
                                <g key={i}>
                                    <line
                                        x1={chartData.L}
                                        x2={chartData.W - chartData.R}
                                        y1={chartData.y(v)}
                                        y2={chartData.y(v)}
                                        stroke="#E6EAEC"
                                    />
                                    <text
                                        x={chartData.L - 8}
                                        y={chartData.y(v) + 4}
                                        textAnchor="end"
                                        fill="#5B6B75"
                                        fontSize={12}
                                    >
                                        {v === 0 ? "0" : formatMil(v).replace("R$ ", "")}
                                    </text>
                                </g>
                            ))}

                            {/* Eixo X (idades) */}
                            {chartData.xTicks.map((t) => (
                                <text
                                    key={t.age}
                                    x={t.pos}
                                    y={chartData.H - 8}
                                    textAnchor={t.anchor}
                                    fill="#5B6B75"
                                    fontSize={12}
                                >
                                    {t.label}
                                </text>
                            ))}

                            {/* 3 curvas */}
                            <path
                                d={chartData.pathD}
                                fill="none"
                                stroke="#123044"
                                strokeWidth={1.6}
                                strokeDasharray="6 5"
                            />
                            <path d={chartData.pathB} fill="none" stroke="#A0772F" strokeWidth={2} />
                            <path d={chartData.areaP} fill="#2B6E76" opacity={0.1} />
                            <path d={chartData.pathP} fill="none" stroke="#2B6E76" strokeWidth={2.8} />

                            {/* Marcador Base garantida */}
                            {sim.mB > 0 && (() => {
                                const bt = `${chartData.sm ? "Base · " : "Base garantida · "}${formatMonthOffset(sim.mB)}`
                                const bw = bt.length * 7.2
                                const lx = chartData.xb - 10 - bw > chartData.L ? chartData.xb - 10 : chartData.xb + 10
                                return (
                                    <g>
                                        <line
                                            x1={chartData.xb}
                                            x2={chartData.xb}
                                            y1={chartData.T}
                                            y2={chartData.H - chartData.B}
                                            stroke="#A0772F"
                                            strokeDasharray="3 3"
                                        />
                                        <circle
                                            cx={chartData.xb}
                                            cy={chartData.y(chartData.fP(sim.mB))}
                                            r={6}
                                            fill="#FFFFFF"
                                            stroke="#A0772F"
                                            strokeWidth={2.5}
                                        />
                                        <text
                                            x={lx}
                                            y={chartData.T + 40}
                                            textAnchor={lx < chartData.xb ? "end" : "start"}
                                            fill="#7A5A20"
                                            fontSize={12}
                                            fontWeight={600}
                                            style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 4 }}
                                        >
                                            {bt}
                                        </text>
                                    </g>
                                )
                            })()}

                            {/* Marcador Plano garantido */}
                            {sim.mD > 0 && (
                                <circle
                                    cx={chartData.x(sim.mD)}
                                    cy={chartData.y(chartData.fP(sim.mD))}
                                    r={5}
                                    fill="#FFFFFF"
                                    stroke="#123044"
                                    strokeWidth={2.5}
                                />
                            )}

                            {/* Linha final na aposentadoria */}
                            <line
                                x1={chartData.x(chartData.N)}
                                x2={chartData.x(chartData.N)}
                                y1={chartData.T}
                                y2={chartData.H - chartData.B}
                                stroke="#123044"
                                strokeOpacity={0.25}
                            />

                            {/* Rótulos finais */}
                            {chartData.endLabels.map((l) => (
                                <g key={l.t}>
                                    <circle
                                        cx={chartData.x(chartData.N)}
                                        cy={chartData.y(l.v)}
                                        r={3.5}
                                        fill={l.c}
                                    />
                                    <text
                                        x={chartData.x(chartData.N) + 10}
                                        y={l.yy + 4}
                                        fill={l.c}
                                        fontSize={12}
                                        fontWeight={600}
                                    >
                                        {l.t}
                                    </text>
                                </g>
                            ))}

                            {/* Linha guia do hover */}
                            {hoverMonth !== null && (
                                <line
                                    x1={chartData.x(hoverMonth)}
                                    x2={chartData.x(hoverMonth)}
                                    y1={chartData.T}
                                    y2={chartData.H - chartData.B}
                                    stroke="#123044"
                                    strokeOpacity={0.35}
                                />
                            )}
                        </svg>

                        {/* Tooltip ao passar o mouse */}
                        {hoverMonth !== null && (
                            <div
                                className="pointer-events-none absolute top-10 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] shadow-[var(--arvo-shadow)] p-3 text-[13px] min-w-[230px] z-10"
                                style={{
                                    left: Math.max(8, Math.min(hoverX + 14, chartData.W - 246)),
                                }}
                            >
                                <div className="font-semibold text-[var(--arvo-ink)] mb-1.5">
                                    {formatMonthOffset(hoverMonth)} · {input.idadeAtual + Math.floor(hoverMonth / 12)} anos
                                    {chartMode === "nominal" ? " · nominal" : ""}
                                </div>
                                <div className="flex justify-between gap-4 text-[var(--arvo-ink-2)]">
                                    <span>Patrimônio projetado</span>
                                    <span className="font-semibold text-[var(--arvo-ink)] num">
                                        {formatMil(chartData.fP(hoverMonth))}
                                    </span>
                                </div>
                                <div className="flex justify-between gap-4 text-[var(--arvo-ink-2)] mt-0.5">
                                    <span>Mínimo para a base</span>
                                    <span className="font-semibold text-[var(--arvo-ink)] num">
                                        {formatMil(chartData.fB(hoverMonth))}
                                    </span>
                                </div>
                                <div className="flex justify-between gap-4 text-[var(--arvo-ink-2)] mt-0.5">
                                    <span>Mínimo para o plano</span>
                                    <span className="font-semibold text-[var(--arvo-ink)] num">
                                        {formatMil(chartData.fD(hoverMonth))}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Linha do tempo das duas fases */}
                    {(() => {
                        const f1 = sim.mB < 0 ? sim.N : sim.mB
                        const f2 = sim.N - f1
                        return (
                            <div className="flex flex-col sm:flex-row mt-4 rounded-[12px] overflow-hidden border border-[var(--arvo-line)]">
                                {f1 > 0 && (
                                    <div
                                        style={{ flex: Math.max(f1, sim.N * 0.2) }}
                                        className="bg-[var(--arvo-attention-tint)] px-3.5 py-3 text-[13px] text-[var(--arvo-ink-2)] leading-snug"
                                    >
                                        <strong className="block text-sm font-semibold text-[var(--arvo-ink)] mb-0.5">
                                            Fase 1 · Construindo a base
                                        </strong>
                                        {sim.mB < 0
                                            ? `Até os ${input.idadeAposentadoria} anos, sem garantir a base`
                                            : `Hoje até ${formatMonthOffset(sim.mB)} · ${formatTempoMeses(f1)}`}
                                        . Todo aporte trava a renda mínima.
                                    </div>
                                )}
                                {sim.mB >= 0 && f2 > 0 && (
                                    <div
                                        style={{ flex: Math.max(f2, sim.N * 0.2) }}
                                        className="bg-[var(--arvo-primary-tint)] px-3.5 py-3 text-[13px] text-[var(--arvo-ink-2)] leading-snug"
                                    >
                                        <strong className="block text-sm font-semibold text-[var(--arvo-ink)] mb-0.5">
                                            Fase 2 · Construindo o plano
                                        </strong>
                                        {sim.mB === 0 ? "Hoje" : formatMonthOffset(sim.mB)} até a aposentadoria ·{" "}
                                        {formatTempoMeses(f2)}. Base garantida; todo aporte vai para o plano.
                                    </div>
                                )}
                            </div>
                        )
                    })()}
                </Card>
            )}

            {/* ─── CAMADAS + TABELA DE SENSIBILIDADE POR CARTEIRA ───────── */}
            {sim && layers && (
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] gap-5">
                    <Card className="p-5 sm:p-6">
                        <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                            Seu patrimônio na aposentadoria, em camadas
                        </h2>
                        <p className="text-sm text-[var(--arvo-muted)] mt-1 mb-4">
                            Aos {input.idadeAposentadoria} anos, o patrimônio projetado de{" "}
                            <strong className="text-[var(--arvo-ink)] num">{formatMil(sim.PN)}</strong> se divide assim:
                        </p>

                        <div className="flex h-11 rounded-[12px] overflow-hidden border border-[var(--arvo-line)]">
                            <div
                                style={{ width: layers.pctOf(layers.baseAmt) }}
                                className="flex items-center justify-center text-xs font-semibold text-white bg-[var(--arvo-attention)] whitespace-nowrap overflow-hidden"
                            >
                                {layers.baseAmt / layers.tot > 0.12 ? "Base" : ""}
                            </div>
                            <div
                                style={{ width: layers.pctOf(layers.planAmt) }}
                                className="flex items-center justify-center text-xs font-semibold text-white bg-[var(--arvo-primary)] whitespace-nowrap overflow-hidden"
                            >
                                {layers.planAmt / layers.tot > 0.12 ? "Plano" : ""}
                            </div>
                            {layers.surplusAmt > 0 && (
                                <div
                                    style={{ width: layers.pctOf(layers.surplusAmt) }}
                                    className="flex items-center justify-center text-xs font-semibold text-white bg-[var(--arvo-positive)] whitespace-nowrap overflow-hidden"
                                >
                                    {layers.surplusAmt / layers.tot > 0.1 ? "Folga" : ""}
                                </div>
                            )}
                            {layers.gapAmt > 0 && (
                                <div
                                    style={{
                                        width: layers.pctOf(layers.gapAmt),
                                        background:
                                            "repeating-linear-gradient(135deg,#FFFFFF 0 6px,#F1F3F4 6px 12px)",
                                    }}
                                    className="flex items-center justify-center text-xs font-semibold text-[var(--arvo-muted)] whitespace-nowrap overflow-hidden"
                                >
                                    {layers.gapAmt / layers.tot > 0.12 ? "Falta" : ""}
                                </div>
                            )}
                        </div>

                        <div className="mt-4 divide-y divide-[var(--arvo-line-soft)]">
                            <div className="grid grid-cols-[14px_minmax(0,1fr)_auto] gap-2.5 items-center py-2.5 text-sm text-[var(--arvo-ink-2)]">
                                <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--arvo-attention)]" />
                                <span>
                                    Camada da base: paga {brl(Math.min(input.rendaBase, sim.rendaN))}/mês
                                </span>
                                <strong className="font-semibold text-[var(--arvo-ink)] num whitespace-nowrap">
                                    {formatMil(layers.baseAmt)}
                                </strong>
                            </div>
                            <div className="grid grid-cols-[14px_minmax(0,1fr)_auto] gap-2.5 items-center py-2.5 text-sm text-[var(--arvo-ink-2)]">
                                <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--arvo-primary)]" />
                                <span>Camada do plano: acima da base</span>
                                <strong className="font-semibold text-[var(--arvo-ink)] num whitespace-nowrap">
                                    {formatMil(layers.planAmt)}
                                </strong>
                            </div>
                            <div className="grid grid-cols-[14px_minmax(0,1fr)_auto] gap-2.5 items-center py-2.5 text-sm text-[var(--arvo-ink-2)]">
                                <span
                                    className="w-2.5 h-2.5 rounded-[3px]"
                                    style={{
                                        backgroundColor: layers.surplusAmt > 0 ? "var(--arvo-positive)" : "#C9D0D3",
                                    }}
                                />
                                <span>
                                    {layers.surplusAmt > 0
                                        ? "Folga acima do plano"
                                        : "Falta para o plano completo"}
                                </span>
                                <strong className="font-semibold text-[var(--arvo-ink)] num whitespace-nowrap">
                                    {formatMil(layers.surplusAmt > 0 ? layers.surplusAmt : layers.gapAmt)}
                                </strong>
                            </div>
                        </div>
                    </Card>

                    <Card className="p-5 sm:p-6">
                        <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                            Sensibilidade por carteira ARVO
                        </h2>
                        <p className="text-sm text-[var(--arvo-muted)] mt-1 mb-4">
                            Mesmos dados, com o deságio e a inflação escolhidos. A carteira muda o quanto aportar e quando a base fica garantida.
                        </p>

                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-sm">
                                <thead>
                                    <tr className="border-b border-[var(--arvo-line)] text-xs font-semibold uppercase tracking-[0.06em] text-[var(--arvo-muted)]">
                                        <th className="text-left pb-2.5 pr-3">Carteira</th>
                                        <th className="text-right pb-2.5 px-3 whitespace-nowrap">Real</th>
                                        <th className="text-right pb-2.5 px-3 whitespace-nowrap">
                                            {input.prazoBaseMeses === 0 ? "Valor hoje" : "Aporte base"}
                                        </th>
                                        <th className="text-right pb-2.5 px-3 whitespace-nowrap">Base garantida</th>
                                        <th className="text-right pb-2.5 pl-3 whitespace-nowrap">Renda plano</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                    {sensitivityRows.map((row) => {
                                        const selected = !input.usarTaxaPropria && input.carteira === row.portfolio.name
                                        return (
                                            <tr
                                                key={row.portfolio.name}
                                                onClick={() => {
                                                    updateField("carteira", row.portfolio.name)
                                                    if (input.usarTaxaPropria) updateField("usarTaxaPropria", false)
                                                }}
                                                className={`cursor-pointer transition-colors ${
                                                    selected
                                                        ? "bg-[var(--arvo-primary-tint)]"
                                                        : "hover:bg-[var(--arvo-paper)]/70"
                                                }`}
                                            >
                                                <td
                                                    className={`py-3 pr-3 font-medium text-[var(--arvo-ink)] whitespace-nowrap ${
                                                        selected ? "pl-3 border-l-[3px] border-l-[var(--arvo-primary)]" : ""
                                                    }`}
                                                >
                                                    <span
                                                        className="inline-block w-2 h-2 rounded-full mr-2"
                                                        style={{ backgroundColor: row.portfolio.color }}
                                                    />
                                                    {row.portfolio.name}
                                                    {selected && (
                                                        <span className="ml-2 inline-flex items-center rounded-full bg-[var(--arvo-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--arvo-primary)]">
                                                            selecionada
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 px-3 text-right text-[var(--arvo-ink-2)] num whitespace-nowrap">
                                                    {pct(row.ra * 100, 1)}
                                                </td>
                                                <td className="py-3 px-3 text-right text-[var(--arvo-ink-2)] num whitespace-nowrap">
                                                    {!row.valid
                                                        ? "—"
                                                        : input.prazoBaseMeses === 0
                                                            ? formatMil(row.sim.pvB)
                                                            : row.sim.apB === 0
                                                                ? "Já coberto"
                                                                : brl(row.sim.apB)}
                                                </td>
                                                <td className="py-3 px-3 text-right text-[var(--arvo-ink-2)] num whitespace-nowrap">
                                                    {!row.valid
                                                        ? "—"
                                                        : row.sim.mB === 0
                                                            ? "Hoje"
                                                            : row.sim.mB > 0
                                                                ? formatMonthOffset(row.sim.mB)
                                                                : "Não garante"}
                                                </td>
                                                <td className="py-3 pl-3 text-right font-semibold text-[var(--arvo-ink)] num whitespace-nowrap">
                                                    {!row.valid ? "—" : brl(row.sim.rendaN)}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}

            {/* ─── PREMISSAS E LIMITES ──────────────────────────────────── */}
            <Card className="p-5 sm:p-6">
                <button
                    type="button"
                    onClick={() => setDetailsOpen((o) => !o)}
                    aria-expanded={detailsOpen}
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                    <span className="font-display text-base font-semibold text-[var(--arvo-ink)]">
                        Premissas e limites desta simulação
                    </span>
                    {detailsOpen ? (
                        <Minus className="w-5 h-5 text-[var(--arvo-primary)] shrink-0" />
                    ) : (
                        <Plus className="w-5 h-5 text-[var(--arvo-primary)] shrink-0" />
                    )}
                </button>
                {detailsOpen && (
                    <ul className="mt-3.5 pl-5 list-disc space-y-2 text-sm text-[var(--arvo-ink-2)] max-w-[96ch] leading-relaxed">
                        <li>
                            <strong className="text-[var(--arvo-ink)]">Cálculos em termos reais:</strong> tudo em poder de compra de hoje. Os aportes devem ser reajustados todo ano pela inflação acumulada.
                        </li>
                        <li>
                            <strong className="text-[var(--arvo-ink)]">Retorno das carteiras:</strong> (1 + retorno histórico de 36 meses) ÷ (1 + inflação média) − 1 − deságio. Capitalização mensal pela taxa equivalente.
                        </li>
                        <li>
                            <strong className="text-[var(--arvo-ink)]">Deságio de projeção:</strong> o histórico reflete um período de Selic elevada. Por prudência, não extrapolamos taxas pontuais por 30 a 60 anos.
                        </li>
                        <li>
                            <strong className="text-[var(--arvo-ink)]">Base garantida:</strong> é o primeiro mês em que, se você parar de aportar, o patrimônio cresce sozinho até o capital da base na aposentadoria. Depois dessa data, todo aporte constrói o plano.
                        </li>
                        <li>
                            <strong className="text-[var(--arvo-ink)]">Capital necessário:</strong> preservar o principal = renda × 12 ÷ taxa de retirada. Usar todo o patrimônio = valor que paga a renda todo mês até a idade limite e zera.
                        </li>
                        <li>
                            <strong className="text-[var(--arvo-ink)]">Horizonte e comportamento:</strong> no Brasil não há figura jurídica de trust perpétuo vinculante; manter o capital intocado é uma disciplina familiar e comportamental.
                        </li>
                        <li>
                            Rentabilidade obtida no passado não representa garantia de resultados futuros. As simulações servem de balizador estratégico.
                        </li>
                    </ul>
                )}
            </Card>

            <p className="text-xs text-[var(--arvo-muted)] leading-relaxed">
                Ferramenta educacional da ARVO, orientação financeira fee-only e independente. Não constitui oferta de valores mobiliários nem recomendação individualizada de investimento.
            </p>
        </div>
    )
}
