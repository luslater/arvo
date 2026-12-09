import { RECOMMENDED_PORTFOLIOS } from "@/data/portfoliosData"
import { ASSET_CLASS_BY_NAME } from "@/data/assetClasses"

export type PortfolioType = "ABRIGO" | "RITMO" | "VISÃO" | "OCEANO"

export type FundAllocation = {
    name: string
    category: string
    type: string
    percentage: number
}

const PERFIL_BY_TYPE: Record<PortfolioType, string> = {
    ABRIGO: "Abrigo",
    RITMO: "Ritmo",
    "VISÃO": "Visão",
    OCEANO: "Oceano",
}

// Carteiras recomendadas ARVO (Investidor Geral, acima de R$ 100 mil),
// derivadas da mesma base das Carteiras Recomendadas (Planilha Oficial / dez. 2026).
function buildAllocations(perfil: string): FundAllocation[] {
    const p = RECOMMENDED_PORTFOLIOS.find(
        r => r.itype === "Geral" && r.tier === "Normal" && r.perfil === perfil
    )
    if (!p) return []
    return Object.entries(p.weights)
        .map(([name, weight]) => {
            const classe = ASSET_CLASS_BY_NAME[name] || "Outros"
            return {
                name,
                category: classe,
                type: classe,
                percentage: parseFloat((weight * 100).toFixed(2)),
            }
        })
        .sort((a, b) => b.percentage - a.percentage)
}

export const PORTFOLIO_ALLOCATIONS: Record<PortfolioType, FundAllocation[]> = {
    ABRIGO: buildAllocations(PERFIL_BY_TYPE.ABRIGO),
    RITMO: buildAllocations(PERFIL_BY_TYPE.RITMO),
    "VISÃO": buildAllocations(PERFIL_BY_TYPE["VISÃO"]),
    OCEANO: buildAllocations(PERFIL_BY_TYPE.OCEANO),
}


export function getTotalsByType(portfolio: PortfolioType) {
    const funds = PORTFOLIO_ALLOCATIONS[portfolio]
    const totals: Record<string, number> = {}

    funds.forEach(fund => {
        if (!totals[fund.type]) {
            totals[fund.type] = 0
        }
        totals[fund.type] += fund.percentage
    })

    return totals
}
