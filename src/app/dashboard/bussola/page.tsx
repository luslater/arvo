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
    "Kinea Oportunidade FIF": { gestora: "Kinea Investimentos", classe: "Multimercado / Macro" },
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
    const maxHistoryMonths = HISTORICAL_DATA.months?.length || HISTORICAL_DATA.cdi?.length || 47
    const [timeHorizon, setTimeHorizon] = useState<TimeHorizon>("max")
    const effectiveMonths = timeHorizon === "max" ? maxHistoryMonths : Math.min(timeHorizon, maxHistoryMonths)

    useEffect(() => {
        async function fetchProfile() {
            try {
                const res = await fetch("/api/user/profile")
                if (res.ok) {
                    const data = await res.json()
                    if (data.portfolioType) {
                        const normalized = data.portfolioType.toUpperCase().replace("VISAO", "VISÃO")
                        setClientProfile(normalized)
                        setHasDiagnosedProfile(true)
                        
                        // Default position aligned to profile if first load
                        if (normalized === "RESERVA") setRiskPosition(0)
                        else if (normalized === "ABRIGO") setRiskPosition(25)
                        else if (normalized === "RITMO") setRiskPosition(50)
                        else if (normalized === "VISÃO" || normalized === "VISAO") setRiskPosition(75)
                        else if (normalized === "OCEANO") setRiskPosition(100)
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
    const { from, to, factorFrom, factorTo } = getRiskInterval(riskPosition, basePortfolios)
    
    // Detecção de pontos oficiais da planilha com margem de tolerância
    const isOfficial = riskPosition <= 4 
        || (riskPosition >= 11 && riskPosition <= 14) 
        || (riskPosition >= 23 && riskPosition <= 27) 
        || (riskPosition >= 36 && riskPosition <= 39) 
        || (riskPosition >= 48 && riskPosition <= 52) 
        || (riskPosition >= 61 && riskPosition <= 64) 
        || (riskPosition >= 73 && riskPosition <= 77) 
        || (riskPosition >= 86 && riskPosition <= 89) 
        || riskPosition >= 98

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

    const formatPct = (val: number) => `${Math.round(val)}%`
    const formatDecimalPct = (val: number) => `${val.toFixed(1)}%`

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
                    icon: <CheckCircle size={18} className="text-[#1f674f] shrink-0" />,
                    color: "#1f674f",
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
                    icon: <AlertTriangle size={18} className="text-[#b45309] shrink-0" />,
                    color: "#b45309",
                    bg: "#fef3c7",
                    border: "#f59e0b",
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
                    icon: <CheckCircle size={18} className="text-[#1f674f] shrink-0" />,
                    color: "#1f674f",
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
                    bg: "#e9edf1",
                    border: "#123044",
                    title: "Alocação em Reserva (Abaixo do Perfil Abrigo)",
                    message: "Você está com alocação concentrada apenas em liquidez de curto prazo.",
                    recommendedRange: "23 – 27 (Abrigo)"
                }
            } else if (riskPosition <= 52) {
                return {
                    status: "warning",
                    badge: "Atenção: Acima do Perfil",
                    icon: <AlertTriangle size={18} className="text-[#b45309] shrink-0" />,
                    color: "#b45309",
                    bg: "#fef3c7",
                    border: "#f59e0b",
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
                    bg: "#e9edf1",
                    border: "#123044",
                    title: "Alocação Mais Defensiva que o seu Perfil (Ritmo)",
                    message: "Esta posição é mais conservadora do que seu diagnóstico na Jornada.",
                    recommendedRange: "48 – 52 (Ritmo)"
                }
            } else if (riskPosition <= 52) {
                return {
                    status: "aligned",
                    badge: "100% Alinhado ao Perfil",
                    icon: <CheckCircle size={18} className="text-[#1f674f] shrink-0" />,
                    color: "#1f674f",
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
                    icon: <AlertTriangle size={18} className="text-[#b45309] shrink-0" />,
                    color: "#b45309",
                    bg: "#fef3c7",
                    border: "#f59e0b",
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
                    bg: "#e9edf1",
                    border: "#123044",
                    title: "Alocação Conservadora para o seu Perfil (Visão)",
                    message: "Você está com alocação conservadora para a sua capacidade de absorver oscilações. Isso pode desacelerar o crescimento do seu patrimônio no longo prazo.",
                    recommendedRange: "73 – 77 (Visão)"
                }
            } else if (riskPosition <= 77) {
                return {
                    status: "aligned",
                    badge: "100% Alinhado ao Perfil",
                    icon: <CheckCircle size={18} className="text-[#1f674f] shrink-0" />,
                    color: "#1f674f",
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
                    icon: <AlertTriangle size={18} className="text-[#b45309] shrink-0" />,
                    color: "#b45309",
                    bg: "#fef3c7",
                    border: "#f59e0b",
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
                bg: "#e9edf1",
                border: "#123044",
                title: "Alocação Abaixo da sua Tolerância ao Risco (Oceano)",
                message: "Como investidor agressivo, alocações defensivas podem subutilizar seu horizonte longo e capacidade de suportar volatilidade para maximizar retornos.",
                recommendedRange: "98 – 100 (Oceano)"
            }
        } else {
            return {
                status: "aligned",
                badge: "100% Alinhado ao Perfil",
                icon: <CheckCircle size={18} className="text-[#1f674f] shrink-0" />,
                color: "#1f674f",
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
              <div class="ticker-tape-container" style="position: relative; z-index: 50; width: 100%; border-bottom: 1px solid #e4e0d7; background: #f6f4ef;">
                <script type="module" src="https://widgets.tradingview-widget.com/w/en/tv-ticker-tape.js"></script>
                <tv-ticker-tape symbols="FOREXCOM:SPXUSD,FOREXCOM:NSXUSD,FOREXCOM:DJI,FX:EURUSD,BITSTAMP:BTCUSD,BITSTAMP:ETHUSD,CMCMARKETS:GOLD"></tv-ticker-tape>
              </div>
              `
            }} />
            <div className="min-h-[calc(100vh-62px)] text-slate-900 font-sans p-6 md:p-8 animate-in fade-in slide-in-from-bottom-2 duration-300 bg-[#f6f4ef]">
            <style>{`
                .arvo-slider [role=slider] {
                    border-color: ${currentColor} !important;
                    background-color: ${currentColor} !important;
                    box-shadow: 0 0 10px ${currentColor}60;
                    transition: background-color 0.3s, border-color 0.3s, box-shadow 0.3s;
                }
                .arvo-slider .relative > div:first-child > div {
                    background-color: ${currentColor} !important;
                    transition: background-color 0.3s;
                }
            `}</style>
            
            <div className="max-w-6xl mx-auto space-y-6">
                
                <header className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-extralight tracking-tight text-[#123044] mb-2">Bússola ARVO de Carteiras</h1>
                        <p className="text-[#667085] text-sm max-w-2xl leading-relaxed">
                            A carteira parte de preservação (Abrigo), passa por equilíbrio (Ritmo), diversificação (Visão) 
                            e chega a crescimento global (Oceano). A Bússola está calibrada com o seu perfil diagnosticado na Jornada.
                        </p>
                    </div>
                    
                    {/* PERFIL DO CLIENTE BADGE */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#2b6e76]/30 rounded-2xl bg-[#e8f1ed] text-[#123044] text-xs font-semibold shadow-sm">
                            <Compass size={16} className="text-[#2b6e76]" />
                            <span>Seu Perfil: <strong>{clientProfile}</strong></span>
                        </div>
                        <Link href="/dashboard/jornada" className="text-[11px] font-bold text-[#2b6e76] hover:underline flex items-center gap-1">
                            Refazer Suitability na Jornada <ArrowRight size={12} />
                        </Link>
                    </div>
                </header>

                {/* FEEDBACK DINÂMICO DE ALINHAMENTO DO VELOCÍMETRO */}
                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 0.95, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 sm:p-4 rounded-2xl border shadow-xs gap-3"
                    style={{ backgroundColor: profileAlignment.bg, borderColor: profileAlignment.border }}
                >
                    <div className="flex items-center gap-3">
                        {profileAlignment.icon}
                        <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: profileAlignment.color }}>
                                {profileAlignment.title}
                            </div>
                            <div className="text-xs text-[#344054] mt-0.5 max-w-3xl leading-relaxed">
                                {profileAlignment.message}
                            </div>
                        </div>
                    </div>
                    <div className="shrink-0 text-left sm:text-right">
                        <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-white/90 shadow-sm border border-black/5" style={{ color: profileAlignment.color }}>
                            Faixa Ideal: {profileAlignment.recommendedRange}
                        </span>
                    </div>
                </motion.div>

                {/* COCKPIT HERO: Bússola + Gráfico */}
                <div className="grid lg:grid-cols-2 gap-4 sm:gap-6">
                    
                    {/* CONTROLES E MEDIDOR */}
                    <aside className="bg-[#fffdf8]/90 border border-[#e4e0d7] rounded-[24px] shadow-[0_20px_50px_rgba(23,33,43,0.05)] overflow-hidden flex flex-col">
                        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 border-b border-[#e4e0d7]/50">
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-[#667085] uppercase tracking-wider">Carteira Oficial ARVO</label>
                                    <span className="text-[10px] sm:text-[11px] font-bold text-[#1f674f] bg-[#e8f1ed] px-2.5 py-0.5 rounded-full border border-[#d6e5de]">
                                        {CARTEIRA_TRACKS.find(t => t.tier === tier && t.itype === itype)?.badge || "Geral Light - IG"}
                                    </span>
                                </div>
                                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-[#f0ece1] p-1 sm:p-1.5 rounded-2xl border border-[#e4e0d7]">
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
                                                className={`py-2 sm:py-2.5 px-1 sm:px-2 rounded-xl text-center transition-all duration-200 flex flex-col items-center justify-center min-h-[44px] active:scale-95 ${
                                                    isSelected 
                                                        ? "bg-white text-[#123044] font-extrabold shadow-sm border border-[#e4e0d7]" 
                                                        : "text-[#667085] hover:text-[#123044] font-semibold hover:bg-white/50"
                                                }`}
                                            >
                                                <span className="text-[11px] sm:text-xs font-extrabold leading-tight">{t.label}</span>
                                                <span className="text-[9px] sm:text-[10px] font-medium text-[#8d97a5] mt-0.5">{t.sublabel}</span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>

                            <div className="space-y-4 pt-1">
                                <div className="flex justify-between items-center">
                                    <label className="text-xs font-bold text-[#667085]">Nível de risco no Velocímetro</label>
                                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full" style={{ backgroundColor: profileAlignment.bg, color: profileAlignment.color }}>
                                        {profileAlignment.badge}
                                    </span>
                                </div>
                                <Slider 
                                    value={[riskPosition]} 
                                    min={0} max={100} step={1}
                                    onValueChange={v => setRiskPosition(v[0])}
                                    className="arvo-slider"
                                />
                                <div className="flex justify-between text-[11px] font-bold text-[#8d97a5] uppercase tracking-wider px-1">
                                    <span className={riskPosition <= 4 ? "text-[#123044] font-black" : ""}>Reserva</span>
                                    <span className={riskPosition >= 23 && riskPosition <= 27 ? "text-[#123044] font-black" : ""}>Abrigo</span>
                                    <span className={riskPosition >= 48 && riskPosition <= 52 ? "text-[#123044] font-black" : ""}>Ritmo</span>
                                    <span className={riskPosition >= 73 && riskPosition <= 77 ? "text-[#123044] font-black" : ""}>Visão</span>
                                    <span className={riskPosition >= 98 ? "text-[#123044] font-black" : ""}>Oceano</span>
                                </div>
                            </div>
                        </div>

                        {/* GAUGE SVG */}
                        <div className="relative h-[230px] flex items-center justify-center pt-4 pb-2">
                            <svg viewBox="0 0 400 240" className="w-[340px] h-full overflow-visible">
                                <defs>
                                    <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#9bcbb4" />
                                        <stop offset="25%" stopColor="#4fa080" />
                                        <stop offset="50%" stopColor="#368779" />
                                        <stop offset="75%" stopColor="#225868" />
                                        <stop offset="100%" stopColor="#123044" />
                                    </linearGradient>
                                </defs>
                                <path d="M 54 195 A 146 146 0 0 1 346 195" fill="none" stroke="#e4e0d7" strokeWidth="24" strokeLinecap="round" opacity="0.5"/>
                                <path d="M 54 195 A 146 146 0 0 1 346 195" fill="none" stroke="url(#gaugeGradient)" strokeWidth="24" strokeLinecap="round"/>
                                
                                {/* Radial White Ticks at 25% (Abrigo), 50% (Ritmo), 75% (Visão) */}
                                <line x1="105" y1="100" x2="88" y2="83" stroke="#fffdf8" strokeWidth="3" strokeLinecap="round"/>
                                <line x1="200" y1="61" x2="200" y2="37" stroke="#fffdf8" strokeWidth="3" strokeLinecap="round"/>
                                <line x1="295" y1="100" x2="312" y2="83" stroke="#fffdf8" strokeWidth="3" strokeLinecap="round"/>
                                
                                {/* High-Contrast Profile Labels - Placed cleanly OUTSIDE the arc stroke */}
                                <g fontSize="10.5" fontWeight="800" fill="#475467" letterSpacing="0.5">
                                    <text x="36" y="222" textAnchor="start">RESERVA</text>
                                    <text x="60" y="80" textAnchor="middle">ABRIGO</text>
                                    <text x="200" y="24" textAnchor="middle">RITMO</text>
                                    <text x="340" y="80" textAnchor="middle">VISÃO</text>
                                    <text x="364" y="222" textAnchor="end">OCEANO</text>
                                </g>
                                <g transform="translate(200, 195)">
                                    <g 
                                        className="needle"
                                        transform={`rotate(${needleAngle})`}
                                    >
                                        <circle cx="0" cy="0" r="118" fill="transparent" />
                                        <line x1="0" y1="0" x2="0" y2="-118" stroke="#123044" strokeWidth="5" strokeLinecap="round"/>
                                        <circle cx="0" cy="0" r="12" fill="#123044" style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.18))" }}/>
                                        <circle cx="0" cy="0" r="4" fill="#fffdf8"/>
                                    </g>
                                </g>
                            </svg>
                        </div>

                        <div className="text-center pb-6 flex-1 flex flex-col justify-end">
                            <div className="text-5xl font-extrabold tabular-nums tracking-tighter leading-none mb-2 text-[#123044]">
                                {riskPosition}
                            </div>
                            <div className="text-lg font-bold text-[#123044] flex justify-center items-center gap-2">
                                {currentName}
                                {!isOfficial && (
                                    <span className="px-2 py-0.5 rounded border border-[#e4e0d7] bg-white text-[9px] text-[#667085] uppercase tracking-widest font-extrabold">
                                        Simulação
                                    </span>
                                )}
                            </div>
                            <div className="text-xs text-[#667085] mt-1.5 px-6">{currentHeadline}</div>
                            {isOfficial && (
                                <div className="inline-flex mt-3 mx-auto px-3 py-1 rounded-full bg-[#e8f1ed] text-[#1f674f] text-[11px] font-bold">
                                    Carteira oficial ARVO
                                </div>
                            )}
                        </div>
                    </aside>

                    {/* GRÁFICO HISTÓRICO */}
                    <section className="bg-[#fffdf8]/90 border border-[#e4e0d7] rounded-[24px] p-6 shadow-[0_20px_50px_rgba(23,33,43,0.05)] overflow-hidden flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                            <div>
                                <h2 className="text-lg font-bold text-[#123044]">Histórico Real de Desempenho ({effectiveMonths} meses)</h2>
                                <p className="text-xs text-[#667085] mt-0.5">Evolução real de <strong>R$ 10.000</strong> com base no histórico dos fundos que compõem a carteira atual versus CDI.</p>
                            </div>
                            <div className="inline-flex items-center gap-1 bg-[#f0ece1] p-1 rounded-xl border border-[#e4e0d7] self-start sm:self-auto shrink-0">
                                {([
                                    { value: 12 as const, label: "12m" },
                                    { value: 24 as const, label: "24m" },
                                    { value: 36 as const, label: "36m" },
                                    { value: "max" as const, label: `Máx (${maxHistoryMonths}m)` },
                                ]).map((opt) => (
                                    <button
                                        key={String(opt.value)}
                                        type="button"
                                        onClick={() => setTimeHorizon(opt.value)}
                                        className={`px-2.5 sm:px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                                            timeHorizon === opt.value
                                                ? "bg-white text-[#123044] shadow-xs"
                                                : "text-[#667085] hover:text-[#123044]"
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        
                        <div className="flex flex-wrap gap-4 my-4 p-4 bg-white border border-[#e4e0d7] rounded-2xl">
                            <div>
                                <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">Retorno Anual</div>
                                <div className="text-xl font-extrabold tabular-nums text-[#123044] mt-1">{realAnual.toFixed(1)}%</div>
                            </div>
                            <div className="w-px bg-[#e4e0d7] hidden md:block"></div>
                            <div>
                                <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">Média Mensal</div>
                                <div className="text-xl font-extrabold tabular-nums text-[#123044] mt-1">{realMes.toFixed(2)}%</div>
                            </div>
                            <div className="w-px bg-[#e4e0d7] hidden md:block"></div>
                            <div>
                                <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">% do CDI</div>
                                <div className="text-xl font-extrabold tabular-nums text-[#1f674f] mt-1">{pctCdi.toFixed(0)}%</div>
                            </div>
                        </div>

                        <div className="w-full mt-2">
                            <ResponsiveContainer width="100%" height={260}>
                                <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e0d7" />
                                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#8d97a5' }} tickLine={false} axisLine={false} minTickGap={effectiveMonths <= 12 ? 15 : 30} />
                                    <YAxis tickFormatter={(val) => `R$ ${(val/1000).toFixed(1)}k`} tick={{ fontSize: 10, fill: '#8d97a5' }} tickLine={false} axisLine={false} domain={['dataMin - 500', 'auto']} />
                                    <Tooltip 
                                        formatter={(value) => [`R$ ${Number(value).toLocaleString('pt-BR')}`, '']}
                                        labelFormatter={(label) => label}
                                        contentStyle={{ borderRadius: '12px', border: '1px solid #e4e0d7', boxShadow: '0 10px 20px rgba(0,0,0,0.05)', backgroundColor: '#fffdf8' }}
                                        labelStyle={{ color: '#123044', fontWeight: 'bold', marginBottom: '4px' }}
                                    />
                                    <Line type="monotone" name="portfolio" dataKey="portfolio" stroke={currentColor} strokeWidth={3} dot={false} activeDot={{ r: 6, fill: currentColor }} />
                                    <Line type="monotone" name="cdi" dataKey="cdi" stroke="#8d97a5" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </section>
                </div>

                {/* MÉTRICAS INFERIORES */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="border border-[#e4e0d7] rounded-2xl p-4 bg-white shadow-sm">
                        <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">Ativos</div>
                        <div className="text-2xl font-extrabold text-[#123044] mt-1">{activeAssets.length}</div>
                        <div className="text-[11px] text-[#667085] mt-0.5">na carteira</div>
                    </div>
                    <div className="border border-[#e4e0d7] rounded-2xl p-4 bg-white shadow-sm">
                        <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">Caixa/Selic</div>
                        <div className="text-2xl font-extrabold text-[#123044] mt-1">{formatPct(cashTotal)}</div>
                        <div className="text-[11px] text-[#667085] mt-0.5">liquidez e defesa</div>
                    </div>
                    <div className="border border-[#e4e0d7] rounded-2xl p-4 bg-white shadow-sm">
                        <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">Retorno Anual (a.a.)</div>
                        <div className="text-2xl font-extrabold text-[#123044] mt-1">{formatDecimalPct(realAnual)}</div>
                        <div className="text-[11px] text-[#667085] mt-0.5">histórico {effectiveMonths} meses</div>
                    </div>
                    <div className="border border-[#e4e0d7] rounded-2xl p-4 bg-white shadow-sm">
                        <div className="text-[10px] font-bold text-[#667085] uppercase tracking-wider">Volatilidade (Risco)</div>
                        <div className="text-2xl font-extrabold text-[#123044] mt-1">{formatDecimalPct(calculatedVolatility)}</div>
                        <div className="text-[11px] text-[#667085] mt-0.5">desvio anualizado</div>
                    </div>
                </div>

                {/* COMPOSIÇÃO E DESCRIÇÃO */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <section className="lg:col-span-4 bg-[#fffdf8]/90 border border-[#e4e0d7] rounded-[24px] p-6 shadow-sm min-w-0">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-lg font-bold text-[#123044]">Composição por classe</h2>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1f674f] bg-[#e8f1ed] px-2.5 py-1 rounded-full border border-[#d6e5de]">4 Classes</span>
                        </div>
                        <div className="space-y-4">
                            {sortedClasses.map(([cls, val]) => {
                                const gradient = 
                                    cls.includes("Renda Fixa") ? "from-[#1f674f] to-[#4fa080]" :
                                    cls.includes("Multimercado") ? "from-[#d97706] to-[#fbbf24]" :
                                    cls.includes("Ações Brasil") ? "from-[#123044] to-[#2b6e76]" :
                                    "from-[#4338ca] to-[#6366f1]"

                                return (
                                    <div key={cls} className="flex items-center gap-3 text-sm">
                                        <div className="w-36 flex-shrink-0 font-bold text-[#123044] text-xs sm:text-sm">{cls}</div>
                                        <div className="flex-1 h-3 bg-[#f0ece1] rounded-full overflow-hidden">
                                            <div 
                                                className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-all duration-300`} 
                                                style={{ width: `${val}%` }}
                                            />
                                        </div>
                                        <div className="w-10 text-right font-extrabold text-[#123044] text-xs sm:text-sm">{formatPct(val)}</div>
                                    </div>
                                )
                            })}
                        </div>
                    </section>

                    <section className="lg:col-span-8 bg-[#fffdf8]/90 border border-[#e4e0d7] rounded-[24px] p-6 shadow-sm min-w-0 flex flex-col">
                        <div className="bg-gradient-to-br from-[#fffdf8] to-[#edf5f2] border border-[#e4e0d7] rounded-2xl p-5 mb-6">
                            <p className="text-sm text-[#475467] leading-relaxed">
                                {isOfficial ? (
                                    <>Este é um ponto oficial da metodologia ARVO: <strong>{currentName}</strong>. </>
                                ) : (
                                    <>Você está simulando uma alocação combinada entre <strong>{from.name}</strong> e <strong>{to.name}</strong>. </>
                                )}
                                Neste nível, a carteira mantém {formatPct(cashTotal)} em caixa para liquidez, 
                                buscando a diversificação através das outras classes na proporção indicada.
                            </p>
                        </div>
                        
                        <h2 className="text-lg font-bold text-[#123044] mb-4">Ativos na carteira</h2>
                        
                        {/* Mobile List (< sm) - Ativo e % */}
                        <div className="block sm:hidden divide-y divide-[#efebe2] border border-[#e4e0d7] rounded-2xl bg-white shadow-xs overflow-hidden">
                            {activeAssets.map((asset) => (
                                <div key={asset.assetName} className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#fbfaf8] transition-colors">
                                    <div className="min-w-0 flex-1">
                                        <div className="font-bold text-[#123044] text-[13.5px] leading-snug break-words">
                                            {asset.assetName}
                                        </div>
                                        <div className="text-[11px] text-[#667085] mt-0.5 font-medium">
                                            {asset.assetClass}
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <span className="inline-flex items-center justify-center min-w-[54px] px-2.5 py-1.5 rounded-lg bg-[#e8f1ed] text-[#1f674f] text-xs font-black shadow-2xs">
                                            {formatPct(asset.applicableWeight)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Desktop / Tablet Table (>= sm) */}
                        <div className="hidden sm:block overflow-x-auto w-full border border-[#e4e0d7] rounded-2xl bg-white shadow-xs">
                            <table className="w-full min-w-[540px] text-left text-sm">
                                <thead>
                                    <tr className="border-b border-[#e4e0d7] bg-[#faf8f2]">
                                        <th className="py-3.5 pl-4 pr-3 text-[10px] font-extrabold text-[#667085] uppercase tracking-widest">Ativo</th>
                                        <th className="py-3.5 px-3 text-[10px] font-extrabold text-[#667085] uppercase tracking-widest">Classe</th>
                                        <th className="py-3.5 px-3 text-[10px] font-extrabold text-[#667085] uppercase tracking-widest">Gestora</th>
                                        <th className="py-3.5 pr-4 pl-3 text-[10px] font-extrabold text-[#667085] uppercase tracking-widest text-right">Peso</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#efebe2]">
                                    {activeAssets.map((asset) => (
                                        <tr key={asset.assetName} className="hover:bg-[#fbfaf8] transition-colors">
                                            <td className="py-3.5 pl-4 pr-3 font-bold text-[#123044] text-xs sm:text-sm">{asset.assetName}</td>
                                            <td className="py-3.5 px-3">
                                                <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                                                    asset.assetClass.includes("Caixa") || asset.assetClass.includes("Selic") 
                                                        ? "bg-[#e8f1ed] text-[#1f674f]" 
                                                        : asset.assetClass.includes("Crédito") || asset.assetClass.includes("Infraestrutura") || asset.assetClass.includes("Pré") || asset.assetClass.includes("FIDC")
                                                        ? "bg-[#eef3f5] text-[#24485b]"
                                                        : asset.assetClass.includes("Multimercado")
                                                        ? "bg-[#fef3c7] text-[#92400e]"
                                                        : "bg-[#e0e7ff] text-[#3730a3]"
                                                }`}>
                                                    {asset.assetClass}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-3 font-semibold text-[#475467] text-xs sm:text-sm whitespace-nowrap">{asset.manager || "-"}</td>
                                            <td className="py-3.5 pr-4 pl-3 font-black text-[#123044] text-xs sm:text-sm text-right whitespace-nowrap">{formatPct(asset.applicableWeight)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>

                <div dangerouslySetInnerHTML={{ __html: '<!-- TradingView Ticker Widget -->' }} />
            </div>
        </div>
        </>
    )
}
