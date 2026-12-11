"use client"

import { useState, useMemo, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Slider } from "@/components/ui/slider"
import { ASSET_METRICS, RECOMMENDED_PORTFOLIOS, TIER_ORDER, TIER_LABEL, ITYPE_ORDER, ITYPE_LABEL } from "@/data/portfoliosData"
import { HISTORICAL_DATA } from "@/data/historicalData"
import { getRiskInterval, interpolatePortfolio, applyMinimumThreshold } from "@/lib/bussola/interpolation"
import { Compass, Sparkles, AlertTriangle, CheckCircle, Info, ArrowRight } from "lucide-react"
import Link from "next/link"
import { pct, num } from "@/lib/format"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageHeader, Kpi, ARVO_CHART_THEME } from "@/components/ui/arvo-primitives"

const MIN_WEIGHT_THRESHOLD = 3
const PT_SHORT_MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

type TimeHorizon = 12 | 24 | 36 | "max"

function formatYearMonthLabel(year: number, month1Based: number): string {
    let y = year
    let m = month1Based
    while (m <= 0) {
        m += 12
        y -= 1
    }
    while (m > 12) {
        m -= 12
        y += 1
    }
    return `${PT_SHORT_MONTHS[m - 1]} de ${String(y).slice(-2)}`
}

const ASSET_CATALOG: Record<string, { gestora: string; classe: string }> = {
    // 1. Renda Fixa / Caixa & Pós-Fixado (Zaga)
    "Tesouro Selic / Fundo Simples": { gestora: "Tesouro Nacional", classe: "Renda Fixa / Caixa" },
    "ARX Fuji": { gestora: "ARX Investimentos", classe: "Renda Fixa / Caixa" },
    "BNP Paribas Rubi": { gestora: "BNP Paribas", classe: "Renda Fixa / Caixa" },
    "Bahia AM DI": { gestora: "Bahia Asset", classe: "Renda Fixa / Caixa" },
    "MAPFRE RF FIF": { gestora: "MAPFRE Investimentos", classe: "Renda Fixa / Caixa" },
    "Kinea Oportunidade FIM": { gestora: "Kinea Investimentos", classe: "Renda Fixa / Caixa" },

    // 2. Renda Fixa / Crédito Privado & FIDC & Debêntures (Zaga)
    "VALORA GUARDIAN ADVISORY FIDC – RL": { gestora: "Valora Investimentos", classe: "Renda Fixa / Crédito Privado (FIDC)" },
    "Sparta Deb Inc FIC Incentivados": { gestora: "Sparta Fundos", classe: "Renda Fixa / Crédito Privado" },
    "JGP Corporate": { gestora: "JGP Asset Management", classe: "Renda Fixa / Crédito Privado" },
    "JGP Select Premium": { gestora: "JGP Asset Management", classe: "Renda Fixa / Crédito Privado" },
    "SPX Seahawk Credito Privado": { gestora: "SPX Capital", classe: "Renda Fixa / Crédito Privado" },
    "Ibiuna Credit": { gestora: "Ibiuna Investimentos", classe: "Renda Fixa / Crédito Privado" },
    "Augme 30 CIC": { gestora: "Augme Capital", classe: "Renda Fixa / Crédito Privado" },
    "Augme 180 FIF": { gestora: "Augme Capital", classe: "Renda Fixa / Crédito Privado" },
    "Capitania Premium 45": { gestora: "Capitânia Investimentos", classe: "Renda Fixa / Crédito Privado" },
    "Capitania Radar 90": { gestora: "Capitânia Investimentos", classe: "Renda Fixa / Crédito Privado" },
    "Capitania Yield 120": { gestora: "Capitânia Investimentos", classe: "Renda Fixa / Crédito Privado" },
    "Kinea Deb Incentivadas": { gestora: "Kinea Investimentos", classe: "Renda Fixa / Crédito Privado" },
    "Itau Deb Incentivadas": { gestora: "Itaú Asset", classe: "Renda Fixa / Crédito Privado" },
    "CDBI11": { gestora: "Investo", classe: "Renda Fixa / Crédito Privado" },

    // 3. Renda Fixa / Pré-Fixado & Infraestrutura IPCA+ (Zaga / Meio)
    "Trend Pre Fixado": { gestora: "XP Asset / Trend", classe: "Renda Fixa / Pré-Fixado" },
    "ARX Hedge Infra": { gestora: "ARX Investimentos", classe: "Renda Fixa / Infraestrutura (IPCA+)" },

    // 4. Multimercado / Macro / Long Bias (Meio)
    "Kapitalo Kappa": { gestora: "Kapitalo Investimentos", classe: "Multimercado / Macro" },
    "Kapitalo Zeta": { gestora: "Kapitalo Investimentos", classe: "Multimercado / Macro" },
    "Kinea Atlas": { gestora: "Kinea Investimentos", classe: "Multimercado / Macro" },
    "Kinea Oportunidade FIF": { gestora: "Kinea Investimentos", classe: "Renda Fixa / Crédito Privado" },
    "Genoa Capital Radar": { gestora: "Genoa Capital", classe: "Multimercado / Macro" },
    "Legacy Compound": { gestora: "Legacy Capital", classe: "Multimercado / Macro" },
    "Legacy V10": { gestora: "Legacy Capital", classe: "Multimercado / Macro" },
    "Gavea Macro": { gestora: "Gávea Investimentos", classe: "Multimercado / Macro" },
    "Gavea Macro Plus": { gestora: "Gávea Investimentos", classe: "Multimercado / Macro" },
    "Ibiuna Hedge ST": { gestora: "Ibiuna Investimentos", classe: "Multimercado / Macro" },
    "Mar Absoluto": { gestora: "Mar Asset", classe: "Multimercado / Macro" },
    "SPX Nimitz": { gestora: "SPX Capital", classe: "Multimercado / Macro" },
    "SPX Raptor": { gestora: "SPX Capital", classe: "Multimercado / Macro" },
    "Verde AM X60": { gestora: "Verde Asset", classe: "Multimercado / Macro" },
    "Vista Multiestrategia": { gestora: "Vista Capital", classe: "Multimercado / Macro" },
    "Vista Hedge": { gestora: "Vista Capital", classe: "Multimercado / Macro" },
    "Dahlia Total Return": { gestora: "Dahlia Capital", classe: "Multimercado / Long Bias" },
    "Encore Long Bias": { gestora: "Encore Asset", classe: "Multimercado / Long Bias" },
    "Truxt Long Bias": { gestora: "Truxt Investimentos", classe: "Multimercado / Long Bias" },
    "JGP Ecossistema": { gestora: "JGP Asset Management", classe: "Multimercado / ESG" },

    // 5. Ações Brasil (Ataque)
    "SPX Patriot FIF CIC Ações RL": { gestora: "SPX Capital", classe: "Ações / Brasil" },
    "Hix Capital HS FIA": { gestora: "Hix Capital", classe: "Ações / Brasil" },
    "Hix Capital FIC FIA": { gestora: "Hix Capital", classe: "Ações / Brasil" },
    "DIVO11": { gestora: "Itaú Asset (IT NOW)", classe: "Ações / Dividendos" },
    "Atmos Acoes": { gestora: "Atmos Capital", classe: "Ações / Brasil" },
    "Bogari Value": { gestora: "Bogari Capital", classe: "Ações / Brasil" },
    "Bogari Value Q FIC FIF Acoes RL": { gestora: "Bogari Capital", classe: "Ações / Brasil" },
    "Brasil Capital Institucional 30 FIC FIF Acoes RL": { gestora: "Brasil Capital", classe: "Ações / Brasil" },
    "Dynamo Cougar": { gestora: "Dynamo", classe: "Ações / Brasil" },
    "Forpus Acoes FIC FIF Acoes RL": { gestora: "Forpus Capital", classe: "Ações / Brasil" },
    "Real Investor FIC FIF Acoes RL": { gestora: "Real Investor", classe: "Ações / Brasil" },
    "IP Participacoes FIC FIF Acoes RL": { gestora: "IP Participações", classe: "Ações / Brasil" },
    "Alaska Black FIF Cotas FIA": { gestora: "Alaska Asset", classe: "Ações / Brasil" },
    "Velt Partners FIF Cotas FIA": { gestora: "Velt Partners", classe: "Ações / Brasil" },
    "SPX Falcon": { gestora: "SPX Capital", classe: "Ações / Brasil" },

    // 6. Ações / Internacional & Globais (Ataque)
    "IVVB11": { gestora: "BlackRock (iShares)", classe: "Ações / Internacional (S&P 500)" },
    "NASD11": { gestora: "Itaú Asset (IT NOW)", classe: "Ações / Internacional (Nasdaq 100)" },
    "WRLD11": { gestora: "Investo / Vanguard", classe: "Ações / Internacional (Global)" },
    "Wellington Ventura Advisory": { gestora: "Wellington Management", classe: "Ações / Internacional (Global)" }
}

function getAssetMetadata(assetName: string): { gestora: string; classe: string } {
    if (ASSET_CATALOG[assetName]) {
        return ASSET_CATALOG[assetName]
    }

    const lower = assetName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()
    for (const [key, val] of Object.entries(ASSET_CATALOG)) {
        const keyLower = key.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()
        if (keyLower === lower || lower.includes(keyLower) || keyLower.includes(lower)) {
            return val
        }
    }

    const fund = HISTORICAL_DATA.funds.find((f: any) => {
        const fName = (f.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim()
        return fName === lower || fName.includes(lower) || lower.includes(fName)
    })

    if (fund) {
        let classe = fund.classe || "Renda Fixa"
        if (classe === "Zaga") classe = "Renda Fixa / Caixa"
        else if (classe === "Meio") classe = "Multimercado / Macro"
        else if (classe === "Ataque") classe = "Ações / Internacional"
        return {
            gestora: fund.gestora || "Gestora Independente",
            classe
        }
    }

    return { gestora: "Gestora Independente", classe: "Diversificado" }
}

function getMacroClass(classe: string): string {
    const c = (classe || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    if (c.includes("caixa") || c.includes("selic") || c.includes("renda fixa") || c.includes("credito") || c.includes("infraestrutura") || c.includes("pre") || c.includes("fidc") || c.includes("debenture")) {
        return "Renda Fixa & Caixa"
    }
    if (c.includes("multimercado") || c.includes("macro") || c.includes("long bias") || c.includes("esg")) {
        return "Multimercados"
    }
    if (c.includes("internacional") || c.includes("global") || c.includes("s&p") || c.includes("nasdaq") || c.includes("world")) {
        return "Ações Globais"
    }
    if (c.includes("acoes") || c.includes("ações") || c.includes("dividendo")) {
        return "Ações Brasil"
    }
    return "Outros"
}

const CARTEIRA_TRACKS = [
    {
        id: "geral_light",
        label: "Geral Light",
        sublabel: "Até R$ 100k (IG)",
        tier: "Light",
        itype: "Geral",
        badge: "Geral Light - IG"
    },
    {
        id: "geral_normal",
        label: "Investidor Geral",
        sublabel: "Acima de R$ 100k (IG)",
        tier: "Normal",
        itype: "Geral",
        badge: "Carteira IG"
    },
    {
        id: "iq_normal",
        label: "Investidor Qualificado",
        sublabel: "Carteira IQ",
        tier: "Normal",
        itype: "IQ",
        badge: "Carteira IQ"
    }
]

export default function BussolaPage() {
    const [tier, setTier] = useState<string>("Normal")
    const [itype, setItype] = useState<string>("Geral")
    const [riskPosition, setRiskPosition] = useState(50) // 0 to 100 (50 is Ritmo, exact center)
    const [clientProfile, setClientProfile] = useState<string>("RITMO")
    const [hasDiagnosedProfile, setHasDiagnosedProfile] = useState<boolean>(false)
    const [savingStrategy, setSavingStrategy] = useState(false)
    const [strategySavedAt, setStrategySavedAt] = useState<string | null>(null)
    const maxHistoryMonths = HISTORICAL_DATA.months?.length || HISTORICAL_DATA.cdi?.length || 47
    const [timeHorizon, setTimeHorizon] = useState<TimeHorizon>("max")
    const effectiveMonths = timeHorizon === "max" ? maxHistoryMonths : Math.min(timeHorizon, maxHistoryMonths)

    useEffect(() => {
        async function fetchProfile() {
            try {
                const res = await fetch("/api/user/profile")
                if (res.ok) {
                    const data = await res.json()
                    const jData = typeof data.jornadaData === "string"
                        ? (() => { try { return JSON.parse(data.jornadaData) } catch { return {} } })()
                        : (data.jornadaData || {})
                    const savedBussola = jData?.bussolaConfig
                    if (savedBussola) {
                        if (savedBussola.tier) setTier(savedBussola.tier)
                        if (savedBussola.itype) setItype(savedBussola.itype)
                        if (typeof savedBussola.riskPosition === "number") {
                            setRiskPosition(savedBussola.riskPosition)
                        }
                    }
                    if (data.portfolioType) {
                        const normalized = data.portfolioType.toUpperCase().replace("VISAO", "VISÃO")
                        setClientProfile(normalized)
                        setHasDiagnosedProfile(true)
                        
                        // Default position aligned to profile if no custom bussolaConfig saved yet
                        if (typeof savedBussola?.riskPosition !== "number") {
                            if (normalized === "RESERVA") setRiskPosition(0)
                            else if (normalized === "ABRIGO") setRiskPosition(25)
                            else if (normalized === "RITMO") setRiskPosition(50)
                            else if (normalized === "VISÃO" || normalized === "VISAO") setRiskPosition(75)
                            else if (normalized === "OCEANO") setRiskPosition(100)
                        }
                    }
                }
            } catch (err) {
                console.error("Error fetching client profile in Bussola:", err)
            }
        }
        fetchProfile()
    }, [])

    // Calcs - 9 Official levels from Planilha Oficial
    const getMockLevel = (perfilName: string) => {
        const p = RECOMMENDED_PORTFOLIOS.find(p => p.itype === itype && p.tier === tier && p.perfil === perfilName)
        if (p) {
            return {
                name: p.perfil,
                headline: "Carteira " + p.perfil,
                assets: Object.entries(p.weights).map(([assetName, weight]) => {
                    const meta = getAssetMetadata(assetName)
                    return {
                        class: meta.classe,
                        manager: meta.gestora,
                        asset: assetName,
                        weight: weight * 100,
                        eligibility: itype
                    }
                })
            }
        }
        return { name: perfilName, headline: "", assets: [] }
    }

    const basePortfolios = [
        { ...getMockLevel("Reserva"), position: 0 },
        { ...getMockLevel("90% Conservador"), position: 12.5 },
        { ...getMockLevel("Abrigo"), position: 25 },
        { ...getMockLevel("Abrigo-Ritmo"), position: 37.5 },
        { ...getMockLevel("Ritmo"), position: 50 },
        { ...getMockLevel("Ritmo-Visão"), position: 62.5 },
        { ...getMockLevel("Visão"), position: 75 },
        { ...getMockLevel("Visão-Oceano"), position: 87.5 },
        { ...getMockLevel("Oceano"), position: 100 }
    ]
    // Detecção de pontos oficiais da planilha com margem de tolerância
    const officialSnappedPosition = riskPosition <= 4 ? 0
        : (riskPosition >= 11 && riskPosition <= 14) ? 12.5
        : (riskPosition >= 23 && riskPosition <= 27) ? 25
        : (riskPosition >= 36 && riskPosition <= 39) ? 37.5
        : (riskPosition >= 48 && riskPosition <= 52) ? 50
        : (riskPosition >= 61 && riskPosition <= 64) ? 62.5
        : (riskPosition >= 73 && riskPosition <= 77) ? 75
        : (riskPosition >= 86 && riskPosition <= 89) ? 87.5
        : riskPosition >= 98 ? 100
        : null

    const isOfficial = officialSnappedPosition !== null
    const { from, to, factorFrom, factorTo } = getRiskInterval(
        officialSnappedPosition ?? riskPosition,
        basePortfolios
    )

    // Nomenclatura baseada nas 9 carteiras oficiais e interpolações:
    const currentName = riskPosition <= 4
        ? "Reserva"
        : (riskPosition >= 11 && riskPosition <= 14)
            ? "90% Conservador"
            : (riskPosition >= 23 && riskPosition <= 27)
                ? "Abrigo"
                : (riskPosition >= 36 && riskPosition <= 39)
                    ? "Abrigo-Ritmo"
                    : (riskPosition >= 48 && riskPosition <= 52)
                        ? "Ritmo"
                        : (riskPosition >= 61 && riskPosition <= 64)
                            ? "Ritmo-Visão"
                            : (riskPosition >= 73 && riskPosition <= 77)
                                ? "Visão"
                                : (riskPosition >= 86 && riskPosition <= 89)
                                    ? "Visão-Oceano"
                                    : riskPosition >= 98
                                        ? "Oceano"
                                        : `${from.name} / ${to.name}`

    const currentHeadline = isOfficial
        ? `Carteira ${currentName}`
        : `Alocação combinada entre ${from.name} e ${to.name}.`
    
    const rawAssets = interpolatePortfolio(from.assets, to.assets, factorFrom, factorTo)
    const applicableAssets = applyMinimumThreshold(rawAssets, MIN_WEIGHT_THRESHOLD, isOfficial)

    const activeAssets = applicableAssets.filter(a => a.applicableWeight > 0)
    
    const cashTotal = activeAssets
        .filter(a => a.assetClass.includes("Caixa") || a.assetClass.includes("Selic"))
        .reduce((sum, a) => sum + a.applicableWeight, 0)

    // Agrupamento por macro classe consolidada (Renda Fixa & Caixa, Multimercados, Ações Brasil, Ações Globais)
    const classGroups = activeAssets.reduce((acc, a) => {
        const macro = getMacroClass(a.assetClass)
        acc[macro] = (acc[macro] || 0) + a.applicableWeight
        return acc
    }, {} as Record<string, number>)

    const sortedClasses = Object.entries(classGroups).sort((a, b) => b[1] - a[1])

    const formatPct = (val: number) => pct(Math.round(val), 0)
    const formatDecimalPct = (val: number) => pct(val, 1)

    // Calculando métricas de rendimento e volatilidade com base nas carteiras oficiais base
    const calcMetrics = (assets: any[]) => {
        let ret = 0, vol = 0, weightTotal = 0;
        const metricKeys = Object.keys(ASSET_METRICS);
        assets.forEach(a => {
            const name = a.asset || a.assetName;
            let metrics = ASSET_METRICS[name];
            if (!metrics) {
                const key = metricKeys.find(k => k.includes(name) || name.includes(k.split(' (')[0]));
                if (key) metrics = ASSET_METRICS[key];
            }
            if (metrics) {
                const w = a.applicableWeight !== undefined ? a.applicableWeight : (a.weight || 0);
                ret += metrics.expectedReturn * w / 100;
                vol += metrics.volatility * w / 100;
                weightTotal += w;
            }
        });
        return {
            ret: weightTotal > 0 ? ret * (100 / weightTotal) : 0,
            vol: weightTotal > 0 ? vol * (100 / weightTotal) : 0
        };
    }

    const { ret: retFrom, vol: volFrom } = calcMetrics(from.assets)
    const { ret: retTo, vol: volTo } = calcMetrics(to.assets)

    const projectedReturn = retFrom * factorFrom + retTo * factorTo;
    const projectedVolatility = volFrom * factorFrom + volTo * factorTo;

    const getSliderColor = (val: number) => {
        if (val < 25) return "#9bcbb4"
        if (val < 50) return "#4fa080"
        if (val < 75) return "#2b6e76"
        return "#123044"
    }
    const currentColor = getSliderColor(riskPosition)

    // Avaliação de Alinhamento com o Perfil do Cliente
    const profileAlignment = useMemo(() => {
        const norm = clientProfile.toUpperCase().replace("VISAO", "VISÃO")
        
        if (norm === "RESERVA") {
            if (riskPosition <= 4) {
                return {
                    status: "aligned",
                    badge: "100% Alinhado ao Perfil",
                    icon: <CheckCircle size={18} className="text-[#2F8466] shrink-0" />,
                    color: "#2F8466",
                    bg: "#e8f1ed",
                    border: "#4fa080",
                    title: "Carteira Alinhada ao seu Perfil (Reserva / 100% Liquidez)",
                    message: "Foco absoluto em liquidez diária e segurança com Tesouro Selic e fundos simples.",
                    recommendedRange: "0 – 4 (Reserva)"
                }
            } else {
                return {
                    status: "warning",
                    badge: "Atenção: Acima do Perfil",
                    icon: <AlertTriangle size={18} className="text-[#A0772F] shrink-0" />,
                    color: "#A0772F",
                    bg: "#F6EEDF",
                    border: "#A0772F",
                    title: "Nível de Risco Superior à sua Reserva",
                    message: "Você está adicionando ativos com risco ou oscilação de mercado à sua carteira.",
                    recommendedRange: "0 – 4 (Reserva)"
                }
            }
        }

        if (norm === "ABRIGO") {
            if (riskPosition >= 23 && riskPosition <= 27) {
                return {
                    status: "aligned",
                    badge: "100% Alinhado ao Perfil",
                    icon: <CheckCircle size={18} className="text-[#2F8466] shrink-0" />,
                    color: "#2F8466",
                    bg: "#e8f1ed",
                    border: "#4fa080",
                    title: "Carteira Alinhada ao seu Perfil (Abrigo)",
                    message: "Esta alocação prioriza preservação e liquidez imediata, perfeitamente em linha com sua tolerância de risco diagnosticada na Jornada.",
                    recommendedRange: "23 – 27 (Abrigo)"
                }
            } else if (riskPosition < 23) {
                return {
                    status: "below",
                    badge: "Abaixo da Capacidade de Risco",
                    icon: <Info size={18} className="text-[#123044] shrink-0" />,
                    color: "#123044",
                    bg: "#F5F6F4",
                    border: "#123044",
                    title: "Alocação em Reserva (Abaixo do Perfil Abrigo)",
                    message: "Você está com alocação concentrada apenas em liquidez de curto prazo.",
                    recommendedRange: "23 – 27 (Abrigo)"
                }
            } else if (riskPosition <= 52) {
                return {
                    status: "warning",
                    badge: "Atenção: Acima do Perfil",
                    icon: <AlertTriangle size={18} className="text-[#A0772F] shrink-0" />,
                    color: "#A0772F",
                    bg: "#F6EEDF",
                    border: "#A0772F",
                    title: "Nível de Risco Superior ao seu Perfil (Abrigo)",
                    message: "Você está adicionando exposição a risco moderado e indexadores IPCA+. Verifique se sua reserva de segurança está completa antes de assumir oscilações de mercado.",
                    recommendedRange: "23 – 27 (Abrigo)"
                }
            } else {
                return {
                    status: "danger",
                    badge: "Alerta: Fora do Perfil",
                    icon: <AlertTriangle size={18} className="text-[#b91c1c] shrink-0" />,
                    color: "#b91c1c",
                    bg: "#fee2e2",
                    border: "#ef4444",
                    title: "Alocação Muito Superior à sua Tolerância (Abrigo)",
                    message: "Esta carteira possui forte exposição a renda variável, ações e ativos globais. O nível de volatilidade esperado pode ultrapassar o que você tolera segundo seu diagnóstico.",
                    recommendedRange: "23 – 27 (Abrigo)"
                }
            }
        }

        if (norm === "RITMO") {
            if (riskPosition < 48) {
                return {
                    status: "below",
                    badge: "Abaixo da Tolerância de Risco",
                    icon: <Info size={18} className="text-[#123044] shrink-0" />,
                    color: "#123044",
                    bg: "#F5F6F4",
                    border: "#123044",
                    title: "Alocação Mais Defensiva que o seu Perfil (Ritmo)",
                    message: "Esta posição é mais conservadora do que seu diagnóstico na Jornada.",
                    recommendedRange: "48 – 52 (Ritmo)"
                }
            } else if (riskPosition <= 52) {
                return {
                    status: "aligned",
                    badge: "100% Alinhado ao Perfil",
                    icon: <CheckCircle size={18} className="text-[#2F8466] shrink-0" />,
                    color: "#2F8466",
                    bg: "#e8f1ed",
                    border: "#4fa080",
                    title: "Carteira Alinhada ao seu Perfil (Ritmo)",
                    message: "Equilíbrio ideal entre liquidez de segurança e proteção do poder de compra via títulos IPCA+, perfeitamente calibrado para o seu perfil.",
                    recommendedRange: "48 – 52 (Ritmo)"
                }
            } else if (riskPosition <= 77) {
                return {
                    status: "warning",
                    badge: "Atenção: Acima do Perfil",
                    icon: <AlertTriangle size={18} className="text-[#A0772F] shrink-0" />,
                    color: "#A0772F",
                    bg: "#F6EEDF",
                    border: "#A0772F",
                    title: "Nível de Risco Superior ao seu Perfil (Ritmo)",
                    message: "Você está adicionando exposição relevante a renda variável e fundos multimercados. Pode gerar oscilações maiores em momentos de estresse de mercado.",
                    recommendedRange: "48 – 52 (Ritmo)"
                }
            } else {
                return {
                    status: "danger",
                    badge: "Alerta: Fora do Perfil",
                    icon: <AlertTriangle size={18} className="text-[#b91c1c] shrink-0" />,
                    color: "#b91c1c",
                    bg: "#fee2e2",
                    border: "#ef4444",
                    title: "Alocação Agressiva Acima do seu Perfil (Ritmo)",
                    message: "Exposição máxima a ações globais e risco sistemático. Indicada prioritariamente para horizontes muito longos e investidores arrojados.",
                    recommendedRange: "48 – 52 (Ritmo)"
                }
            }
        }

        if (norm === "VISÃO" || norm === "VISAO") {
            if (riskPosition < 73) {
                return {
                    status: "below",
                    badge: "Abaixo da Capacidade de Risco",
                    icon: <Info size={18} className="text-[#123044] shrink-0" />,
                    color: "#123044",
                    bg: "#F5F6F4",
                    border: "#123044",
                    title: "Alocação Conservadora para o seu Perfil (Visão)",
                    message: "Você está com alocação conservadora para a sua capacidade de absorver oscilações. Isso pode desacelerar o crescimento do seu patrimônio no longo prazo.",
                    recommendedRange: "73 – 77 (Visão)"
                }
            } else if (riskPosition <= 77) {
                return {
                    status: "aligned",
                    badge: "100% Alinhado ao Perfil",
                    icon: <CheckCircle size={18} className="text-[#2F8466] shrink-0" />,
                    color: "#2F8466",
                    bg: "#e8f1ed",
                    border: "#4fa080",
                    title: "Carteira Alinhada ao seu Perfil (Visão)",
                    message: "Excelente combinação entre núcleo de proteção e motor de crescimento com ações, multimercados e ativos imobiliários.",
                    recommendedRange: "73 – 77 (Visão)"
                }
            } else {
                return {
                    status: "warning",
                    badge: "Atenção: Exposição Máxima",
                    icon: <AlertTriangle size={18} className="text-[#A0772F] shrink-0" />,
                    color: "#A0772F",
                    bg: "#F6EEDF",
                    border: "#A0772F",
                    title: "Exposição Máxima a Ativos Globais (Oceano)",
                    message: "Você está no nível de risco Oceano. Assegure-se de que não precisará desses recursos no curto e médio prazo.",
                    recommendedRange: "73 – 77 (Visão)"
                }
            }
        }

        // OCEANO (Agressivo)
        if (riskPosition < 98) {
            return {
                status: "below",
                badge: "Abaixo da Tolerância ao Risco",
                icon: <Info size={18} className="text-[#123044] shrink-0" />,
                color: "#123044",
                bg: "#F5F6F4",
                border: "#123044",
                title: "Alocação Abaixo da sua Tolerância ao Risco (Oceano)",
                message: "Como investidor agressivo, alocações defensivas podem subutilizar seu horizonte longo e capacidade de suportar volatilidade para maximizar retornos.",
                recommendedRange: "98 – 100 (Oceano)"
            }
        } else {
            return {
                status: "aligned",
                badge: "100% Alinhado ao Perfil",
                icon: <CheckCircle size={18} className="text-[#2F8466] shrink-0" />,
                color: "#2F8466",
                bg: "#e8f1ed",
                border: "#4fa080",
                title: "Carteira Alinhada ao seu Perfil (Oceano)",
                message: "Foco total na maximização de retornos e multiplicação patrimonial no longo prazo, com plena tolerância a oscilações de mercado.",
                recommendedRange: "98 – 100 (Oceano)"
            }
        }
    }, [riskPosition, clientProfile])

    const getFundReturns = (assetName: string) => {
        const direct = HISTORICAL_DATA.funds.find((f: any) => f.name === assetName)?.values;
        if (direct) return direct;
        
        const cleanName = assetName.split('(')[0].trim().toLowerCase();
        const found = HISTORICAL_DATA.funds.find((f: any) => {
            const fName = (f.name || "").toLowerCase();
            return fName === cleanName || fName.includes(cleanName) || cleanName.includes(fName);
        });
        return found?.values || [];
    }

    const { chartData, realAnual, realMes, pctCdi, calculatedVolatility } = useMemo(() => {
        const data = []
        let portfolioValue = 10000
        let cdiValue = 10000

        const historyLength = HISTORICAL_DATA.months?.length || (HISTORICAL_DATA.cdi ? HISTORICAL_DATA.cdi.length : 47);
        const months = timeHorizon === "max" ? historyLength : Math.min(timeHorizon, historyLength);
        const startIdx = historyLength - months;

        const today = new Date()

        // Push the baseline month (0) using real HISTORICAL_DATA.months dates
        let baselineLabel = new Date(today.getFullYear(), today.getMonth() - months, 1)
            .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
            .replace('.', '')
        if (HISTORICAL_DATA.months && HISTORICAL_DATA.months[startIdx]) {
            const [yStr, mStr] = HISTORICAL_DATA.months[startIdx].split("-")
            baselineLabel = formatYearMonthLabel(parseInt(yStr, 10), parseInt(mStr, 10) - 1)
        }
        data.push({ 
            month: baselineLabel, 
            portfolio: portfolioValue, 
            cdi: cdiValue 
        })

        const monthlyReturns: number[] = []

        for (let i = startIdx; i < historyLength; i++) {
            let monthStr: string
            if (HISTORICAL_DATA.months && HISTORICAL_DATA.months[i]) {
                const [yStr, mStr] = HISTORICAL_DATA.months[i].split("-")
                monthStr = formatYearMonthLabel(parseInt(yStr, 10), parseInt(mStr, 10))
            } else {
                const date = new Date(today.getFullYear(), today.getMonth() - (historyLength - 1 - i), 1)
                monthStr = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '')
            }

            let actualMonthReturn = 0;
            let totalWeightWithData = 0;
            
            activeAssets.forEach(a => {
                const returnsArray = getFundReturns(a.assetName);
                if (returnsArray && returnsArray.length > i) {
                    actualMonthReturn += (returnsArray[i] * a.applicableWeight) / 100;
                    totalWeightWithData += a.applicableWeight;
                }
            })
            
            if (totalWeightWithData > 0 && totalWeightWithData < 100) {
                actualMonthReturn = actualMonthReturn * (100 / totalWeightWithData);
            }

            monthlyReturns.push(actualMonthReturn)

            const cdiReturn = HISTORICAL_DATA.cdi && HISTORICAL_DATA.cdi[i] !== undefined ? HISTORICAL_DATA.cdi[i] : 0.009;
            
            portfolioValue = portfolioValue * (1 + actualMonthReturn)
            cdiValue = cdiValue * (1 + cdiReturn)

            data.push({
                month: monthStr,
                portfolio: Math.round(portfolioValue),
                cdi: Math.round(cdiValue)
            })
        }

        const portfolioAccum = (portfolioValue / 10000) - 1;
        const cdiAccum = (cdiValue / 10000) - 1;

        const anual = (Math.pow(portfolioValue / 10000, 12 / months) - 1) * 100;
        const mes = (Math.pow(portfolioValue / 10000, 1 / months) - 1) * 100;
        const pct = cdiAccum > 0 ? (portfolioAccum / cdiAccum) * 100 : 0;

        // Volatilidade anualizada calculada:
        // Tesouro Selic / Fundo Simples (Reserva / 100% Caixa) possui 0,0% de risco de oscilação de mercado.
        let vol = 0;
        if (riskPosition > 4 && cashTotal < 99.9 && monthlyReturns.length > 1) {
            const mean = monthlyReturns.reduce((acc, r) => acc + r, 0) / monthlyReturns.length;
            const variance = monthlyReturns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (monthlyReturns.length - 1);
            vol = Math.sqrt(Math.max(0, variance)) * Math.sqrt(12) * 100;
        }

        return { chartData: data, realAnual: anual, realMes: mes, pctCdi: pct, calculatedVolatility: vol }
    }, [activeAssets, riskPosition, cashTotal, timeHorizon])

    // Needle Angle: -90 (0%) to +90 (100%)
    const needleAngle = -90 + (riskPosition / 100) * 180

    return (
        <>
            <div dangerouslySetInnerHTML={{
              __html: `
              <div class="ticker-tape-container" style="position: relative; z-index: 50; width: 100%; border-bottom: 1px solid #DDE1E3; background: #F5F6F4;">
                <script type="module" src="https://widgets.tradingview-widget.com/w/en/tv-ticker-tape.js"></script>
                <tv-ticker-tape symbols="FOREXCOM:SPXUSD,FOREXCOM:NSXUSD,FOREXCOM:DJI,FX:EURUSD,BITSTAMP:BTCUSD,BITSTAMP:ETHUSD,CMCMARKETS:GOLD"></tv-ticker-tape>
              </div>
              `
            }} />
            <div className="min-h-[calc(100vh-62px)] text-[var(--arvo-ink)] font-sans py-2 animate-in fade-in duration-300 bg-[var(--arvo-bg)]">
            <style>{`
                .arvo-slider [role=slider] {
                    border-color: ${currentColor} !important;
                    background-color: #FFFFFF !important;
                    transition: border-color 0.3s;
                }
                .arvo-slider .relative > div:first-child > div {
                    background-color: ${currentColor} !important;
                    transition: background-color 0.3s;
                }
            `}</style>
            
            <div className="max-w-[1200px] mx-auto space-y-6">
                
                <PageHeader
                    eyebrow="Alocação por perfil"
                    title="Bússola ARVO de Carteiras"
                    description="A carteira parte de preservação (Abrigo), passa por equilíbrio (Ritmo), diversificação (Visão) e chega a crescimento global (Oceano). A Bússola está calibrada com o seu perfil diagnosticado na Jornada."
                    actions={
                        <div className="flex flex-col items-start md:items-end gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex items-center gap-2 px-3.5 py-2 border border-[var(--arvo-line)] rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-ink)] text-xs font-semibold">
                                    <Compass size={16} className="text-[var(--arvo-primary)]" />
                                    <span>Seu perfil: <strong>{clientProfile}</strong></span>
                                </div>
                                <button
                                    type="button"
                                    disabled={savingStrategy}
                                    onClick={async () => {
                                        setSavingStrategy(true)
                                        try {
                                            const track = CARTEIRA_TRACKS.find(t => t.tier === tier && t.itype === itype)
                                            const familia = track?.label || (itype === "IQ" ? "Investidor Qualificado" : tier === "Light" ? "Investidor Geral Light" : "Investidor Geral")
                                            const canonicalProfile = riskPosition <= 37.5
                                                ? "ABRIGO"
                                                : riskPosition <= 62.5
                                                ? "RITMO"
                                                : riskPosition <= 87.5
                                                ? "VISÃO"
                                                : "OCEANO"
                                            const res = await fetch("/api/user/profile", {
                                                method: "PUT",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({
                                                    portfolioType: canonicalProfile,
                                                    bussolaConfig: {
                                                        familia,
                                                        perfil: currentName,
                                                        tier,
                                                        itype,
                                                        riskPosition,
                                                        updatedAt: new Date().toISOString(),
                                                    },
                                                }),
                                            })
                                            if (res.ok) {
                                                const now = new Date()
                                                setStrategySavedAt(
                                                    `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
                                                )
                                            }
                                        } finally {
                                            setSavingStrategy(false)
                                        }
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[var(--arvo-primary)] hover:bg-[var(--arvo-primary-hover)] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                                >
                                    <CheckCircle size={14} />
                                    {savingStrategy
                                        ? "Salvando..."
                                        : strategySavedAt
                                        ? `Salvo às ${strategySavedAt}`
                                        : "Definir no meu plano"}
                                </button>
                            </div>
                            <Link href="/dashboard/jornada" className="text-xs font-semibold text-[var(--arvo-primary)] hover:underline flex items-center gap-1">
                                Refazer Suitability na Jornada <ArrowRight size={12} />
                            </Link>
                        </div>
                    }
                />

                {/* FEEDBACK DINÂMICO DE ALINHAMENTO DO VELOCÍMETRO */}
                <div
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-[16px] border gap-3"
                    style={{ backgroundColor: profileAlignment.bg, borderColor: profileAlignment.border }}
                >
                    <div className="flex items-center gap-3">
                        {profileAlignment.icon}
                        <div>
                            <div className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: profileAlignment.color }}>
                                {profileAlignment.title}
                            </div>
                            <div className="text-sm text-[var(--arvo-ink-2)] mt-0.5 max-w-3xl leading-relaxed">
                                {profileAlignment.message}
                            </div>
                        </div>
                    </div>
                    <div className="shrink-0 text-left sm:text-right">
                        <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-[var(--arvo-surface)] border border-[var(--arvo-line)]" style={{ color: profileAlignment.color }}>
                            Faixa ideal: {profileAlignment.recommendedRange}
                        </span>
                    </div>
                </div>

                {/* COCKPIT HERO: Bússola + Gráfico */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* CONTROLES E MEDIDOR */}
                    <Card className="overflow-hidden flex flex-col">
                        <div className="p-5 sm:p-6 space-y-5 border-b border-[var(--arvo-line-soft)]">
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em]">Carteira oficial ARVO</label>
                                    <Badge variant="primary">
                                        {CARTEIRA_TRACKS.find(t => t.tier === tier && t.itype === itype)?.label || "Geral Light"}
                                    </Badge>
                                </div>
                                <div className="grid grid-cols-3 gap-1 bg-[var(--arvo-paper)] p-1 rounded-[12px] border border-[var(--arvo-line)]">
                                    {CARTEIRA_TRACKS.map(t => {
                                        const isSelected = tier === t.tier && itype === t.itype
                                        return (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => {
                                                    setTier(t.tier)
                                                    setItype(t.itype)
                                                }}
                                                className={`py-2 px-1.5 rounded-[12px] text-center transition-all flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
                                                    isSelected 
                                                        ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] font-semibold shadow-[0_1px_2px_rgba(18,48,68,0.08)]" 
                                                        : "text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] font-medium"
                                                }`}
                                            >
                                                <span className="text-xs font-semibold leading-tight">{t.label}</span>
                                                <span className="text-xs font-normal text-[var(--arvo-muted)] mt-0.5 hidden sm:inline">{t.sublabel}</span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>

                            <div className="space-y-3 pt-1">
                                <div className="flex justify-between items-center gap-2">
                                    <label className="text-xs font-semibold text-[var(--arvo-muted)]">Nível de risco no velocímetro</label>
                                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: profileAlignment.bg, color: profileAlignment.color }}>
                                        {profileAlignment.badge}
                                    </span>
                                </div>
                                <Slider 
                                    value={[riskPosition]} 
                                    min={0} max={100} step={1}
                                    ariaLabel="Nível de risco no velocímetro"
                                    onValueChange={v => setRiskPosition(v[0])}
                                    className="arvo-slider"
                                />
                                <div className="flex justify-between text-xs font-medium text-[var(--arvo-muted)] px-1">
                                    <span className={riskPosition <= 4 ? "text-[var(--arvo-ink)] font-semibold" : ""}>Reserva</span>
                                    <span className={riskPosition >= 23 && riskPosition <= 27 ? "text-[var(--arvo-ink)] font-semibold" : ""}>Abrigo</span>
                                    <span className={riskPosition >= 48 && riskPosition <= 52 ? "text-[var(--arvo-ink)] font-semibold" : ""}>Ritmo</span>
                                    <span className={riskPosition >= 73 && riskPosition <= 77 ? "text-[var(--arvo-ink)] font-semibold" : ""}>Visão</span>
                                    <span className={riskPosition >= 98 ? "text-[var(--arvo-ink)] font-semibold" : ""}>Oceano</span>
                                </div>
                            </div>
                        </div>

                        {/* GAUGE SVG (gradiente mantido conforme plano 2.1 / 6.5) */}
                        <div className="relative h-[230px] flex items-center justify-center pt-4 pb-2">
                            <svg viewBox="0 0 400 240" className="w-[340px] max-w-full h-full overflow-visible">
                                <defs>
                                    <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#9bcbb4" />
                                        <stop offset="25%" stopColor="#4fa080" />
                                        <stop offset="50%" stopColor="#368779" />
                                        <stop offset="75%" stopColor="#225868" />
                                        <stop offset="100%" stopColor="#123044" />
                                    </linearGradient>
                                </defs>
                                <path d="M 54 195 A 146 146 0 0 1 346 195" fill="none" stroke="#DDE1E3" strokeWidth="24" strokeLinecap="round" opacity="0.5"/>
                                <path d="M 54 195 A 146 146 0 0 1 346 195" fill="none" stroke="url(#gaugeGradient)" strokeWidth="24" strokeLinecap="round"/>
                                
                                <line x1="105" y1="100" x2="88" y2="83" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round"/>
                                <line x1="200" y1="61" x2="200" y2="37" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round"/>
                                <line x1="295" y1="100" x2="312" y2="83" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round"/>
                                
                                <g fontSize="12" fontWeight="600" fill="#5B6B75" letterSpacing="0.5">
                                    <text x="36" y="224" textAnchor="start">RESERVA</text>
                                    <text x="60" y="78" textAnchor="middle">ABRIGO</text>
                                    <text x="200" y="24" textAnchor="middle">RITMO</text>
                                    <text x="340" y="78" textAnchor="middle">VISÃO</text>
                                    <text x="364" y="224" textAnchor="end">OCEANO</text>
                                </g>
                                <g transform="translate(200, 195)">
                                    <g className="needle" transform={`rotate(${needleAngle})`}>
                                        <circle cx="0" cy="0" r="118" fill="transparent" />
                                        <line x1="0" y1="0" x2="0" y2="-118" stroke="#123044" strokeWidth="5" strokeLinecap="round"/>
                                        <circle cx="0" cy="0" r="12" fill="#123044" style={{ filter: "drop-shadow(0 2px 3px rgba(18,48,68,0.18))" }}/>
                                        <circle cx="0" cy="0" r="4" fill="#FFFFFF"/>
                                    </g>
                                </g>
                            </svg>
                        </div>

                        <div className="text-center pb-6 flex-1 flex flex-col justify-end">
                            <div className="font-display text-[44px] font-semibold num tracking-[-0.03em] leading-none mb-2 text-[var(--arvo-ink)]">
                                {riskPosition}
                            </div>
                            <div className="font-display text-xl font-semibold text-[var(--arvo-ink)] flex justify-center items-center gap-2">
                                {currentName}
                                {!isOfficial && <Badge variant="neutral">Simulação</Badge>}
                            </div>
                            <div className="text-xs text-[var(--arvo-muted)] mt-1.5 px-6">{currentHeadline}</div>
                            {isOfficial && (
                                <div className="mt-3 mx-auto">
                                    <Badge variant="primary">Carteira oficial ARVO</Badge>
                                </div>
                            )}
                        </div>
                    </Card>

                    {/* GRÁFICO HISTÓRICO */}
                    <Card className="p-5 sm:p-6 overflow-hidden flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                            <div>
                                <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                                    Histórico real de desempenho ({effectiveMonths} meses)
                                </h2>
                                <p className="text-xs text-[var(--arvo-muted)] mt-0.5">
                                    Evolução real de <strong className="font-semibold text-[var(--arvo-ink)]">R$ 10.000</strong> com base no histórico dos fundos que compõem a carteira atual versus CDI.
                                </p>
                            </div>
                            <div className="inline-flex items-center gap-1 bg-[var(--arvo-paper)] p-1 rounded-[12px] border border-[var(--arvo-line)] self-start sm:self-auto shrink-0">
                                {([
                                    { value: 12 as const, label: "12 meses" },
                                    { value: 24 as const, label: "24 meses" },
                                    { value: 36 as const, label: "36 meses" },
                                    { value: "max" as const, label: `Máx. (${maxHistoryMonths} meses)` },
                                ]).map((opt) => (
                                    <button
                                        key={String(opt.value)}
                                        type="button"
                                        onClick={() => setTimeHorizon(opt.value)}
                                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-[12px] transition-all cursor-pointer whitespace-nowrap ${
                                            timeHorizon === opt.value
                                                ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] shadow-[0_1px_2px_rgba(18,48,68,0.08)]"
                                                : "text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)]"
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-4 my-4 p-4 bg-[var(--arvo-paper)] border border-[var(--arvo-line-soft)] rounded-[12px]">
                            <div>
                                <div className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.06em]">Retorno anual</div>
                                <div className="font-display text-xl sm:text-2xl font-semibold num text-[var(--arvo-ink)] mt-1">{pct(realAnual, 1)}</div>
                            </div>
                            <div className="border-l border-[var(--arvo-line)] pl-4">
                                <div className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.06em]">Média mensal</div>
                                <div className="font-display text-xl sm:text-2xl font-semibold num text-[var(--arvo-ink)] mt-1">{pct(realMes, 2)}</div>
                            </div>
                            <div className="border-l border-[var(--arvo-line)] pl-4">
                                <div className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.06em]">% do CDI</div>
                                <div className="font-display text-xl sm:text-2xl font-semibold num text-[var(--arvo-positive)] mt-1">{pct(pctCdi, 0)}</div>
                            </div>
                        </div>

                        <div className="w-full mt-2 flex-1">
                            <ResponsiveContainer width="100%" height={260}>
                                <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={ARVO_CHART_THEME.grid} />
                                    <XAxis dataKey="month" tick={ARVO_CHART_THEME.tick} tickLine={false} axisLine={false} minTickGap={effectiveMonths <= 12 ? 15 : 30} />
                                    <YAxis tickFormatter={(val) => `R$ ${num(val / 1000, 1)}k`} tick={ARVO_CHART_THEME.tick} tickLine={false} axisLine={false} domain={['dataMin - 500', 'auto']} />
                                    <Tooltip 
                                        formatter={(value, name) => [`R$ ${Number(value).toLocaleString('pt-BR')}`, name === 'cdi' ? 'CDI' : currentName]}
                                        labelFormatter={(label) => label}
                                        contentStyle={ARVO_CHART_THEME.tooltipStyle}
                                        labelStyle={ARVO_CHART_THEME.tooltipLabelStyle}
                                    />
                                    <Line type="monotone" name="portfolio" dataKey="portfolio" stroke={currentColor} strokeWidth={2.6} dot={false} activeDot={{ r: 5, fill: currentColor }} />
                                    <Line type="monotone" name="cdi" dataKey="cdi" stroke="#8A918A" strokeWidth={1.8} strokeDasharray="5 5" dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                </div>

                {/* MÉTRICAS INFERIORES */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Kpi label="Ativos" value={activeAssets.length} support="na carteira" />
                    <Kpi label="Caixa / Selic" value={formatPct(cashTotal)} support="liquidez e defesa" />
                    <Kpi label="Retorno anual (a.a.)" value={formatDecimalPct(realAnual)} support={`histórico ${effectiveMonths} meses`} />
                    <Kpi label="Volatilidade" value={formatDecimalPct(calculatedVolatility)} support="desvio anualizado" />
                </div>

                {/* COMPOSIÇÃO E ATIVOS */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <Card className="lg:col-span-4 p-6 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-5">
                            <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">Composição por classe</h2>
                            <Badge variant="primary">{sortedClasses.length} classes</Badge>
                        </div>
                        <div className="space-y-4">
                            {sortedClasses.map(([cls, val]) => {
                                const barColor =
                                    cls.includes("Renda Fixa") ? "#123044" :
                                    cls.includes("Inflação") ? "#2B6E76" :
                                    cls.includes("Multimercado") ? "#4FA080" :
                                    cls.includes("Ações Brasil") ? "#7FA9AE" :
                                    cls.includes("Globais") || cls.includes("Internacional") ? "#BFA075" :
                                    "#C9D6D8"

                                return (
                                    <div key={cls} className="flex items-center gap-3 text-sm">
                                        <div className="w-36 flex-shrink-0 font-medium text-[var(--arvo-ink)] text-xs sm:text-sm">{cls}</div>
                                        <div className="flex-1 h-2.5 bg-[var(--arvo-paper)] rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full transition-all duration-300"
                                                style={{ width: `${val}%`, backgroundColor: barColor }}
                                            />
                                        </div>
                                        <div className="w-12 text-right font-semibold text-[var(--arvo-ink)] text-xs sm:text-sm num">{formatPct(val)}</div>
                                    </div>
                                )
                            })}
                        </div>
                    </Card>

                    <Card className="lg:col-span-8 p-6 min-w-0 flex flex-col">
                        <div className="bg-[var(--arvo-primary-tint)] border border-[var(--arvo-line)] rounded-[12px] p-4 mb-6">
                            <p className="text-sm text-[var(--arvo-ink-2)] leading-relaxed">
                                {isOfficial ? (
                                    <>Este é um ponto oficial da metodologia ARVO: <strong className="font-semibold text-[var(--arvo-ink)]">{currentName}</strong>. </>
                                ) : (
                                    <>Você está simulando uma alocação combinada entre <strong className="font-semibold text-[var(--arvo-ink)]">{from.name}</strong> e <strong className="font-semibold text-[var(--arvo-ink)]">{to.name}</strong>. </>
                                )}
                                Neste nível, a carteira mantém <span className="num font-semibold text-[var(--arvo-ink)]">{formatPct(cashTotal)}</span> em caixa para liquidez,
                                buscando diversificação através das outras classes na proporção indicada.
                            </p>
                        </div>
                        
                        <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)] mb-4">Ativos na carteira</h2>
                        
                        {/* Mobile List (< sm) */}
                        <div className="block sm:hidden divide-y divide-[var(--arvo-line-soft)] border border-[var(--arvo-line)] rounded-[12px] bg-[var(--arvo-surface)] overflow-hidden">
                            {activeAssets.map((asset) => (
                                <div key={asset.assetName} className="px-4 py-3.5 flex items-center justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="font-semibold text-[var(--arvo-ink)] text-sm leading-snug break-words">
                                            {asset.assetName}
                                        </div>
                                        <div className="text-xs text-[var(--arvo-muted)] mt-0.5">
                                            {asset.assetClass}
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <Badge variant="primary" className="num">
                                            {formatPct(asset.applicableWeight)}
                                        </Badge>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Desktop / Tablet Table (>= sm) */}
                        <div className="hidden sm:block overflow-x-auto w-full border border-[var(--arvo-line)] rounded-[12px] bg-[var(--arvo-surface)]">
                            <table className="w-full min-w-[540px] text-left text-sm">
                                <thead>
                                    <tr className="border-b border-[var(--arvo-line)] bg-[var(--arvo-paper)]">
                                        <th className="py-3 pl-4 pr-3 text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em]">Ativo</th>
                                        <th className="py-3 px-3 text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em]">Classe</th>
                                        <th className="py-3 px-3 text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em]">Gestora</th>
                                        <th className="py-3 pr-4 pl-3 text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em] text-right">Peso</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--arvo-line-soft)]">
                                    {activeAssets.map((asset) => {
                                        const isPrimaryClass = asset.assetClass.includes("Caixa") || asset.assetClass.includes("Selic") || asset.assetClass.includes("Infraestrutura")
                                        return (
                                            <tr key={asset.assetName} className="hover:bg-[var(--arvo-paper)]/60 transition-colors">
                                                <td className="py-3.5 pl-4 pr-3 font-medium text-[var(--arvo-ink)] text-sm">{asset.assetName}</td>
                                                <td className="py-3.5 px-3">
                                                    <Badge variant={isPrimaryClass ? "primary" : "neutral"} className="whitespace-nowrap">
                                                        {asset.assetClass}
                                                    </Badge>
                                                </td>
                                                <td className="py-3.5 px-3 text-[var(--arvo-ink-2)] text-sm whitespace-nowrap">{asset.manager || "—"}</td>
                                                <td className="py-3.5 pr-4 pl-3 font-semibold text-[var(--arvo-ink)] text-sm text-right num whitespace-nowrap">{formatPct(asset.applicableWeight)}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>

                <div dangerouslySetInnerHTML={{ __html: '<!-- TradingView Ticker Widget -->' }} />
            </div>
        </div>
        </>
    )
}
