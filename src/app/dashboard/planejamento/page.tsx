"use client"

import { useState, useEffect, useMemo } from "react"
import {
    TrendingUp, Target, Wallet, CalendarDays,
    Info, PiggyBank, LineChart as ChartIcon, Save, CheckCircle2
} from "lucide-react"
import {
    ResponsiveContainer, AreaChart, Area,
    XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts"
import { Slider } from "@/components/ui/slider"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageHeader, Segmented, ARVO_CHART_THEME } from "@/components/ui/arvo-primitives"
import { useSession } from "next-auth/react"
import {
    projectFinancialPlan,
    getAlignmentLabel,
    calculateRealReturn,
} from "@/lib/financial-planning"
import { brl, pct, num, anos } from "@/lib/format"

const formatNumber = (val: number) => {
    if (val === undefined || val === null) return ""
    return val.toLocaleString("pt-BR")
}

const parseNumber = (val: string) => {
    const clean = val.replace(/\D/g, "")
    return clean === "" ? 0 : parseInt(clean, 10)
}

interface TooltipPayloadItem {
    name: string
    value: number
    color: string
    payload: { year: number }
}

function ArvoTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayloadItem[] }) {
    if (active && payload && payload.length) {
        return (
            <div className="bg-[var(--arvo-surface)] text-[var(--arvo-ink)] p-4 rounded-[12px] shadow-[var(--arvo-shadow)] border border-[var(--arvo-line)] space-y-1.5">
                <p className="text-xs uppercase font-semibold text-[var(--arvo-muted)] tracking-[0.08em] num">
                    Ano {payload[0].payload.year}
                </p>
                {payload.map((p) => (
                    <p key={p.name} className="text-sm font-medium num flex items-center justify-between gap-4">
                        <span className="text-[var(--arvo-ink-2)]">{p.name}</span>
                        <span className="font-semibold" style={{ color: p.color }}>
                            {brl(p.value)}
                        </span>
                    </p>
                ))}
            </div>
        )
    }
    return null
}

function ArvoSliderControl({
    label, value, min, max, step = 1, onChange,
    unit = "", isCurrency = false, icon, subtext, decimal = false
}: {
    label: string
    value: number
    min: number
    max: number
    step?: number
    onChange: (value: number) => void
    unit?: string
    isCurrency?: boolean
    icon: React.ReactNode
    subtext?: React.ReactNode
    decimal?: boolean
}) {
    const formatFieldVal = (v: number) =>
        isCurrency ? formatNumber(v) : decimal ? num(v, 1) : String(v)

    const [inputValue, setInputValue] = useState(formatFieldVal(value))

    useEffect(() => {
        setInputValue(formatFieldVal(value))
    }, [value, isCurrency, decimal])

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value
        setInputValue(raw)
        if (isCurrency) {
            const parsed = parseNumber(raw)
            if (!isNaN(parsed)) onChange(parsed)
        } else {
            const parsed = parseFloat(raw.replace(",", "."))
            if (!isNaN(parsed)) onChange(parsed)
        }
    }

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2 text-[var(--arvo-muted)] font-semibold text-xs uppercase tracking-[0.08em]">
                <span className="text-[var(--arvo-primary)]">{icon}</span>
                <span>{label}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
                {isCurrency ? (
                    <div className="flex items-center gap-1.5">
                        <span className="text-[var(--arvo-muted)] text-base font-medium">R$</span>
                        <input
                            type="text"
                            value={inputValue}
                            onChange={handleInputChange}
                            className="font-display text-2xl sm:text-3xl num font-semibold tracking-tight text-[var(--arvo-ink)] bg-transparent outline-none w-36 sm:w-44 border-b border-[var(--arvo-line)] focus:border-[var(--arvo-primary)] transition-colors"
                        />
                    </div>
                ) : (
                    <input
                        type="text"
                        value={inputValue}
                        onChange={handleInputChange}
                        className="font-display text-2xl sm:text-3xl num font-semibold tracking-tight text-[var(--arvo-ink)] bg-transparent outline-none w-24 sm:w-28 border-b border-[var(--arvo-line)] focus:border-[var(--arvo-primary)] transition-colors"
                    />
                )}
                {!isCurrency && unit && (
                    <span className="text-[var(--arvo-muted)] font-medium text-sm">{unit}</span>
                )}
            </div>
            <Slider
                value={[value]}
                min={min}
                max={max}
                step={step}
                ariaLabel={label}
                onValueChange={(v: number[]) => onChange(v[0])}
            />
            <div className="flex justify-between text-xs text-[var(--arvo-muted)] num">
                <span>{isCurrency ? brl(min) : `${decimal ? num(min, 1) : min}${unit}`}</span>
                <span>{isCurrency ? brl(max) : `${decimal ? num(max, 1) : max}${unit}`}</span>
            </div>
            {subtext}
        </div>
    )
}

function PlanejamentoContent() {
    const INFLATION_RATE = 4.87
    const { data: session } = useSession()

    const [currentValue, setCurrentValue] = useState(100000)
    const [monthlyContribution, setMonthlyContribution] = useState(3000)
    const [investmentPeriod, setInvestmentPeriod] = useState(20)
    // 9,1% nominal com IPCA de 4,87% equivale a ~4,0% a.a. de retorno real (mesma premissa da página inicial)
    const [nominalReturn, setNominalReturn] = useState(9.1)
    const [desiredLifestyleCost, setDesiredLifestyleCost] = useState(10000)
    const [desiredLifestyleCostInput, setDesiredLifestyleCostInput] = useState(formatNumber(10000))
    const [viewMode, setViewMode] = useState<"NOMINAL" | "REAL">("REAL")
    const [saved, setSaved] = useState(false)

    useEffect(() => {
        setDesiredLifestyleCostInput(formatNumber(desiredLifestyleCost))
    }, [desiredLifestyleCost])

    useEffect(() => {
        async function loadData() {
            if (!session?.user) return
            try {
                const res = await fetch("/api/user/financial-plan")
                if (res.ok) {
                    const data = await res.json()
                    if (data.desiredLifestyleCost) {
                        setDesiredLifestyleCost(data.desiredLifestyleCost)
                        setMonthlyContribution(data.monthlyContribution)
                        setInvestmentPeriod(data.investmentPeriod)
                        if (data.expectedReturn) {
                            const normalizedRet = data.expectedReturn > 20 ? 9.1 : Math.max(4, data.expectedReturn)
                            setNominalReturn(normalizedRet)
                        }
                        if (data.currentCapital) setCurrentValue(data.currentCapital)
                    } else if (data.riskProfile) {
                        const profile = data.riskProfile.toUpperCase()
                        const returnByProfile: Record<string, number> = {
                            ABRIGO: 10.5,
                            RITMO: 11.5,
                            "VISÃO": 13.0,
                            OCEANO: 14.5,
                        }

                        if (!data.expectedReturn) {
                            setNominalReturn(returnByProfile[profile] ?? 9.1)
                        }
                    }
                }
            } catch (error) {
                console.error("Erro ao puxar dados do banco:", error)
            }
        }
        loadData()
    }, [session])

    const projection = useMemo(() => {
        if (desiredLifestyleCost <= 0) return null
        return projectFinancialPlan({
            currentValue,
            monthlyContribution,
            investmentPeriod,
            nominalReturn,
            inflationRate: INFLATION_RATE,
            desiredLifestyleCost,
        })
    }, [currentValue, monthlyContribution, investmentPeriod, nominalReturn, desiredLifestyleCost])

    const chartData = useMemo(() => {
        if (!projection) return []
        return projection.monthlyData
            .filter((d) => d.month % 12 === 0)
            .map((d) => ({
                year: d.year,
                "Patrimônio Projetado": Math.round(
                    viewMode === "NOMINAL" ? d.valueNominal : d.valueReal
                ),
                "Total Investido": Math.round(currentValue + d.contributions),
            }))
    }, [projection, viewMode, currentValue])

    const alignmentInfo = projection ? getAlignmentLabel(projection.alignmentScore) : null
    const targetIncome = viewMode === "NOMINAL"
        ? desiredLifestyleCost * Math.pow(1 + INFLATION_RATE / 100, investmentPeriod)
        : desiredLifestyleCost
    const monthlyPassiveIncome = projection
        ? (viewMode === "NOMINAL" ? projection.projectedValue : projection.projectedValueReal) * 0.04 / 12
        : 0
    const goalProgress = projection ? Math.min(100, projection.alignmentScore) : 0

    const handleSave = async () => {
        try {
            await fetch("/api/user/financial-plan", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    desiredLifestyleCost,
                    monthlyContribution,
                    investmentPeriod,
                    expectedReturn: nominalReturn,
                    currentCapital: currentValue
                })
            })
            setSaved(true)
            setTimeout(() => setSaved(false), 2500)
        } catch (error) {
            console.error("Erro ao salvar no banco:", error)
        }
    }

    return (
        <div className="space-y-8">
            <PageHeader
                eyebrow="Simulação patrimonial e independência"
                title="Projeção de patrimônio e renda passiva"
                description="Altere as premissas e veja o impacto nos seus investimentos e na sua independência no longo prazo."
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Coluna esquerda: premissas */}
                <section className="lg:col-span-7 space-y-6">
                    <Card className="p-5 sm:p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
                            <ArvoSliderControl
                                label="Patrimônio atual"
                                value={currentValue}
                                min={0}
                                max={5000000}
                                step={10000}
                                onChange={setCurrentValue}
                                isCurrency
                                icon={<Wallet className="w-4 h-4" />}
                            />
                            <ArvoSliderControl
                                label="Aporte mensal"
                                value={monthlyContribution}
                                min={0}
                                max={50000}
                                step={500}
                                onChange={setMonthlyContribution}
                                isCurrency
                                icon={<PiggyBank className="w-4 h-4" />}
                            />
                            <ArvoSliderControl
                                label="Prazo de investimento"
                                value={investmentPeriod}
                                min={1}
                                max={50}
                                onChange={setInvestmentPeriod}
                                unit={investmentPeriod === 1 ? " ano" : " anos"}
                                icon={<CalendarDays className="w-4 h-4" />}
                            />
                            <ArvoSliderControl
                                label="Rentabilidade nominal"
                                value={nominalReturn}
                                min={4}
                                max={20}
                                step={0.1}
                                decimal
                                onChange={setNominalReturn}
                                unit="%"
                                icon={<TrendingUp className="w-4 h-4" />}
                                subtext={
                                    <div className="mt-2 px-3 py-2 rounded-[12px] bg-[var(--arvo-primary-tint)] flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-[var(--arvo-ink-2)]">
                                            {viewMode === "REAL"
                                                ? `Retorno real (IPCA ${pct(INFLATION_RATE, 2)})`
                                                : "Taxa mensal nominal"}
                                        </span>
                                        <span className="text-xs font-semibold text-[var(--arvo-primary)] num whitespace-nowrap">
                                            {viewMode === "REAL"
                                                ? `${pct(calculateRealReturn(nominalReturn, INFLATION_RATE), 2)} a.a.`
                                                : `${pct((Math.pow(1 + nominalReturn / 100, 1 / 12) - 1) * 100, 2)} a.m.`}
                                        </span>
                                    </div>
                                }
                            />
                        </div>
                    </Card>

                    <Card variant="tint" className="p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap justify-between items-center gap-3">
                            <div className="flex items-center gap-2">
                                <Target className="w-4 h-4 text-[var(--arvo-primary)] shrink-0" />
                                <Label className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-ink)] cursor-default">
                                    Renda mensal desejada na aposentadoria
                                </Label>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-sm font-semibold text-[var(--arvo-primary)]">R$</span>
                                <input
                                    type="text"
                                    value={desiredLifestyleCostInput}
                                    onChange={(e) => setDesiredLifestyleCost(parseNumber(e.target.value))}
                                    className="bg-transparent text-right font-display font-semibold text-2xl text-[var(--arvo-ink)] outline-none w-32 sm:w-36 border-b border-[var(--arvo-line)] focus:border-[var(--arvo-primary)] transition-colors num"
                                />
                            </div>
                        </div>
                        <Slider
                            value={[desiredLifestyleCost]}
                            min={1000}
                            max={60000}
                            step={500}
                            ariaLabel="Renda mensal desejada na aposentadoria"
                            onValueChange={(v: number[]) => setDesiredLifestyleCost(v[0])}
                        />
                    </Card>

                    {projection && (
                        <div
                            className={`p-5 rounded-[16px] border text-sm leading-relaxed ${
                                projection.alignmentScore >= 100
                                    ? "bg-[var(--arvo-positive-tint)] border-[var(--arvo-line)] text-[var(--arvo-ink)]"
                                    : projection.alignmentScore >= 60
                                        ? "bg-[var(--arvo-attention-tint)] border-[var(--arvo-line)] text-[var(--arvo-ink)]"
                                        : "bg-[var(--arvo-negative-tint)] border-[var(--arvo-line)] text-[var(--arvo-ink)]"
                            }`}
                        >
                            {projection.recommendation}
                        </div>
                    )}
                </section>

                {/* Coluna direita: resultados em card branco (sem fundo escuro) */}
                <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-6">
                    <Card className="p-5 sm:p-6 space-y-5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs uppercase font-semibold tracking-[0.08em] text-[var(--arvo-muted)]">
                                Visualização
                            </span>
                            <Segmented
                                size="sm"
                                ariaLabel="Modo de visualização"
                                value={viewMode}
                                onChange={(m) => setViewMode(m)}
                                options={[
                                    { value: "REAL" as const, label: "Real" },
                                    { value: "NOMINAL" as const, label: "Nominal" },
                                ]}
                            />
                        </div>

                        {viewMode === "REAL" ? (
                            <div className="p-3.5 rounded-[12px] bg-[var(--arvo-primary-tint)] text-xs text-[var(--arvo-ink-2)] space-y-1">
                                <div className="flex items-center gap-1.5 font-semibold text-[var(--arvo-primary)]">
                                    <Info className="w-4 h-4 shrink-0" />
                                    <span>Valores reais (em poder de compra de hoje)</span>
                                </div>
                                <p className="leading-relaxed">
                                    Desconta inflação média estimada de <strong className="font-semibold text-[var(--arvo-ink)] num">{pct(INFLATION_RATE, 2)} a.a.</strong> ·
                                    Rentabilidade real líquida: <strong className="font-semibold text-[var(--arvo-primary)] num">{pct(calculateRealReturn(nominalReturn, INFLATION_RATE), 2)} a.a.</strong>
                                </p>
                            </div>
                        ) : (
                            <p className="text-xs text-[var(--arvo-muted)]">
                                Valores futuros nominais, sem desconto da inflação.
                            </p>
                        )}

                        <div className="p-4 rounded-[12px] bg-[var(--arvo-paper)] space-y-1">
                            <p className="text-xs uppercase font-semibold tracking-[0.08em] text-[var(--arvo-muted)]">
                                Patrimônio em {anos(investmentPeriod)} {viewMode === "REAL" ? "(poder de compra de hoje)" : "(nominal)"}
                            </p>
                            <h2 className="font-display text-3xl sm:text-[40px] font-semibold tracking-[-0.02em] leading-tight text-[var(--arvo-ink)] num break-words">
                                {projection ? brl(viewMode === "NOMINAL" ? projection.projectedValue : projection.projectedValueReal) : brl(0)}
                            </h2>
                        </div>

                        <div className="pt-4 border-t border-[var(--arvo-line-soft)] space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start sm:items-end">
                                <div className="space-y-1 min-w-0">
                                    <p className="text-xs uppercase font-semibold tracking-[0.08em] text-[var(--arvo-muted)]">
                                        Renda mensal passiva
                                    </p>
                                    <p className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--arvo-positive)] num leading-tight">
                                        {brl(monthlyPassiveIncome)}
                                    </p>
                                    <p className="text-xs text-[var(--arvo-muted)]">Regra dos 4% a.a.</p>
                                </div>
                                <div className="text-left sm:text-right space-y-1 min-w-0">
                                    <p className="text-xs uppercase font-semibold tracking-[0.08em] text-[var(--arvo-muted)]">
                                        Meta {viewMode === "NOMINAL" ? "(nominal)" : "(hoje)"}
                                    </p>
                                    <p className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--arvo-ink)] num leading-tight">
                                        {brl(targetIncome)}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="h-2 w-full bg-[var(--arvo-paper)] rounded-full overflow-hidden">
                                    <div
                                        style={{ width: `${goalProgress}%` }}
                                        className={`h-full rounded-full transition-all duration-300 ${
                                            goalProgress >= 100
                                                ? "bg-[var(--arvo-positive)]"
                                                : goalProgress >= 60
                                                    ? "bg-[var(--arvo-attention)]"
                                                    : "bg-[var(--arvo-negative)]"
                                        }`}
                                    />
                                </div>
                                <div className="flex justify-between items-center text-xs font-semibold">
                                    <Badge
                                        variant={
                                            goalProgress >= 100
                                                ? "positive"
                                                : goalProgress >= 60
                                                    ? "attention"
                                                    : "negative"
                                        }
                                    >
                                        {alignmentInfo?.label ?? "—"}
                                    </Badge>
                                    <span className="text-[var(--arvo-ink)] num">{pct(goalProgress, 0)}</span>
                                </div>
                            </div>

                            {projection && (
                                <div className="flex items-center justify-between text-xs border-t border-[var(--arvo-line-soft)] pt-4 gap-2 text-[var(--arvo-muted)]">
                                    <span>Capital necessário (meta)</span>
                                    <span className="font-semibold text-sm text-[var(--arvo-ink)] num shrink-0">
                                        {brl(viewMode === "NOMINAL" ? projection.requiredCapital : projection.requiredCapitalReal)}
                                    </span>
                                </div>
                            )}
                        </div>
                    </Card>

                    {/* Gráfico no ChartTheme */}
                    <Card className="p-5 sm:p-6 space-y-4">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2 text-[var(--arvo-muted)] font-semibold text-xs uppercase tracking-[0.08em]">
                                <ChartIcon className="w-4 h-4 text-[var(--arvo-primary)]" />
                                Evolução do patrimônio
                            </div>
                            <p className="text-xs text-[var(--arvo-muted)]">
                                {viewMode === "REAL"
                                    ? `Valores reais (IPCA de ${pct(INFLATION_RATE, 2)} a.a.)`
                                    : "Valores nominais projetados no tempo"}
                            </p>
                        </div>

                        <div className="h-[200px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="gradPatrimonio" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#2B6E76" stopOpacity={0.18} />
                                            <stop offset="95%" stopColor="#2B6E76" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="gradInvestido" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8A918A" stopOpacity={0.12} />
                                            <stop offset="95%" stopColor="#8A918A" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ARVO_CHART_THEME.grid} />
                                    <XAxis dataKey="year" tick={ARVO_CHART_THEME.tick} tickLine={false} axisLine={false} />
                                    <YAxis hide domain={["dataMin", "auto"]} />
                                    <Tooltip content={<ArvoTooltip />} cursor={{ stroke: "#2B6E76", strokeWidth: 1 }} />
                                    <Area
                                        type="monotone"
                                        dataKey="Total Investido"
                                        stroke="#8A918A"
                                        strokeWidth={1.6}
                                        strokeDasharray="4 4"
                                        fill="url(#gradInvestido)"
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="Patrimônio Projetado"
                                        stroke="#2B6E76"
                                        strokeWidth={2.2}
                                        fill="url(#gradPatrimonio)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="flex justify-center gap-6">
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-[3px] rounded-full bg-[var(--arvo-primary)]" />
                                <span className="text-xs text-[var(--arvo-muted)] font-medium">Patrimônio projetado</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-[3px] rounded-full bg-[var(--ref-cdi)]" />
                                <span className="text-xs text-[var(--arvo-muted)] font-medium">Total investido</span>
                            </div>
                        </div>
                    </Card>

                    {/* Botão Salvar — variante conclude (azul-marinho ARVO) */}
                    <Button
                        type="button"
                        onClick={handleSave}
                        variant={saved ? "primary" : "conclude"}
                        size="lg"
                        className="w-full"
                    >
                        {saved ? (
                            <>
                                <CheckCircle2 className="h-4 w-4" />
                                Planejamento salvo
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4" />
                                Salvar planejamento
                            </>
                        )}
                    </Button>
                </aside>
            </div>
        </div>
    )
}

export default PlanejamentoContent
