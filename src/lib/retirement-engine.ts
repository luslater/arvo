/**
 * Motor único de cálculo da Calculadora de Aposentadoria Unificada (Base + Plano) — ARVO.
 * Reutilizado pela tela /dashboard/aposentadoria, Marco 4 da Jornada e PDF da Fase 5.
 *
 * Referência: plano-mestre-antigravity-arvo.md (seção 7.4) e arvo-aposentadoria-unificada.html.
 */

import { HISTORICAL_DATA } from "@/data/historicalData"
import { RECOMMENDED_PORTFOLIOS } from "@/data/portfoliosData"

export type RetirementPortfolioName = "Abrigo" | "Ritmo" | "Visão" | "Oceano"
export type RetirementMode = "preservar" | "consumir"
export type WithdrawalMode = "classica" | "carteira" | "outra"

export interface RetirementPortfolioOption {
    name: RetirementPortfolioName
    historical36m: number // % a.a. (ex.: 13.9)
    color: string
}

export interface RetirementInput {
    idadeAtual: number
    idadeAposentadoria: number
    patrimonioInicial: number
    rendaBase: number
    prazoBaseMeses: number
    modo: RetirementMode
    idadeLimite: number
    retirada: WithdrawalMode
    retiradaOutra: number // % a.a. (ex.: 3.5)
    rendaDesejada: number
    aporteMensal: number
    carteira: RetirementPortfolioName
    usarTaxaPropria: boolean
    taxaPropria: number // % a.a. real (ex.: 4.0)
    desagio: number // pp (ex.: 3.0)
    inflacao: number // % a.a. (ex.: 4.5)
}

export interface RetirementSimulation {
    ra: number // retorno real anual em decimal (ex.: 0.059952)
    r: number // taxa real mensal equivalente em decimal
    swr: number // taxa de retirada anual efetiva em decimal
    nominalAnnual: number // retorno nominal anual equivalente em decimal
    N: number // meses até a aposentadoria
    CB: number // capital necessário para a base (reais de hoje)
    CD: number // capital necessário para o plano (reais de hoje)
    mB: number // primeiro mês (0..N) em que P(m) >= reqB(m), ou -1 se não garante até aposentar
    mD: number // primeiro mês (0..N) em que P(m) >= reqD(m), ou -1
    mD2: number // se mD < 0, primeiro mês (N..N+480) em que P(m) >= CD, ou -1
    pvB: number // valor presente à vista necessário hoje para a base
    Me: number // prazo efetivo de aporte da base = min(prazoBaseMeses, N)
    apB: number // aporte mensal necessário para a base em Me meses (0 se prazoBaseMeses === 0 ou já coberto)
    totalAporteBase: number // apB * Me
    vista: number // quanto falta hoje à vista = max(0, pvB - P0)
    apD: number // aporte mensal necessário para atingir o plano completo em N meses
    PN: number // patrimônio projetado na aposentadoria (reais de hoje)
    rendaN: number // renda mensal projetada na aposentadoria (reais de hoje)
    nominalFactor: number // (1 + inflacao)^(idadeAposentadoria - idadeAtual)
    patrimonioProjetado: (m: number) => number
    minimoBase: (m: number) => number
    minimoPlano: (m: number) => number
}

export const PORTFOLIO_COLORS: Record<RetirementPortfolioName, string> = {
    Abrigo: "#BFA075",
    Ritmo: "#4FA080",
    "Visão": "#123044",
    Oceano: "#2B6E76",
}

export const DEFAULT_RETIREMENT_INPUT: RetirementInput = {
    idadeAtual: 32,
    idadeAposentadoria: 60,
    patrimonioInicial: 150000,
    rendaBase: 10000,
    prazoBaseMeses: 60,
    modo: "preservar",
    idadeLimite: 90,
    retirada: "classica",
    retiradaOutra: 3.5,
    rendaDesejada: 25000,
    aporteMensal: 4000,
    carteira: "Ritmo",
    usarTaxaPropria: false,
    taxaPropria: 4.0,
    desagio: 3.0,
    inflacao: 4.5,
}

/**
 * Calcula o retorno anualizado real de 36 meses das 4 carteiras ARVO (Investidor Geral)
 * diretamente a partir da Planilha Oficial (HISTORICAL_DATA + RECOMMENDED_PORTFOLIOS).
 */
export function getArvoPortfolios36m(
    itype: "Geral" | "IQ" = "Geral",
    tier: "Normal" | "Light" = "Normal"
): RetirementPortfolioOption[] {
    const names: RetirementPortfolioName[] = ["Abrigo", "Ritmo", "Visão", "Oceano"]
    const totalMonths = HISTORICAL_DATA.months.length
    const windowMonths = Math.min(36, totalMonths)
    const startIdx = totalMonths - windowMonths

    return names.map((name) => {
        const p = RECOMMENDED_PORTFOLIOS.find(
            (x) => x.itype === itype && x.tier === tier && x.perfil === name
        )
        let prod = 1
        if (p) {
            for (let m = startIdx; m < totalMonths; m++) {
                let mRet = 0
                for (const [assetName, weight] of Object.entries(p.weights)) {
                    const fund = HISTORICAL_DATA.funds.find((f) => f.name === assetName)
                    if (fund && typeof fund.values[m] === "number") {
                        mRet += weight * fund.values[m]
                    }
                }
                prod *= 1 + mRet
            }
        }
        const annualPct = (Math.pow(prod, 12 / windowMonths) - 1) * 100
        return {
            name,
            historical36m: Number(annualPct.toFixed(1)),
            color: PORTFOLIO_COLORS[name],
        }
    })
}

export function normalizePortfolioName(raw?: string | null): RetirementPortfolioName {
    const s = (raw || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    if (s.includes("ABRIGO")) return "Abrigo"
    if (s.includes("OCEANO")) return "Oceano"
    if (s.includes("VISAO") || s.includes("VANGUARDA")) return "Visão"
    return "Ritmo"
}

/**
 * Retorno real anual da carteira:
 * ra = (1 + histórico) / (1 + inflação) - 1 - deságio
 */
export function calcRealReturn(histPct: number, inflacaoPct: number, desagioPp: number): number {
    return (1 + histPct / 100) / (1 + inflacaoPct / 100) - 1 - desagioPp / 100
}

export function validateRetirementInput(
    input: RetirementInput,
    portfolios?: RetirementPortfolioOption[],
    overrideHistPct?: number
): { errors: string[]; ra: number } {
    const errs: string[] = []
    if (!(input.idadeAtual >= 18 && input.idadeAtual < 90)) {
        errs.push("Informe uma idade atual entre 18 e 89 anos.")
    } else if (!(input.idadeAposentadoria > input.idadeAtual)) {
        errs.push("A idade de aposentadoria precisa ser maior que a idade atual.")
    }
    if (!(input.patrimonioInicial >= 0)) {
        errs.push("O patrimônio investido precisa ser igual ou maior que zero.")
    }
    if (!(input.rendaBase > 0)) {
        errs.push("Informe a renda da aposentadoria base.")
    }
    if (input.rendaDesejada < input.rendaBase) {
        errs.push("A renda do plano precisa ser igual ou maior que a renda base.")
    }
    if (!(input.aporteMensal >= 0)) {
        errs.push("O aporte mensal precisa ser igual ou maior que zero.")
    }
    if (input.modo === "consumir" && !(input.idadeLimite > input.idadeAposentadoria)) {
        errs.push("A idade limite precisa ser maior que a idade de aposentadoria.")
    }
    if (
        input.modo === "preservar" &&
        input.retirada === "outra" &&
        !(input.retiradaOutra > 0 && input.retiradaOutra <= 15)
    ) {
        errs.push("Informe uma taxa de retirada entre 0,1% e 15% a.a.")
    }
    if (!(input.inflacao >= 0 && input.inflacao < 30)) {
        errs.push("Informe uma inflação média entre 0% e 30% a.a.")
    }

    const list = portfolios ?? getArvoPortfolios36m()
    const selected = list.find((c) => c.name === input.carteira) ?? list[1]
    const histPct = overrideHistPct ?? selected.historical36m
    const ra = input.usarTaxaPropria
        ? input.taxaPropria / 100
        : calcRealReturn(histPct, input.inflacao, input.desagio)

    if (!errs.length && !(ra > 0 && ra < 0.2)) {
        errs.push("O ganho real líquido precisa ficar entre 0,1% e 19,9% a.a.")
    }

    return { errors: errs, ra }
}

/**
 * Motor matemático puro — reproduz arvo-aposentadoria-unificada.html e tabela 7.4 ao centavo.
 */
export function simulateRetirement(ra: number, input: RetirementInput): RetirementSimulation {
    const r = Math.pow(1 + ra, 1 / 12) - 1
    const N = Math.max(1, Math.round((input.idadeAposentadoria - input.idadeAtual) * 12))
    const g = (m: number) => Math.pow(1 + r, m)

    const swr =
        input.retirada === "classica"
            ? 0.04
            : input.retirada === "carteira"
                ? ra
                : input.retiradaOutra / 100

    const nC = Math.max(1, Math.round((input.idadeLimite - input.idadeAposentadoria) * 12))

    const cap = (R: number) =>
        input.modo === "preservar"
            ? (R * 12) / swr
            : (R * (1 - Math.pow(1 + r, -nC))) / r

    const renda = (C: number) =>
        input.modo === "preservar"
            ? (C * swr) / 12
            : (C * r) / (1 - Math.pow(1 + r, -nC))

    const CB = cap(input.rendaBase)
    const CD = cap(input.rendaDesejada)

    const patrimonioProjetado = (m: number) =>
        input.patrimonioInicial * g(m) + (input.aporteMensal * (g(m) - 1)) / r
    const minimoBase = (m: number) => CB / g(N - m)
    const minimoPlano = (m: number) => CD / g(N - m)

    const findFirst = (predicate: (m: number) => boolean) => {
        for (let m = 0; m <= N; m++) {
            if (predicate(m)) return m
        }
        return -1
    }

    const mB = findFirst((m) => patrimonioProjetado(m) >= minimoBase(m))
    const mD = findFirst((m) => patrimonioProjetado(m) >= minimoPlano(m))

    let mD2 = -1
    if (mD < 0) {
        for (let m = N; m <= N + 480; m++) {
            if (patrimonioProjetado(m) >= CD) {
                mD2 = m
                break
            }
        }
    }

    const pvB = minimoBase(0)
    const MB = Math.max(0, Math.round(input.prazoBaseMeses))
    const Me = Math.min(MB, N)
    const apB =
        MB === 0 || Me === 0
            ? 0
            : Math.max(0, (minimoBase(Me) - input.patrimonioInicial * g(Me)) / ((g(Me) - 1) / r))
    const vista = Math.max(0, pvB - input.patrimonioInicial)
    const apD = Math.max(0, (CD - input.patrimonioInicial * g(N)) / ((g(N) - 1) / r))
    const PN = patrimonioProjetado(N)
    const inf = input.inflacao / 100
    const years = input.idadeAposentadoria - input.idadeAtual
    const nominalFactor = Math.pow(1 + inf, years)
    const nominalAnnual = (1 + ra) * (1 + inf) - 1

    return {
        ra,
        r,
        swr,
        nominalAnnual,
        N,
        CB,
        CD,
        mB,
        mD,
        mD2,
        pvB,
        Me,
        apB,
        totalAporteBase: apB * Me,
        vista,
        apD,
        PN,
        rendaN: renda(PN),
        nominalFactor,
        patrimonioProjetado,
        minimoBase,
        minimoPlano,
    }
}

/**
 * Formatações auxiliares coerentes com o protótipo da calculadora unificada e o PDF.
 */
export function formatMil(v: number): string {
    const safe = Number.isFinite(v) ? v : 0
    if (Math.abs(safe) >= 1e6) {
        return "R$ " + (safe / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " mi"
    }
    if (Math.abs(safe) >= 1e3) {
        return "R$ " + Math.round(safe / 1e3).toLocaleString("pt-BR") + " mil"
    }
    return "R$ " + Math.round(safe).toLocaleString("pt-BR")
}

export function formatTempoMeses(totalMeses: number): string {
    const m = Math.max(0, Math.round(totalMeses))
    const a = Math.floor(m / 12)
    const r = m % 12
    const parts: string[] = []
    if (a > 0) parts.push(`${a} ${a === 1 ? "ano" : "anos"}`)
    if (r > 0) parts.push(`${r} ${r === 1 ? "mês" : "meses"}`)
    return parts.join(" e ") || "0 meses"
}

const SHORT_MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

export function formatMonthOffset(monthsFromBase: number, baseDate: Date = new Date()): string {
    const baseTotal = baseDate.getFullYear() * 12 + baseDate.getMonth()
    const target = baseTotal + Math.max(0, Math.round(monthsFromBase))
    return `${SHORT_MONTHS[target % 12]}/${Math.floor(target / 12)}`
}

/**
 * Migra dados legados salvos nas duas telas antigas (FinancialPlan + Profile.jornadaData)
 * para o formato único RetirementInput (§7.2 e §7.6).
 */
export function migrateLegacyRetirement(
    savedAposentadoria: Partial<RetirementInput> | null | undefined,
    financialPlan: {
        desiredLifestyleCost?: number | null
        monthlyContribution?: number | null
        investmentPeriod?: number | null
        expectedReturn?: number | null
        currentCapital?: number | null
    } | null | undefined,
    jornadaData: Record<string, any> | null | undefined,
    portfolioType?: string | null
): RetirementInput {
    const parseCur = (v: any): number => {
        if (typeof v === "number" && Number.isFinite(v)) return v
        if (typeof v !== "string") return 0
        const clean = v.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")
        const n = Number(clean)
        return Number.isFinite(n) ? n : 0
    }

    const base: RetirementInput = {
        ...DEFAULT_RETIREMENT_INPUT,
        carteira: normalizePortfolioName(portfolioType),
    }

    // Se já existe registro unificado salvo, prioriza ele
    if (savedAposentadoria && typeof savedAposentadoria === "object" && savedAposentadoria.idadeAtual) {
        return {
            ...base,
            ...savedAposentadoria,
            carteira: normalizePortfolioName(savedAposentadoria.carteira ?? base.carteira),
        }
    }

    // Migração dos dados legados (Jornada Marco 4 + FinancialPlan)
    const jIdade = Number(jornadaData?.idadeAtual)
    const jApos = Number(jornadaData?.idadeAposentadoria)
    const jRenda = parseCur(jornadaData?.rendaDesejada)
    const jPatrimonio = parseCur(jornadaData?.patrimonioInvestido) || parseCur(jornadaData?.patrimonioAtual)
    const jAporte = parseCur(jornadaData?.aporteMensal)

    if (jIdade >= 18 && jIdade < 90) base.idadeAtual = Math.round(jIdade)
    if (jApos > base.idadeAtual && jApos <= 100) {
        base.idadeAposentadoria = Math.round(jApos)
    } else if (financialPlan?.investmentPeriod && financialPlan.investmentPeriod > 0) {
        base.idadeAposentadoria = Math.min(95, base.idadeAtual + Math.round(financialPlan.investmentPeriod))
    }

    if (typeof financialPlan?.currentCapital === "number" && financialPlan.currentCapital >= 0) {
        base.patrimonioInicial = Math.round(financialPlan.currentCapital)
    } else if (jPatrimonio > 0) {
        base.patrimonioInicial = Math.round(jPatrimonio)
    }

    if (typeof financialPlan?.monthlyContribution === "number" && financialPlan.monthlyContribution >= 0) {
        base.aporteMensal = Math.round(financialPlan.monthlyContribution)
    } else if (jAporte > 0) {
        base.aporteMensal = Math.round(jAporte)
    }

    const desired =
        (typeof financialPlan?.desiredLifestyleCost === "number" && financialPlan.desiredLifestyleCost > 0
            ? Math.round(financialPlan.desiredLifestyleCost)
            : jRenda > 0
                ? Math.round(jRenda)
                : 0)

    if (desired > 0) {
        base.rendaDesejada = desired
        // Garante rendaBase <= rendaDesejada (padrão: 40% da desejada ou R$ 10.000, o menor)
        base.rendaBase = Math.max(1000, Math.min(desired, Math.round((desired * 0.4) / 500) * 500 || desired))
    }

    return base
}
