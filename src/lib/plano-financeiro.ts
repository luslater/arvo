/**
 * Motor de dados, snapshot e regras do Planejamento Financeiro Completo em PDF (Fase 5 — ARVO).
 * Referência: plano-mestre-antigravity-arvo.md (seção 8).
 *
 * Princípio central (§8.5): não reescrever fórmulas. Reaproveita diretamente
 * `src/lib/retirement-engine.ts`, `src/data/portfoliosData.ts`, `src/data/assetClasses.ts`
 * e `src/lib/jornada-sync.ts` para que todos os números batam com as telas da plataforma.
 */

import crypto from "crypto"
import { prisma } from "@/lib/prisma"
import {
    getArvoPortfolios36m,
    calcRealReturn,
    simulateRetirement,
    migrateLegacyRetirement,
    type RetirementInput,
    type RetirementPortfolioName,
    type RetirementSimulation,
} from "@/lib/retirement-engine"
import { RECOMMENDED_PORTFOLIOS } from "@/data/portfoliosData"
import { ASSET_CLASS_BY_NAME } from "@/data/assetClasses"
import { HISTORICAL_DATA } from "@/data/historicalData"

function resolveAssetMetadata(assetName: string): { gestora: string; classe: string } {
    const fund = HISTORICAL_DATA.funds.find((f) => f.name === assetName) as
        | { name: string; gestora?: string; classe?: string }
        | undefined
    const classe = ASSET_CLASS_BY_NAME[assetName] || fund?.classe || "Renda Fixa"
    const gestora = fund?.gestora || assetName.split(" ")[0] || "ARVO"
    return { gestora, classe }
}
import { parseCurrency } from "@/lib/jornada-sync"
import { calculateInvestorProfile } from "@/lib/profile-calculator"
import { brl, pct } from "@/lib/format"

export type Linha<T extends any[]> = T

export type PlanoStatus = "rascunho" | "em_revisao" | "publicado"

export interface PlanoFinanceiroPayload {
    documento: {
        titulo: string
        versao: number
        dataBase: string // YYYY-MM-DD
        proximaRevisao: string // DD/MM/AAAA
        exemplo?: boolean
    }
    planejador: {
        nome: string
        certificacao: string
        empresa: string
        contato: string
    }
    cliente: {
        nome: string
        idade: number
        profissao: string
        vinculo: string
        estadoCivil: string
        regimeBens: string
        uf: string
        dependentes: { nome: string; parentesco: string; idade: number }[]
    }
    jornada: {
        marcosConcluidos: number
        suitability: string
    }
    raioX: {
        entradas: Linha<[string, number]>[]
        gastos: Linha<[string, number]>[]
        inflacaoPessoal: number // % a.a.
        ipca: number // % a.a.
        reserva: { atual: number; onde: string; mesesMeta: 6 | 12 }
        dividas: Linha<[nome: string, saldo: number, parcela: number, custo: string, termino: string]>[]
    }
    protecao: {
        linhas: Linha<[risco: string, necessario: number, existente: number, observacao: string]>[]
        saude: string
    }
    metas: {
        nome: string
        ano: number
        valor: number
        carteira: RetirementPortfolioName
    }[]
    distribuicaoAportes: Linha<[destino: string, valorMensal: number]>[]
    aposentadoria: {
        idadeAposentadoria: number
        rendaBase: number
        rendaDesejada: number
        prazoBaseMeses: number
        modo: "preservar" | "consumir"
        idadeLimite?: number
        retirada: "classica" | "carteira" | "outra"
        retiradaOutra?: number
        carteira: string
        usarTaxaPropria?: boolean
        taxaPropria?: number
        desagio: number
        inflacao: number
        patrimonioInicial?: number
        aporteMensal?: number
    }
    carteirasArvo: { n: string; h: number }[]
    bussola: {
        familia: string
        perfil: string
        descricao: string
        volatilidade: string
        historico: string
        classes: Linha<[classe: string, pesoAlvo: number, cor: string]>[]
        ativos: Linha<[ativo: string, classe: string, gestora: string, peso: number]>[]
    }
    carteiras: {
        nome: string
        instituicao: string
        ativos: Linha<[ativo: string, classe: string, valor: number]>[]
    }[]
    fiscal: {
        declaracao: "Completa" | "Simplificada"
        rendaTributavelAnual: number
        pgblAtual: number
        aliquotaMarginal: number // % (ex.: 27.5)
        isentos: string[]
        societario: string
    }
    legado: {
        imoveis: Linha<[bem: string, valor: number, divida: number]>[]
        aliquotaItcmd: number // % (ex.: 8)
        custosInventario: number // % (ex.: 5)
        vgblForaInventario: number
        checklist: Linha<[item: string, feito: boolean]>[]
    }
    recomendacoes: Record<"m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "carteira", string[]>
    acoes: Linha<[prioridade: "Alta" | "Média" | "Baixa", acao: string, prazo: string, responsavel: string]>[]
}

export interface PlanoChecklistItem {
    id: "marcos" | "bussola" | "carteira" | "aposentadoria"
    label: string
    detail: string
    done: boolean
    href: string
    linkLabel: string
}

export interface PlanoChecklist {
    items: PlanoChecklistItem[]
    completedCount: number
    totalCount: number
    ready: boolean
}

export const CLASS_PALETTE: Record<string, string> = {
    "Renda Fixa": "#123044",
    "Crédito & Inflação": "#2B6E76",
    "Multimercado": "#4FA080",
    "Ações Brasil": "#7FA9AE",
    "Internacional": "#BFA075",
    "Caixa": "#C9D6D8",
}

export const CLASS_ORDER = [
    "Renda Fixa",
    "Crédito & Inflação",
    "Multimercado",
    "Ações Brasil",
    "Internacional",
    "Caixa",
] as const

/** Normaliza qualquer nome de classe (planilha, ativo manual ou Bússola) para uma das 6 classes canônicas (§6.5). */
export function canonicalizeAssetClass(raw?: string | null): string {
    const s = String(raw || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()

    if (!s) return "Renda Fixa"
    if (s.includes("selic") || s.includes("caixa") || s.includes("liquidez") || s.includes("simples")) {
        return "Caixa"
    }
    if (
        s.includes("internacional") ||
        s.includes("dolar") ||
        s.includes("exterior") ||
        s.includes("global") ||
        s.includes("ivvb") ||
        s.includes("wrld") ||
        s.includes("nasd")
    ) {
        return "Internacional"
    }
    if (s.includes("acao") || s.includes("acoes") || s.includes("renda variavel") || s.includes("fii") || s.includes("imobiliario")) {
        return "Ações Brasil"
    }
    if (s.includes("multimercado") || s.includes("long bias")) {
        return "Multimercado"
    }
    if (
        s.includes("ipca") ||
        s.includes("inflacao") ||
        s.includes("maior risco") ||
        s.includes("incentiv") ||
        s.includes("infra") ||
        s.includes("credito")
    ) {
        return "Crédito & Inflação"
    }
    return "Renda Fixa"
}

export interface PlanoDerivedMetrics {
    // Raio-X
    totalEntradas: number
    totalGastos: number
    sobraMensal: number
    taxaPoupanca: number
    reservaMeta: number
    reservaFalta: number
    reservaMesesAtuais: number
    totalDividasSaldo: number
    totalDividasParcela: number
    // Proteção
    protecaoLinhas: {
        risco: string
        necessario: number
        existente: number
        lacuna: number
        observacao: string
    }[]
    totalLacunaSeguro: number
    // Metas
    metasCalculadas: {
        nome: string
        ano: number
        anosRestantes: number
        valor: number
        carteira: RetirementPortfolioName
        retornoRealAnual: number
        aporteMensalNecessario: number
    }[]
    totalAportesMetas: number
    totalDistribuicaoAportes: number
    // Aposentadoria (motor único da Fase 4)
    retirementInput: RetirementInput
    retirementSim: RetirementSimulation
    retirementSensitivity: {
        nome: string
        historico36m: number
        retornoReal: number
        sim: RetirementSimulation
    }[]
    pctRendaDesejada: number
    // Carteira consolidada
    totalCarteiraConsolidada: number
    totalPorInstituicao: {
        nome: string
        instituicao: string
        valor: number
        pctTotal: number
        ativos: { ativo: string; classe: string; valor: number; pctCarteira: number; pctTotal: number }[]
    }[]
    ativosConsolidados: { ativo: string; classe: string; valor: number; pctTotal: number }[]
    alocacaoPorClasse: {
        classe: string
        cor: string
        valorAtual: number
        pesoAtual: number
        pesoAlvo: number
        ajustePp: number
        valorAjuste: number
        status: "Em dia" | "Aumentar" | "Reduzir"
    }[]
    maxAjusteClassePp: number
    // Fiscal
    pgblLimite: number
    pgblEspaco: number
    irDiferidoAnual: number
    // Legado
    imoveisBruto: number
    imoveisDivida: number
    imoveisLiquido: number
    patrimonioInventariavel: number
    custoItcmd: number
    custoHonorarios: number
    custoTotalInventario: number
    patrimonioTotalLiquido: number
    checklistConcluidos: number
    checklistTotal: number
    // Seções com conteúdo (para ocultar vazias no índice §8.6)
    hasSection: Record<number, boolean>
}

export function computePlanoDerived(payload: PlanoFinanceiroPayload): PlanoDerivedMetrics {
    // 1. Raio-X
    const totalEntradas = payload.raioX.entradas.reduce((s, [, v]) => s + (Number(v) || 0), 0)
    const totalGastos = payload.raioX.gastos.reduce((s, [, v]) => s + (Number(v) || 0), 0)
    const sobraMensal = Math.max(0, totalEntradas - totalGastos)
    const taxaPoupanca = totalEntradas > 0 ? sobraMensal / totalEntradas : 0
    const reservaMeta = totalGastos * (payload.raioX.reserva.mesesMeta || 6)
    const reservaFalta = Math.max(0, reservaMeta - (payload.raioX.reserva.atual || 0))
    const reservaMesesAtuais = totalGastos > 0 ? (payload.raioX.reserva.atual || 0) / totalGastos : 0
    const totalDividasSaldo = payload.raioX.dividas.reduce((s, d) => s + (Number(d[1]) || 0), 0)
    const totalDividasParcela = payload.raioX.dividas.reduce((s, d) => s + (Number(d[2]) || 0), 0)

    // 2. Proteção
    const protecaoLinhas = payload.protecao.linhas.map(([risco, necessario, existente, observacao]) => ({
        risco,
        necessario: Number(necessario) || 0,
        existente: Number(existente) || 0,
        lacuna: Math.max(0, (Number(necessario) || 0) - (Number(existente) || 0)),
        observacao: observacao || "",
    }))
    const totalLacunaSeguro = protecaoLinhas.reduce((s, l) => s + l.lacuna, 0)

    // 3. Carteira consolidada (precisamos do total antes de aposentar se patrimonioInicial não vier explícito)
    const totalCarteiraConsolidada = payload.carteiras.reduce(
        (sum, c) => sum + c.ativos.reduce((aSum, a) => aSum + (Number(a[2]) || 0), 0),
        0
    )

    const totalPorInstituicao = payload.carteiras.map((c) => {
        const valor = c.ativos.reduce((s, a) => s + (Number(a[2]) || 0), 0)
        return {
            nome: c.nome,
            instituicao: c.instituicao || "Instituição não informada",
            valor,
            pctTotal: totalCarteiraConsolidada > 0 ? (valor / totalCarteiraConsolidada) * 100 : 0,
            ativos: c.ativos
                .map(([ativo, classe, val]) => {
                    const numVal = Number(val) || 0
                    return {
                        ativo,
                        classe: canonicalizeAssetClass(classe),
                        valor: numVal,
                        pctCarteira: valor > 0 ? (numVal / valor) * 100 : 0,
                        pctTotal: totalCarteiraConsolidada > 0 ? (numVal / totalCarteiraConsolidada) * 100 : 0,
                    }
                })
                .sort((a, b) => b.valor - a.valor),
        }
    })

    const assetMap = new Map<string, { ativo: string; classe: string; valor: number }>()
    const classAtualMap = new Map<string, number>()
    for (const c of payload.carteiras) {
        for (const [ativo, classeRaw, valRaw] of c.ativos) {
            const val = Number(valRaw) || 0
            const cls = canonicalizeAssetClass(classeRaw)
            const key = ativo.trim()
            const prev = assetMap.get(key)
            if (prev) {
                prev.valor += val
            } else {
                assetMap.set(key, { ativo: key, classe: cls, valor: val })
            }
            classAtualMap.set(cls, (classAtualMap.get(cls) || 0) + val)
        }
    }

    const ativosConsolidados = Array.from(assetMap.values())
        .sort((a, b) => b.valor - a.valor)
        .map((a) => ({
            ...a,
            pctTotal: totalCarteiraConsolidada > 0 ? (a.valor / totalCarteiraConsolidada) * 100 : 0,
        }))

    const classAlvoMap = new Map<string, { pesoAlvo: number; cor: string }>()
    for (const [clsRaw, peso, cor] of payload.bussola.classes) {
        const cls = canonicalizeAssetClass(clsRaw)
        const prev = classAlvoMap.get(cls)
        classAlvoMap.set(cls, {
            pesoAlvo: (prev?.pesoAlvo || 0) + (Number(peso) || 0),
            cor: cor || CLASS_PALETTE[cls] || "#2B6E76",
        })
    }

    const allClasses = Array.from(
        new Set<string>([...CLASS_ORDER, ...Array.from(classAtualMap.keys()), ...Array.from(classAlvoMap.keys())])
    )
    const alocacaoPorClasse = allClasses
        .map((classe) => {
            const valorAtual = classAtualMap.get(classe) || 0
            const pesoAtual = totalCarteiraConsolidada > 0 ? (valorAtual / totalCarteiraConsolidada) * 100 : 0
            const alvo = classAlvoMap.get(classe)
            const pesoAlvo = alvo?.pesoAlvo || 0
            const ajustePp = pesoAlvo - pesoAtual
            const valorAjuste = (ajustePp / 100) * totalCarteiraConsolidada
            const status: "Em dia" | "Aumentar" | "Reduzir" =
                Math.abs(ajustePp) < 2 ? "Em dia" : ajustePp > 0 ? "Aumentar" : "Reduzir"
            return {
                classe,
                cor: alvo?.cor || CLASS_PALETTE[classe] || "#2B6E76",
                valorAtual,
                pesoAtual,
                pesoAlvo,
                ajustePp,
                valorAjuste,
                status,
            }
        })
        .filter((c) => c.pesoAtual > 0.05 || c.pesoAlvo > 0.05)

    const maxAjusteClassePp = alocacaoPorClasse.reduce((mx, c) => Math.max(mx, Math.abs(c.ajustePp)), 0)

    // 4. Metas (§8.5: aporte = valor / fator de acumulação até o prazo, na carteira da meta)
    const baseYear = parseInt((payload.documento.dataBase || "").slice(0, 4), 10) || new Date().getFullYear()
    const arvoLookup = new Map(payload.carteirasArvo.map((c) => [c.n, c.h]))
    const desagio = Number(payload.aposentadoria.desagio ?? 3.0)
    const inflacao = Number(payload.aposentadoria.inflacao ?? 4.5)

    const metasCalculadas = payload.metas.map((m) => {
        const anosRestantes = Math.max(1, m.ano - baseYear)
        const meses = anosRestantes * 12
        const hist = arvoLookup.get(m.carteira) ?? arvoLookup.get("Ritmo") ?? 13.9
        const ra = Math.max(0.001, calcRealReturn(hist, inflacao, desagio))
        const r = Math.pow(1 + ra, 1 / 12) - 1
        const fvFactor = r > 0 ? (Math.pow(1 + r, meses) - 1) / r : meses
        const aporteMensalNecessario = fvFactor > 0 ? m.valor / fvFactor : m.valor
        return {
            nome: m.nome,
            ano: m.ano,
            anosRestantes,
            valor: m.valor,
            carteira: m.carteira,
            retornoRealAnual: ra * 100,
            aporteMensalNecessario,
        }
    })
    const totalAportesMetas = metasCalculadas.reduce((s, m) => s + m.aporteMensalNecessario, 0)
    const totalDistribuicaoAportes = payload.distribuicaoAportes.reduce((s, [, v]) => s + (Number(v) || 0), 0)

    // 5. Aposentadoria (100% reutilizando `simulateRetirement` da Fase 4!)
    const carteiraCanon = normalizePortfolioName(payload.aposentadoria.carteira)
    const arvoOptions = payload.carteirasArvo.map((c) => ({
        name: normalizePortfolioName(c.n),
        historical36m: c.h,
        color: "#2B6E76",
    }))
    const retirementInput: RetirementInput = {
        idadeAtual: Math.max(18, Math.min(89, payload.cliente.idade || 32)),
        idadeAposentadoria: Math.max(
            (payload.cliente.idade || 32) + 1,
            payload.aposentadoria.idadeAposentadoria || 60
        ),
        patrimonioInicial:
            typeof payload.aposentadoria.patrimonioInicial === "number"
                ? payload.aposentadoria.patrimonioInicial
                : totalCarteiraConsolidada,
        rendaBase: Math.max(100, payload.aposentadoria.rendaBase || 10000),
        prazoBaseMeses: Math.max(0, payload.aposentadoria.prazoBaseMeses ?? 60),
        modo: payload.aposentadoria.modo === "consumir" ? "consumir" : "preservar",
        idadeLimite: payload.aposentadoria.idadeLimite || 90,
        retirada: payload.aposentadoria.retirada || "classica",
        retiradaOutra: payload.aposentadoria.retiradaOutra ?? 3.5,
        rendaDesejada: Math.max(
            payload.aposentadoria.rendaBase || 10000,
            payload.aposentadoria.rendaDesejada || 25000
        ),
        aporteMensal:
            typeof payload.aposentadoria.aporteMensal === "number"
                ? payload.aposentadoria.aporteMensal
                : sobraMensal,
        carteira: carteiraCanon,
        usarTaxaPropria: Boolean(payload.aposentadoria.usarTaxaPropria),
        taxaPropria: payload.aposentadoria.taxaPropria ?? 4.0,
        desagio,
        inflacao,
    }

    const selectedHist =
        arvoOptions.find((o) => o.name === carteiraCanon)?.historical36m ??
        arvoOptions[1]?.historical36m ??
        13.9
    const effectiveRa = retirementInput.usarTaxaPropria
        ? Math.max(0.001, retirementInput.taxaPropria / 100)
        : Math.max(0.001, calcRealReturn(selectedHist, inflacao, desagio))

    const retirementSim = simulateRetirement(effectiveRa, retirementInput)
    const pctRendaDesejada =
        retirementInput.rendaDesejada > 0
            ? (retirementSim.rendaN / retirementInput.rendaDesejada) * 100
            : 100

    const retirementSensitivity = arvoOptions.map((opt) => {
        const optRa = Math.max(0.001, calcRealReturn(opt.historical36m, inflacao, desagio))
        const sim = simulateRetirement(optRa, {
            ...retirementInput,
            carteira: opt.name,
            usarTaxaPropria: false,
        })
        return {
            nome: opt.name,
            historico36m: opt.historical36m,
            retornoReal: sim.ra * 100,
            sim,
        }
    })

    // 6. Fiscal / PGBL (§8.5)
    const pgblLimite =
        payload.fiscal.declaracao === "Completa"
            ? Math.max(0, payload.fiscal.rendaTributavelAnual * 0.12)
            : 0
    const pgblEspaco = Math.max(0, pgblLimite - (payload.fiscal.pgblAtual || 0))
    const irDiferidoAnual = pgblEspaco * ((payload.fiscal.aliquotaMarginal || 0) / 100)

    // 7. Legado / Sucessão (§8.5)
    const imoveisBruto = payload.legado.imoveis.reduce((s, i) => s + (Number(i[1]) || 0), 0)
    const imoveisDivida = payload.legado.imoveis.reduce((s, i) => s + (Number(i[2]) || 0), 0)
    const imoveisLiquido = Math.max(0, imoveisBruto - imoveisDivida)
    const patrimonioInventariavel = Math.max(
        0,
        imoveisLiquido +
            totalCarteiraConsolidada -
            (payload.legado.vgblForaInventario || 0) +
            (payload.raioX.reserva.atual || 0)
    )
    const custoItcmd = patrimonioInventariavel * ((payload.legado.aliquotaItcmd ?? 8) / 100)
    const custoHonorarios = patrimonioInventariavel * ((payload.legado.custosInventario ?? 5) / 100)
    const custoTotalInventario = custoItcmd + custoHonorarios
    const patrimonioTotalLiquido =
        imoveisLiquido + totalCarteiraConsolidada + (payload.raioX.reserva.atual || 0) - totalDividasSaldo
    const checklistConcluidos = payload.legado.checklist.filter(([, feito]) => feito).length
    const checklistTotal = payload.legado.checklist.length

    // 8. Visibilidade condicional de seções (§8.6: seção inteira sem dados não entra no índice)
    const hasSection: Record<number, boolean> = {
        1: true,
        2: totalEntradas > 0 || totalGastos > 0 || payload.raioX.reserva.atual > 0 || payload.raioX.dividas.length > 0,
        3: protecaoLinhas.length > 0 || Boolean(payload.protecao.saude),
        4: payload.metas.length > 0 || payload.distribuicaoAportes.length > 0,
        5: true,
        6: payload.bussola.ativos.length > 0 || payload.bussola.classes.length > 0,
        7: payload.carteiras.length > 0 && totalCarteiraConsolidada > 0,
        8: payload.carteiras.length > 0 && payload.carteiras.some((c) => c.ativos.length > 0),
        9: true,
        10:
            payload.legado.imoveis.length > 0 ||
            patrimonioInventariavel > 0 ||
            payload.legado.checklist.length > 0,
        11: true,
        12: true,
    }

    return {
        totalEntradas,
        totalGastos,
        sobraMensal,
        taxaPoupanca,
        reservaMeta,
        reservaFalta,
        reservaMesesAtuais,
        totalDividasSaldo,
        totalDividasParcela,
        protecaoLinhas,
        totalLacunaSeguro,
        metasCalculadas,
        totalAportesMetas,
        totalDistribuicaoAportes,
        retirementInput,
        retirementSim,
        retirementSensitivity,
        pctRendaDesejada,
        totalCarteiraConsolidada,
        totalPorInstituicao,
        ativosConsolidados,
        alocacaoPorClasse,
        maxAjusteClassePp,
        pgblLimite,
        pgblEspaco,
        irDiferidoAnual,
        imoveisBruto,
        imoveisDivida,
        imoveisLiquido,
        patrimonioInventariavel,
        custoItcmd,
        custoHonorarios,
        custoTotalInventario,
        patrimonioTotalLiquido,
        checklistConcluidos,
        checklistTotal,
        hasSection,
    }
}

/** Gera automaticamente recomendações ("O que fazer") e o plano de ação seguindo exatamente as regras da seção 8.5. */
export function gerarRecomendacoesEAcoes(payload: PlanoFinanceiroPayload): {
    recomendacoes: PlanoFinanceiroPayload["recomendacoes"]
    acoes: PlanoFinanceiroPayload["acoes"]
} {
    const d = computePlanoDerived(payload)
    const recomendacoes: PlanoFinanceiroPayload["recomendacoes"] = {
        m1: [],
        m2: [],
        m3: [],
        m4: [],
        m5: [],
        m6: [],
        carteira: [],
    }
    const acoes: PlanoFinanceiroPayload["acoes"] = []

    // Regra 1: Reserva < meta (Alta)
    if (d.reservaFalta > 0.01) {
        const texto = `Completar a reserva de emergência em ${brl(d.reservaFalta)} (meta de ${payload.raioX.reserva.mesesMeta} meses de gastos, equivalente a ${brl(d.reservaMeta)}), priorizando liquidez diária (Tesouro Selic ou CDB 100% CDI).`
        recomendacoes.m1.push(texto)
        acoes.push(["Alta", `Completar a reserva de emergência (+${brl(d.reservaFalta)})`, "Próximos 90 dias", "Cliente"])
    } else {
        recomendacoes.m1.push(
            `Reserva de emergência estruturada em ${brl(payload.raioX.reserva.atual)} (${d.reservaMesesAtuais.toFixed(1).replace(".", ",")} meses de gastos). Manter em liquidez diária e revisar anualmente conforme a evolução dos gastos.`
        )
    }

    if (d.totalDividasSaldo > 0) {
        recomendacoes.m1.push(
            `Acompanhar o passivo total de ${brl(d.totalDividasSaldo)} (parcela de ${brl(d.totalDividasParcela)}/mês) e avaliar amortização extraordinária caso o custo efetivo supere o retorno líquido da carteira.`
        )
    }

    // Regra 2: Lacuna de seguro > 0 (Alta)
    const riscosComLacuna = d.protecaoLinhas.filter((l) => l.lacuna > 0)
    if (riscosComLacuna.length > 0) {
        const detalhes = riscosComLacuna.map((l) => `${l.risco}: ${brl(l.lacuna)}`).join("; ")
        recomendacoes.m2.push(
            `Contratar ou complementar proteção pessoal para cobrir a lacuna identificada (${detalhes}), preservando o padrão de vida familiar diante de imprevistos graves.`
        )
        acoes.push([
            "Alta",
            `Contratar / complementar seguro de proteção (${riscosComLacuna.map((r) => r.risco).join(", ")})`,
            "30 a 60 dias",
            "Cliente + Planejador",
        ])
    } else {
        recomendacoes.m2.push(
            "Coberturas de proteção pessoal aderentes à estrutura familiar atual. Revisar apólices em caso de mudança de renda, nascimento de filhos ou aquisição de novos passivos."
        )
    }

    // Marco 3: Metas & distribuição dos aportes
    if (d.metasCalculadas.length > 0) {
        recomendacoes.m3.push(
            `Alocar ${brl(d.totalAportesMetas)}/mês nas carteiras compatíveis com o prazo de cada meta, separando recursos de curto e médio prazo da carteira de aposentadoria.`
        )
    } else {
        recomendacoes.m3.push(
            "Sem metas intermediárias cadastradas neste ciclo; toda a capacidade de aporte após a reserva pode ser direcionada para a construção da aposentadoria."
        )
    }

    // Regra 3: Ajuste de classe >= 5 pontos percentuais (Alta)
    const classesDesbalanceadas = d.alocacaoPorClasse.filter((c) => Math.abs(c.ajustePp) >= 5)
    if (classesDesbalanceadas.length > 0) {
        const resumo = classesDesbalanceadas
            .map(
                (c) =>
                    `${c.classe} (${c.ajustePp > 0 ? "+" : ""}${pct(c.ajustePp, 1).replace("%", " p.p.")})`
            )
            .join(", ")
        recomendacoes.carteira.push(
            `Rebalancear a carteira consolidada para convergir ao alvo da Bússola (${payload.bussola.perfil}), priorizando novos aportes e resgates eficientes nas classes com desvio relevante: ${resumo}.`
        )
        acoes.push([
            "Alta",
            `Rebalancear a carteira (${classesDesbalanceadas.map((c) => c.classe).join(", ")})`,
            "Próximos 30 dias",
            "Cliente + Planejador",
        ])
    } else if (d.totalCarteiraConsolidada > 0) {
        recomendacoes.carteira.push(
            `Carteira consolidada próxima da alocação alvo (${payload.bussola.perfil}), sem desvios acima de 5 pontos percentuais. Direcionar novos aportes para manter o equilíbrio das classes.`
        )
    } else {
        recomendacoes.carteira.push(
            `Implementar a estratégia ${payload.bussola.perfil} (${payload.bussola.familia}) com os aportes mensais e o capital disponível.`
        )
    }

    // Regra 4: Declaração completa e PGBL < limite (Média)
    if (payload.fiscal.declaracao === "Completa" && d.pgblEspaco > 500) {
        recomendacoes.m5.push(
            `Abrir ou ampliar aporte em PGBL em até ${brl(d.pgblEspaco)}/ano (teto de 12% da renda tributável anual), com diferimento fiscal estimado de ${brl(d.irDiferidoAnual)}/ano.`
        )
        acoes.push([
            "Média",
            `Abrir / ampliar PGBL até o limite dedutível (+${brl(d.pgblEspaco)}/ano)`,
            "Até dezembro",
            "Cliente + Planejador",
        ])
    } else if (payload.fiscal.declaracao === "Completa") {
        recomendacoes.m5.push(
            "Benefício fiscal do PGBL aproveitado dentro do teto legal de 12% da renda tributável anual. Priorizar eficiência tributária na escolha de títulos isentos e previdência com tabela regressiva."
        )
    } else {
        recomendacoes.m5.push(
            "Declaração simplificada não permite dedução via PGBL. Priorizar ativos isentos de IR (LCI, LCA, CRI, CRA e debêntures incentivadas) e VGBL quando houver objetivo sucessório."
        )
    }

    // Regra 5: Testamento pendente ou sem acordo de sócios (Média)
    const testamentoPendente = payload.legado.checklist.some(
        ([item, feito]) => item.toLowerCase().includes("testamento") && !feito
    )
    const acordoPendente = payload.legado.checklist.some(
        ([item, feito]) => item.toLowerCase().includes("acordo") && !feito
    )
    if (testamentoPendente || acordoPendente) {
        const pendencias = [
            testamentoPendente ? "testamento / diretivas de vontade" : "",
            acordoPendente ? "acordo de sócios" : "",
        ]
            .filter(Boolean)
            .join(" e ")
        recomendacoes.m6.push(
            `Estruturar ${pendencias} com apoio jurídico especializado e garantir liquidez para o custo estimado de inventário (${brl(d.custoTotalInventario)}).`
        )
        acoes.push([
            "Média",
            `Elaborar ${pendencias} e organizar dossiê familiar`,
            "90 a 180 dias",
            "Cliente + Advogado",
        ])
    } else {
        recomendacoes.m6.push(
            `Governança sucessória bem encaminhada (${d.checklistConcluidos} de ${d.checklistTotal} itens concluídos). Manter liquidez compatível com o custo estimado de transmissão (${brl(d.custoTotalInventario)}).`
        )
    }

    // Regra 6: Plano < 100% da renda desejada (Média)
    if (d.pctRendaDesejada < 99.5) {
        const faltaRenda = Math.max(0, d.retirementInput.rendaDesejada - d.retirementSim.rendaN)
        recomendacoes.m4.push(
            `A projeção atual atinge ${pct(d.pctRendaDesejada, 0)} da renda desejada (${brl(d.retirementSim.rendaN)}/mês vs. ${brl(d.retirementInput.rendaDesejada)}/mês; lacuna de ${brl(faltaRenda)}/mês). Avaliar aumento de aporte para ${brl(d.retirementSim.apD)}/mês, extensão do prazo ou calibração da renda alvo.`
        )
        acoes.push([
            "Média",
            "Rever aporte mensal, prazo ou renda desejada da aposentadoria",
            "Próxima revisão",
            "Cliente + Planejador",
        ])
    } else {
        recomendacoes.m4.push(
            `Projeção cobre ${pct(d.pctRendaDesejada, 0)} da renda desejada aos ${d.retirementInput.idadeAposentadoria} anos (${brl(d.retirementSim.rendaN)}/mês em poder de compra de hoje). Manter disciplina de aportes corrigidos pela inflação.`
        )
    }

    // Regra 7: Sempre (Baixa)
    acoes.push([
        "Baixa",
        "Revisar o plano financeiro na reunião trimestral",
        payload.documento.proximaRevisao,
        "Cliente + Planejador",
    ])

    return { recomendacoes, acoes }
}

function normalizePortfolioName(raw?: string | null): RetirementPortfolioName {
    const s = String(raw || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
    if (s.includes("abrigo")) return "Abrigo"
    if (s.includes("visao") || s.includes("vanguarda")) return "Visão"
    if (s.includes("oceano")) return "Oceano"
    return "Ritmo"
}

function parseDependentesDetalhe(raw?: string, count?: number): { nome: string; parentesco: string; idade: number }[] {
    const result: { nome: string; parentesco: string; idade: number }[] = []
    if (raw && raw.trim()) {
        const parts = raw.split(/[;,]/).map((s) => s.trim()).filter(Boolean)
        for (const p of parts) {
            const match = p.match(/^([^(]+)(?:\(([^)]+)\))?/)
            const nome = (match?.[1] || p).trim()
            const extra = (match?.[2] || "").trim()
            const ageMatch = extra.match(/(\d+)/)
            const idade = ageMatch ? parseInt(ageMatch[1], 10) : 0
            const parentesco = extra
                .replace(/\d+\s*(anos?)?/gi, "")
                .replace(/[,·-]/g, "")
                .trim() || "Dependente"
            if (nome) result.push({ nome, parentesco, idade })
        }
    }
    if (result.length === 0 && count && count > 0) {
        for (let i = 1; i <= Math.min(count, 10); i++) {
            result.push({ nome: `Dependente ${i}`, parentesco: "Dependente financeiro", idade: 0 })
        }
    }
    return result
}

function parseDistribuicaoAportes(raw?: string): Linha<[string, number]>[] {
    if (!raw || !raw.trim()) return []
    const out: Linha<[string, number]>[] = []
    const chunks = raw.split(/[;\n]/).map((c) => c.trim()).filter(Boolean)
    for (const chunk of chunks) {
        const m = chunk.match(/^(.*?)\s*(?:R\$\s*)?([\d.,]+)\s*$/i)
        if (m) {
            const label = m[1].replace(/[:\-–—]+$/, "").trim()
            const valRaw = m[2].replace(/\./g, "").replace(",", ".")
            const val = parseFloat(valRaw)
            if (label && Number.isFinite(val) && val > 0) {
                out.push([label, val])
            }
        }
    }
    return out
}

function addMonthsBr(base: Date, months: number): string {
    const d = new Date(base.getTime())
    d.setMonth(d.getMonth() + months)
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const yyyy = d.getFullYear()
    return `${dd}/${mm}/${yyyy}`
}

function countCompletedMarcos(jData: Record<string, any>, jornadaCompleted: boolean): number {
    if (jornadaCompleted) return 6
    let count = 0
    if (jData.salarioLiquido || jData.rendaClt || jData.rendaProLabore || jData.gastoMoradia || jData.gasto_aluguel) count++
    if (jData.idade && jData.estadoCivil) count++
    if (jData.objetivoPrincipal || jData.aporteMensal || jData.patrimonioInvestido) count++
    if (jData.idadeIf || jData.rendaAposentadoria || jData.aposentadoria) count++
    if (jData.declaracaoIr) count++
    if (jData.regimeBens && jData.possuiTestamento) count++
    return count
}

/** Monta o checklist de pré-requisitos da página "Meu plano" (§8.1). */
export function buildChecklistFromUser(user: {
    profile: {
        portfolioType?: string | null
        jornadaData?: any
        jornadaCompleted?: boolean
    } | null
    financialPlan: any
    assets?: any[]
}): PlanoChecklist {
    const jData: Record<string, any> = user.profile?.jornadaData
        ? typeof user.profile.jornadaData === "string"
            ? (() => {
                  try {
                      return JSON.parse(user.profile!.jornadaData)
                  } catch {
                      return {}
                  }
              })()
            : user.profile.jornadaData
        : {}

    const marcos = countCompletedMarcos(jData, Boolean(user.profile?.jornadaCompleted))
    const marcosDone = marcos >= 6

    const bussolaDone = Boolean(
        jData?.bussolaConfig?.perfil ||
            (user.profile?.portfolioType && user.profile.portfolioType.trim().length > 0)
    )

    const portfoliosList: any[] = Array.isArray(jData?.carteira2Data?.portfolios)
        ? jData.carteira2Data.portfolios
        : []
    const hasPortfolioWithAssets = portfoliosList.some(
        (p) => Array.isArray(p?.holdings) && p.holdings.length > 0
    )
    const hasPortfolioWithInst = portfoliosList.some(
        (p) =>
            Array.isArray(p?.holdings) &&
            p.holdings.length > 0 &&
            typeof p?.instituicao === "string" &&
            p.instituicao.trim().length > 0
    )
    const carteiraDone = hasPortfolioWithInst

    const aposentadoriaDone = Boolean(
        jData?.aposentadoria || user.financialPlan || (jData?.idadeIf && jData?.rendaAposentadoria)
    )

    const items: PlanoChecklistItem[] = [
        {
            id: "marcos",
            label: "Os 6 marcos da Jornada concluídos",
            detail: marcosDone
                ? "6 de 6 marcos preenchidos"
                : `${marcos} de 6 marcos preenchidos`,
            done: marcosDone,
            href: "/dashboard/jornada",
            linkLabel: marcosDone ? "Revisar Jornada" : "Completar Jornada",
        },
        {
            id: "bussola",
            label: "Carteira escolhida na Bússola",
            detail: bussolaDone
                ? `Estratégia atual: ${jData?.bussolaConfig?.perfil || user.profile?.portfolioType}`
                : "Escolha sua estratégia alvo na Bússola",
            done: bussolaDone,
            href: "/dashboard/bussola",
            linkLabel: bussolaDone ? "Ajustar Bússola" : "Abrir Bússola",
        },
        {
            id: "carteira",
            label: "Pelo menos uma carteira em Minha Carteira, com instituição",
            detail: carteiraDone
                ? `${portfoliosList.filter((p) => p.holdings?.length > 0).length} carteira(s) cadastrada(s) com instituição`
                : hasPortfolioWithAssets
                ? "Falta selecionar a instituição (banco/corretora) na sua carteira"
                : "Cadastre ou importe sua carteira atual e informe a instituição",
            done: carteiraDone,
            href: "/dashboard/carteira",
            linkLabel: carteiraDone ? "Editar carteiras" : "Abrir Minha Carteira",
        },
        {
            id: "aposentadoria",
            label: "Calculadora de Aposentadoria preenchida",
            detail: aposentadoriaDone
                ? "Base e plano patrimonial configurados"
                : "Defina renda base, renda desejada e aporte mensal",
            done: aposentadoriaDone,
            href: "/dashboard/aposentadoria",
            linkLabel: aposentadoriaDone ? "Revisar simulação" : "Preencher Aposentadoria",
        },
    ]

    const completedCount = items.filter((i) => i.done).length
    return {
        items,
        completedCount,
        totalCount: items.length,
        ready: completedCount === items.length,
    }
}

/**
 * Monta o JSON único (snapshot) do planejamento financeiro completo de um cliente a partir do banco.
 * Reaproveita os cálculos das telas (Jornada, Aposentadoria, Bússola, Minha Carteira).
 */
export async function montarPlanoFinanceiro(
    userId: string,
    versao: number = 1
): Promise<PlanoFinanceiroPayload> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            profile: true,
            financialPlan: true,
            assets: true,
        },
    })

    if (!user) {
        throw new Error("Cliente não encontrado para montagem do plano.")
    }

    const jData: Record<string, any> = user.profile?.jornadaData
        ? typeof user.profile.jornadaData === "string"
            ? (() => {
                  try {
                      return JSON.parse(user.profile!.jornadaData)
                  } catch {
                      return {}
                  }
              })()
            : user.profile.jornadaData
        : {}

    const now = new Date()
    const dataBase = now.toISOString().slice(0, 10)
    const proximaRevisao = addMonthsBr(now, 3)

    // 1. Cliente & Jornada
    const idade = parseInt(String(jData.idade || jData.aposentadoria?.idadeAtual || "35"), 10) || 35
    const dependentesCount = parseInt(String(jData.dependentes || "0"), 10) || 0
    const dependentes = parseDependentesDetalhe(jData.dependentesDetalhe, dependentesCount)
    const suitability = calculateInvestorProfile(jData) || user.profile?.portfolioType || "RITMO"
    const marcosConcluidos = countCompletedMarcos(jData, Boolean(user.profile?.jornadaCompleted))

    // 2. Raio-X (Entradas, Gastos, Inflação pessoal, Reserva, Dívidas)
    const entradas: Linha<[string, number]>[] = []
    const incomeFields: [string, string][] = [
        ["rendaClt", "Salário líquido (CLT)"],
        ["rendaProLabore", "Pró-labore líquido"],
        ["rendaLucrosDividendos", "Distribuição de lucros"],
        ["rendaAlugueis", "Aluguéis"],
        ["rendaInvestimentos", "Proventos e rendimentos"],
        ["rendaPensaoAposentadoria", "Pensão / aposentadoria"],
        ["rendaExtraFreelance", "Receitas extras / consultoria"],
    ]
    for (const [k, label] of incomeFields) {
        const v = parseCurrency(jData[k])
        if (v > 0) entradas.push([label, v])
    }
    if (jData.customIncomesJson) {
        try {
            const parsed =
                typeof jData.customIncomesJson === "string"
                    ? JSON.parse(jData.customIncomesJson)
                    : jData.customIncomesJson
            if (Array.isArray(parsed)) {
                for (const item of parsed) {
                    const v = parseCurrency(item.valor || item.value)
                    if (v > 0) entradas.push([item.nome || item.name || "Outras receitas", v])
                }
            }
        } catch {}
    }
    if (entradas.length === 0) {
        const sal = parseCurrency(jData.salarioLiquido)
        const varR = parseCurrency(jData.rendaVariavel)
        if (sal > 0) entradas.push(["Salário / pró-labore líquido", sal])
        if (varR > 0) entradas.push(["Renda variável média", varR])
    }

    const gastos: Linha<[string, number]>[] = []
    const gastoGroups: [string, string[]][] = [
        ["Moradia e habitação", ["gasto_aluguel", "gasto_condominio", "gasto_energia", "gasto_gas", "gasto_agua", "gasto_iptu_manutencao"]],
        ["Alimentação", ["gasto_supermercado", "gasto_restaurante", "gasto_alimentacao_outros"]],
        ["Transportes", ["gasto_combustivel", "gasto_transporte_app", "gasto_seguro_veiculo", "gasto_transporte_outros"]],
        ["Saúde e cuidados pessoais", ["gasto_plano_saude", "gasto_farmacia", "gasto_consultas"]],
        ["Educação", ["gasto_mensalidade", "gasto_cursos"]],
        ["Comunicação e serviços", ["gasto_internet", "gasto_celular", "gasto_streaming"]],
        ["Estilo de vida e lazer", ["gasto_lazer", "gasto_viagens", "gasto_academia"]],
        ["Outros gastos", ["gasto_vestuario", "gasto_pets", "gasto_outros"]],
    ]
    let foundBasket = false
    for (const [label, keys] of gastoGroups) {
        const sum = keys.reduce((s, k) => s + parseCurrency(jData[k]), 0)
        if (sum > 0) {
            gastos.push([label, sum])
            foundBasket = true
        }
    }
    if (!foundBasket) {
        const legacyGastos: [string, string][] = [
            ["gastoMoradia", "Moradia e habitação"],
            ["gastoAlimentacao", "Alimentação"],
            ["gastoTransporte", "Transportes"],
            ["gastoSaude", "Saúde"],
            ["gastoEducacao", "Educação"],
            ["gastoComunicacao", "Comunicação e serviços"],
            ["gastoEstiloVida", "Estilo de vida e lazer"],
            ["gastoLazer", "Lazer"],
            ["gastoArtigos", "Vestuário e artigos"],
        ]
        for (const [k, label] of legacyGastos) {
            const v = parseCurrency(jData[k])
            if (v > 0) gastos.push([label, v])
        }
    }
    if (jData.customExpensesJson) {
        try {
            const parsed =
                typeof jData.customExpensesJson === "string"
                    ? JSON.parse(jData.customExpensesJson)
                    : jData.customExpensesJson
            if (Array.isArray(parsed)) {
                for (const item of parsed) {
                    const v = parseCurrency(item.value || item.valor)
                    if (v > 0) gastos.push([item.name || item.nome || "Despesa personalizada", v])
                }
            }
        } catch {}
    }

    const totalGastosTmp = gastos.reduce((s, [, v]) => s + v, 0)
    const totalEntradasTmp = entradas.reduce((s, [, v]) => s + v, 0)
    const isVariavel = ["PJ", "Autônomo", "Empresário", "Misto"].includes(jData.tipoVinculo || "")
    const mesesMeta: 6 | 12 = isVariavel ? 12 : 6
    const reservaAtual = parseCurrency(jData.reservaAtual) || user.profile?.emergencyFund || 0

    const dividas: Linha<[string, number, number, string, string]>[] = []
    if (jData.possuiDividas === "Sim, possuo" || parseCurrency(jData.totalDividas) > 0) {
        const saldo = parseCurrency(jData.totalDividas)
        const parcela = parseCurrency(jData.parcelasDividas)
        if (saldo > 0 || parcela > 0) {
            dividas.push([
                jData.tipoDivida || "Financiamento / Dívida",
                saldo,
                parcela,
                "Conforme contrato",
                "A revisar",
            ])
        }
    }

    const inflacaoPessoalRaw =
        jData?.inflacaoRealDataV2?.inflacaoPessoalAnual ??
        jData?.inflacaoPessoal ??
        4.62
    const inflacaoPessoal = Number(inflacaoPessoalRaw) > 0 ? Number(inflacaoPessoalRaw) : 4.62
    const ipca = 4.62

    // 3. Proteção (Marco 2)
    const custoAnualVida = Math.max(totalGastosTmp, totalEntradasTmp * 0.7) * 12
    const temDependentes = dependentesCount > 0 || jData.estadoCivil === "Casado / União Estável"
    const capitalVidaNecessario = temDependentes ? Math.round(custoAnualVida * 5) : Math.round(custoAnualVida * 1)
    const capitalInvalidezNecessario = Math.round(custoAnualVida * 3)
    const seguroVidaExistente =
        jData.possuiSeguroVida === "Sim, possuo" ? parseCurrency(jData.seguroVidaAtual) : 0
    const seguroInvalidezExistente =
        jData.possuiSeguroVida === "Sim, possuo" ? parseCurrency(jData.seguroInvalidezAtual) : 0

    const protecaoLinhas: Linha<[string, number, number, string]>[] = []
    if (capitalVidaNecessario > 0 || seguroVidaExistente > 0) {
        protecaoLinhas.push([
            "Vida (morte / sucessão e proteção familiar)",
            capitalVidaNecessario,
            seguroVidaExistente,
            temDependentes
                ? `Referência de 5 anos de despesas familiares (${dependentesCount} dependente(s))`
                : "Cobertura base de liquidez sucessória",
        ])
    }
    if (capitalInvalidezNecessario > 0 || seguroInvalidezExistente > 0) {
        protecaoLinhas.push([
            "Invalidez permanente / doenças graves",
            capitalInvalidezNecessario,
            seguroInvalidezExistente,
            "Referência de 3 anos de custo de vida para adaptação e tratamento",
        ])
    }

    // 4. Carteiras do cliente (Minha Carteira — carteira2Data ou Asset table)
    const carteiras: PlanoFinanceiroPayload["carteiras"] = []
    const customFundsList: any[] = Array.isArray(jData?.carteira2Data?.customFunds)
        ? jData.carteira2Data.customFunds
        : []
    const customClassMap = new Map<string, string>()
    for (const cf of customFundsList) {
        if (cf?.name && cf?.classe) customClassMap.set(cf.name, cf.classe)
    }

    if (Array.isArray(jData?.carteira2Data?.portfolios) && jData.carteira2Data.portfolios.length > 0) {
        for (const p of jData.carteira2Data.portfolios) {
            if (!Array.isArray(p.holdings) || p.holdings.length === 0) continue
            // Ignora carteiras comparativas marcadas apenas como "Depois" (simulação recomendada)
            if (p.tag === "Depois") continue
            const totalVal = Number(p.totalValue) || 0
            const ativos: Linha<[string, string, number]>[] = []
            for (const h of p.holdings) {
                const w = Number(h.weight) || 0
                const val = totalVal > 0 ? Math.round(totalVal * (w / 100) * 100) / 100 : 0
                if (val <= 0 && w <= 0) continue
                const rawCls =
                    customClassMap.get(h.name) ||
                    ASSET_CLASS_BY_NAME[h.name] ||
                    resolveAssetMetadata(h.name).classe ||
                    "Renda Fixa"
                ativos.push([h.name, canonicalizeAssetClass(rawCls), val])
            }
            if (ativos.length > 0) {
                carteiras.push({
                    nome: p.name || "Carteira",
                    instituicao: p.instituicao || "Instituição não informada",
                    ativos,
                })
            }
        }
    } else if (user.assets && user.assets.length > 0) {
        const ativos: Linha<[string, string, number]>[] = user.assets
            .filter((a) => (a.value || 0) > 0)
            .map((a) => [a.name, canonicalizeAssetClass(a.category || a.indexador), a.value])
        if (ativos.length > 0) {
            carteiras.push({
                nome: "Carteira Principal",
                instituicao: "Consolidado cadastrado",
                ativos,
            })
        }
    }

    const totalCarteiraAtual = carteiras.reduce(
        (sum, c) => sum + c.ativos.reduce((aSum, a) => aSum + a[2], 0),
        0
    )

    // 5. Estratégia (Bússola)
    const bussolaCfg = jData?.bussolaConfig || {}
    const itype: "Geral" | "IQ" = bussolaCfg.itype === "IQ" ? "IQ" : "Geral"
    const tier: "Light" | "Normal" =
        bussolaCfg.tier === "Light" || (totalCarteiraAtual > 0 && totalCarteiraAtual < 100000 && !bussolaCfg.tier)
            ? "Light"
            : "Normal"
    const perfilEscolhido =
        bussolaCfg.perfil || normalizePortfolioName(user.profile?.portfolioType || suitability)
    const familia =
        bussolaCfg.familia ||
        (itype === "IQ"
            ? "Investidor Qualificado"
            : tier === "Light"
            ? "Investidor Geral Light"
            : "Investidor Geral")

    const recPortfolio =
        RECOMMENDED_PORTFOLIOS.find((p) => p.itype === itype && p.tier === tier && p.perfil === perfilEscolhido) ||
        RECOMMENDED_PORTFOLIOS.find((p) => p.itype === "Geral" && p.tier === "Normal" && p.perfil === normalizePortfolioName(perfilEscolhido)) ||
        RECOMMENDED_PORTFOLIOS.find((p) => p.perfil === "Ritmo") ||
        RECOMMENDED_PORTFOLIOS[0]

    const classWeights = new Map<string, number>()
    const bussolaAtivos: Linha<[string, string, string, number]>[] = Object.entries(recPortfolio.weights)
        .map(([assetName, w]) => {
            const peso = Math.round(w * 1000) / 10
            const meta = resolveAssetMetadata(assetName)
            const canonClass = canonicalizeAssetClass(ASSET_CLASS_BY_NAME[assetName] || meta.classe)
            classWeights.set(canonClass, (classWeights.get(canonClass) || 0) + peso)
            return [assetName, canonClass, meta.gestora || "ARVO", peso] as Linha<[string, string, string, number]>
        })
        .sort((a, b) => b[3] - a[3])

    const bussolaClasses: Linha<[string, number, string]>[] = CLASS_ORDER
        .filter((cls) => (classWeights.get(cls) || 0) > 0)
        .map((cls) => [cls, Math.round((classWeights.get(cls) || 0) * 10) / 10, CLASS_PALETTE[cls]])

    // Calcula histórico 36m da carteira escolhida na Bússola direto da HISTORICAL_DATA
    const arvo36m = getArvoPortfolios36m(itype, tier === "Light" && itype === "Geral" ? "Light" : "Normal")
    const histMatch = arvo36m.find((x) => x.name === normalizePortfolioName(perfilEscolhido))
    const totalMonthsHist = HISTORICAL_DATA.months?.length || 47

    const profileDescriptions: Record<string, { desc: string; vol: string }> = {
        Abrigo: {
            desc: "Foco em preservação de capital, estabilidade e proteção contra a inflação com baixa exposição a ativos voláteis.",
            vol: "Baixa",
        },
        Ritmo: {
            desc: "Equilíbrio entre renda fixa de qualidade, crédito selecionado e parcela moderada de ativos de crescimento.",
            vol: "De baixa a moderada",
        },
        "Visão": {
            desc: "Crescimento patrimonial estrutural de médio e longo prazo com diversificação entre Brasil, multimercados e exterior.",
            vol: "Moderada",
        },
        Oceano: {
            desc: "Busca de retorno real composto elevado no longo prazo com alocação relevante em ações locais e internacionais.",
            vol: "Moderada a alta",
        },
    }
    const pMeta = profileDescriptions[normalizePortfolioName(perfilEscolhido)] || profileDescriptions["Ritmo"]

    // 6. Metas (Marco 3)
    const metas: PlanoFinanceiroPayload["metas"] = []
    const objetivoValor = parseCurrency(jData.valorObjetivoPrincipal)
    if (jData.objetivoPrincipal && objetivoValor > 0) {
        const prazoStr = String(jData.prazoPrincipalObjetivo || "")
        const anosMeta = prazoStr.includes("até 2")
            ? 2
            : prazoStr.includes("2 a 5")
            ? 4
            : prazoStr.includes("5 a 10")
            ? 7
            : 12
        const carteiraMeta: RetirementPortfolioName =
            anosMeta <= 2 ? "Abrigo" : anosMeta <= 5 ? "Ritmo" : "Visão"
        metas.push({
            nome: jData.objetivoPrincipal,
            ano: now.getFullYear() + anosMeta,
            valor: objetivoValor,
            carteira: carteiraMeta,
        })
    }

    const distribuicaoAportes = parseDistribuicaoAportes(jData.distribuicaoAportes)

    // 7. Aposentadoria (reaproveita registro unificado da Fase 4 ou migra legado)
    const migratedRet = migrateLegacyRetirement(
        jData.aposentadoria,
        user.financialPlan,
        jData,
        user.profile?.portfolioType
    )
    if (totalCarteiraAtual > 0 && !jData.aposentadoria?.patrimonioInicial) {
        migratedRet.patrimonioInicial = totalCarteiraAtual
    }

    // 8. Fiscal (Marco 5)
    const declaracao: "Completa" | "Simplificada" = String(jData.declaracaoIr || "")
        .toLowerCase()
        .includes("completa")
        ? "Completa"
        : "Simplificada"
    const rendaTribInformada = parseCurrency(jData.rendaTributavelAnual)
    const rendaTributavelAnual =
        rendaTribInformada > 0 ? rendaTribInformada : Math.round(totalEntradasTmp * 12)
    const pgblAtual = parseCurrency(jData.pgblAtual)
    const faixaStr = String(jData.faixaRenda || "")
    const aliquotaMarginal = faixaStr.includes("Isento")
        ? 0
        : faixaStr.includes("Intermediária")
        ? 15
        : 27.5
    const isentos = String(jData.ativosIsentos || "")
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean)
    const societario = jData.possuiPj && jData.possuiPj !== "Não possuo empresa"
        ? `Empresa ativa (${jData.possuiPj}) · Origem principal: ${jData.tipoRendimento || "Não informado"}`
        : `Pessoa física · Origem principal: ${jData.tipoRendimento || "Não informado"}`

    // 9. Legado (Marco 6)
    const imoveis: Linha<[string, number, number]>[] = []
    const imoveisVal = parseCurrency(jData.imoveisValorTotal)
    const imoveisDiv = parseCurrency(jData.imoveisDividaTotal)
    if (imoveisVal > 0) {
        imoveis.push(["Imóveis declarados", imoveisVal, imoveisDiv])
    }
    const vgblForaInventario = parseCurrency(jData.vgblForaInventario)
    const aliquotaItcmd = Number(jData.aliquotaItcmd) > 0 ? Number(jData.aliquotaItcmd) : 8

    const checklistLegado: Linha<[string, boolean]>[] = [
        ["Regime de bens formalizado e revisado", Boolean(jData.regimeBens && jData.regimeBens !== "Solteiro / Não se aplica")],
        ["Pacto antenupcial / escritura de união estável", jData.pactoAntenupcial === "Sim"],
        ["Testamento ou diretivas de vontade", jData.possuiTestamento === "Sim"],
        ["Dossiê financeiro familiar organizado", jData.possuiDossieFamiliar === "Sim"],
    ]
    if (jData.empresaFamiliar === "Sim, possuo") {
        checklistLegado.push(["Acordo de sócios e cláusula sucessória", jData.possuiAcordoSocios === "Sim"])
    }

    const basePayload: PlanoFinanceiroPayload = {
        documento: {
            titulo: "Planejamento financeiro completo",
            versao,
            dataBase,
            proximaRevisao,
            exemplo: false,
        },
        planejador: {
            nome: "Lucas Matos",
            certificacao: "CFP®",
            empresa: "ARVO · Orientação Financeira Independente",
            contato: "contato@meuarvo.com.br",
        },
        cliente: {
            nome: user.name || user.email || "Cliente ARVO",
            idade,
            profissao: jData.profissao || "Não informada",
            vinculo: jData.tipoVinculo || "Não informado",
            estadoCivil: jData.estadoCivil || "Não informado",
            regimeBens: jData.regimeBens || "Não informado",
            uf: jData.uf || "SP",
            dependentes,
        },
        jornada: {
            marcosConcluidos,
            suitability: normalizePortfolioName(suitability),
        },
        raioX: {
            entradas,
            gastos,
            inflacaoPessoal,
            ipca,
            reserva: {
                atual: reservaAtual,
                onde: jData.localReserva || "Não informado",
                mesesMeta,
            },
            dividas,
        },
        protecao: {
            linhas: protecaoLinhas,
            saude: jData.planoSaude || "Não informado",
        },
        metas,
        distribuicaoAportes,
        aposentadoria: {
            idadeAposentadoria: migratedRet.idadeAposentadoria,
            rendaBase: migratedRet.rendaBase,
            rendaDesejada: migratedRet.rendaDesejada,
            prazoBaseMeses: migratedRet.prazoBaseMeses,
            modo: migratedRet.modo,
            idadeLimite: migratedRet.idadeLimite,
            retirada: migratedRet.retirada,
            retiradaOutra: migratedRet.retiradaOutra,
            carteira: migratedRet.carteira,
            usarTaxaPropria: migratedRet.usarTaxaPropria,
            taxaPropria: migratedRet.taxaPropria,
            desagio: migratedRet.desagio,
            inflacao: migratedRet.inflacao,
            patrimonioInicial: migratedRet.patrimonioInicial,
            aporteMensal: migratedRet.aporteMensal,
        },
        carteirasArvo: arvo36m.map((c) => ({ n: c.name, h: c.historical36m })),
        bussola: {
            familia,
            perfil: recPortfolio.perfil,
            descricao: pMeta.desc,
            volatilidade: pMeta.vol,
            historico: histMatch
                ? `${pct(histMatch.historical36m, 1)} a.a. (36 meses · janela total ${totalMonthsHist} meses)`
                : `${totalMonthsHist} meses`,
            classes: bussolaClasses,
            ativos: bussolaAtivos,
        },
        carteiras,
        fiscal: {
            declaracao,
            rendaTributavelAnual,
            pgblAtual,
            aliquotaMarginal,
            isentos,
            societario,
        },
        legado: {
            imoveis,
            aliquotaItcmd,
            custosInventario: 5,
            vgblForaInventario,
            checklist: checklistLegado,
        },
        recomendacoes: { m1: [], m2: [], m3: [], m4: [], m5: [], m6: [], carteira: [] },
        acoes: [],
    }

    const { recomendacoes, acoes } = gerarRecomendacoesEAcoes(basePayload)
    basePayload.recomendacoes = recomendacoes
    basePayload.acoes = acoes

    return basePayload
}

// ─── SIGNED TOKENS (LGPD / 10-MINUTE EXPIRY §8.3.3 & §8.3.4) ───────────────────

function getSigningSecret(): string {
    return (
        process.env.NEXTAUTH_SECRET ||
        process.env.AUTH_SECRET ||
        "arvo-plano-signing-fallback-dev-only"
    )
}

export interface SignedPlanoTokenPayload {
    planoId: string
    userId: string
    purpose: "pdf" | "render"
    exp: number // epoch ms
}

export function signPlanoToken(
    planoId: string,
    userId: string,
    purpose: "pdf" | "render" = "pdf",
    ttlMs: number = 10 * 60 * 1000
): string {
    const data: SignedPlanoTokenPayload = {
        planoId,
        userId,
        purpose,
        exp: Date.now() + ttlMs,
    }
    const encoded = Buffer.from(JSON.stringify(data), "utf8").toString("base64url")
    const sig = crypto
        .createHmac("sha256", getSigningSecret())
        .update(encoded)
        .digest("base64url")
    return `${encoded}.${sig}`
}

export function verifyPlanoToken(
    token: string | null | undefined,
    expectedPlanoId?: string,
    expectedPurpose?: "pdf" | "render"
): SignedPlanoTokenPayload | null {
    if (!token || !token.includes(".")) return null
    const [encoded, sig] = token.split(".")
    if (!encoded || !sig) return null
    const expectedSig = crypto
        .createHmac("sha256", getSigningSecret())
        .update(encoded)
        .digest("base64url")
    const sigBuf = Buffer.from(sig)
    const expBuf = Buffer.from(expectedSig)
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null
    }
    try {
        const parsed = JSON.parse(
            Buffer.from(encoded, "base64url").toString("utf8")
        ) as SignedPlanoTokenPayload
        if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
            return null
        }
        if (expectedPlanoId && parsed.planoId !== expectedPlanoId) return null
        if (expectedPurpose && parsed.purpose !== expectedPurpose) return null
        return parsed
    } catch {
        return null
    }
}

/** Gera nome padronizado do PDF conforme §8.1: Planejamento-Financeiro-ARVO-Nome-Sobrenome-YYYY-MM-DD-v1.pdf */
export function buildPlanoPdfFilename(payload: PlanoFinanceiroPayload): string {
    const cleanName = (payload.cliente?.nome || "Cliente")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .slice(0, 48) || "Cliente"
    const datePart = /^\d{4}-\d{2}-\d{2}$/.test(payload.documento?.dataBase || "")
        ? payload.documento.dataBase
        : new Date().toISOString().slice(0, 10)
    const ver = payload.documento?.versao || 1
    return `Planejamento-Financeiro-ARVO-${cleanName}-${datePart}-v${ver}.pdf`
}

export function formatDataBaseBr(isoDate?: string): string {
    if (!isoDate) return new Date().toLocaleDateString("pt-BR")
    const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!m) return isoDate
    return `${m[3]}/${m[2]}/${m[1]}`
}
