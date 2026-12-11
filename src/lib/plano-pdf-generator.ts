/**
 * Gerador server-side do PDF A4 do Planejamento Financeiro Completo ARVO (Fase 5).
 * Usa pdf-lib (runtime Node puro, compatível com Vercel Serverless sem Chromium pesado),
 * consumindo o mesmo payload e `computePlanoDerived()` da página `/relatorio/[planoId]`.
 *
 * Regras aplicadas (§8.6 e §8.7):
 * - A4 210 × 297 mm (595,28 × 841,89 pt), margens ~14/16/12 mm
 * - Identidade clara ARVO (fundo branco, sem fundos escuros, petróleo #2B6E76 e marinho #123044)
 * - Capa + Índice dinâmico com números de página reais + 12 seções na ordem fixa
 * - Seções/blocos vazios omitidos automaticamente
 * - Tabelas longas quebram por linha repetindo cabeçalho com "(Continuação)", sem deixar totais órfãos
 * - Cabeçalho e rodapé em 2ª passada com "Página X de N"
 * - Marca d'água discreta "Prévia · não publicado" no rodapé quando status !== "publicado"
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import {
    computePlanoDerived,
    formatDataBaseBr,
    type PlanoFinanceiroPayload,
    type PlanoStatus,
} from "@/lib/plano-financeiro"
import { formatMonthOffset, formatTempoMeses } from "@/lib/retirement-engine"
import { brl, pct } from "@/lib/format"

const W = 595.28 // 210 mm
const H = 841.89 // 297 mm
const ML = 45 // ~16 mm
const MR = 45
const CW = W - ML - MR // 505.28 pt
const CONTENT_TOP = 64 // abaixo do cabeçalho
const CONTENT_BOTTOM = H - 52 // acima do rodapé

const COLORS = {
    ink: rgb(0.071, 0.188, 0.267), // #123044
    ink2: rgb(0.227, 0.302, 0.349), // #3A4D59
    muted: rgb(0.392, 0.455, 0.545), // #64748B
    primary: rgb(0.169, 0.431, 0.463), // #2B6E76
    tint: rgb(0.89, 0.933, 0.937), // #E3EEEF
    paper: rgb(0.957, 0.961, 0.953), // #F4F5F3
    line: rgb(0.867, 0.882, 0.89), // #DDE1E3
    lineSoft: rgb(0.925, 0.933, 0.941), // #ECEEF0
    positive: rgb(0.184, 0.518, 0.4), // #2F8466
    positiveBg: rgb(0.91, 0.945, 0.929), // #E8F1ED
    warning: rgb(0.627, 0.467, 0.184), // #A0772F
    warningBg: rgb(0.965, 0.933, 0.875), // #F6EEDF
    danger: rgb(0.69, 0.255, 0.231), // #B0413B
    dangerBg: rgb(0.976, 0.914, 0.91), // #F9E9E8
    white: rgb(1, 1, 1),
}

function hexToRgb(hex: string) {
    const clean = (hex || "#2B6E76").replace("#", "")
    const r = parseInt(clean.slice(0, 2), 16) / 255
    const g = parseInt(clean.slice(2, 4), 16) / 255
    const b = parseInt(clean.slice(4, 6), 16) / 255
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return COLORS.primary
    return rgb(r, g, b)
}

/** Remove caracteres fora do WinAnsi para evitar falhas de encoding no StandardFonts. */
function safe(str: unknown): string {
    return String(str ?? "")
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/\u2022/g, "·")
        .replace(/\u2265/g, ">=")
        .replace(/\u2264/g, "<=")
        .replace(/\u2192/g, "->")
        .replace(/\u00AE/g, "(R)")
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
    const words = safe(text).split(" ")
    const lines: string[] = []
    let current = ""
    for (const w of words) {
        if (!w) continue
        const candidate = current ? `${current} ${w}` : w
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
            current = candidate
        } else {
            if (current) lines.push(current)
            // Se uma palavra única for maior que a largura, trunca graciosamente
            if (font.widthOfTextAtSize(w, size) > maxWidth) {
                let cut = w
                while (cut.length > 3 && font.widthOfTextAtSize(cut + "...", size) > maxWidth) {
                    cut = cut.slice(0, -1)
                }
                current = cut + "..."
            } else {
                current = w
            }
        }
    }
    if (current) lines.push(current)
    return lines.length > 0 ? lines : [""]
}

function fitOneLine(text: string, font: PDFFont, size: number, maxWidth: number): string {
    const s = safe(text)
    if (font.widthOfTextAtSize(s, size) <= maxWidth) return s
    let cut = s
    while (cut.length > 3 && font.widthOfTextAtSize(cut + "...", size) > maxWidth) {
        cut = cut.slice(0, -1)
    }
    return cut + "..."
}

interface TableColumn {
    label: string
    width: number
    align?: "left" | "right" | "center"
}

export async function generatePlanoFinanceiroPDF(
    payload: PlanoFinanceiroPayload,
    options: { status?: PlanoStatus } = {}
): Promise<Uint8Array> {
    const status: PlanoStatus = options.status ?? "publicado"
    const isPreview = status !== "publicado"
    const derived = computePlanoDerived(payload)

    const doc = await PDFDocument.create()
    doc.setTitle(safe(`Planejamento Financeiro ARVO - ${payload.cliente.nome}`))
    doc.setAuthor(safe(`${payload.planejador.nome} - ${payload.planejador.empresa}`))
    doc.setSubject("Planejamento Financeiro Completo ARVO")
    doc.setCreator("ARVO Plataforma")

    const regular = await doc.embedFont(StandardFonts.Helvetica)
    const bold = await doc.embedFont(StandardFonts.HelveticaBold)

    let page!: PDFPage
    let y = CONTENT_TOP
    const tocEntries: { num: string; title: string; pageNumber: number }[] = []

    const drawText = (
        text: string,
        x: number,
        top: number,
        size = 9.5,
        font: PDFFont = regular,
        color = COLORS.ink,
        align: "left" | "right" | "center" = "left",
        maxWidth?: number
    ) => {
        const s = maxWidth ? fitOneLine(text, font, size, maxWidth) : safe(text)
        const tw = font.widthOfTextAtSize(s, size)
        let drawX = x
        if (align === "right" && maxWidth) drawX = x + maxWidth - tw
        else if (align === "right") drawX = x - tw
        else if (align === "center" && maxWidth) drawX = x + (maxWidth - tw) / 2
        page.drawText(s, { x: drawX, y: H - top - size, size, font, color })
    }

    const drawRect = (
        x: number,
        top: number,
        width: number,
        height: number,
        fill?: ReturnType<typeof rgb>,
        border?: ReturnType<typeof rgb>,
        borderWidth = 0.7
    ) => {
        page.drawRectangle({
            x,
            y: H - top - height,
            width,
            height,
            color: fill,
            borderColor: border,
            borderWidth: border ? borderWidth : 0,
        })
    }

    const drawLine = (x1: number, top1: number, x2: number, top2: number, color = COLORS.line, thickness = 0.6) => {
        page.drawLine({
            start: { x: x1, y: H - top1 },
            end: { x: x2, y: H - top2 },
            color,
            thickness,
        })
    }

    const addPage = () => {
        page = doc.addPage([W, H])
        y = CONTENT_TOP
        return doc.getPageCount()
    }

    const ensureSpace = (needed: number) => {
        if (y + needed > CONTENT_BOTTOM) {
            addPage()
        }
    }

    const startSection = (num: string, eyebrow: string, title: string, subtitle?: string) => {
        const pg = addPage()
        tocEntries.push({ num, title: `${num}. ${title}`, pageNumber: pg })
        drawText(eyebrow.toUpperCase(), ML, y, 7.5, bold, COLORS.primary)
        y += 13
        drawText(title, ML, y, 17, bold, COLORS.ink, "left", CW)
        y += 23
        if (subtitle) {
            const subLines = wrapLines(subtitle, regular, 9, CW)
            for (const ln of subLines) {
                drawText(ln, ML, y, 9, regular, COLORS.ink2)
                y += 13
            }
            y += 4
        }
        drawLine(ML, y, ML + CW, y, COLORS.line, 0.8)
        y += 14
    }

    const drawSubheading = (title: string) => {
        ensureSpace(26)
        drawText(title, ML, y, 11, bold, COLORS.ink)
        y += 16
    }

    const drawParagraph = (text: string, size = 9, color = COLORS.ink2, indent = 0) => {
        const lines = wrapLines(text, regular, size, CW - indent)
        ensureSpace(lines.length * (size * 1.45) + 6)
        for (const ln of lines) {
            drawText(ln, ML + indent, y, size, regular, color)
            y += size * 1.45
        }
        y += 5
    }

    const drawKpiRow = (items: { label: string; value: string; sub?: string; accent?: boolean }[]) => {
        const gap = 10
        const cardW = (CW - gap * (items.length - 1)) / items.length
        const cardH = 58
        ensureSpace(cardH + 12)
        items.forEach((it, idx) => {
            const cx = ML + idx * (cardW + gap)
            drawRect(cx, y, cardW, cardH, it.accent ? COLORS.tint : COLORS.white, COLORS.line, 0.7)
            drawText(it.label.toUpperCase(), cx + 10, y + 9, 7, bold, COLORS.muted, "left", cardW - 20)
            drawText(
                it.value,
                cx + 10,
                y + 22,
                13.5,
                bold,
                it.accent ? COLORS.primary : COLORS.ink,
                "left",
                cardW - 20
            )
            if (it.sub) {
                drawText(it.sub, cx + 10, y + 41, 7.5, regular, COLORS.ink2, "left", cardW - 20)
            }
        })
        y += cardH + 12
    }

    const drawRecommendationsBox = (title: string, recs: string[]) => {
        if (!recs || recs.length === 0) return
        const bodyLines = recs.flatMap((r) => wrapLines(`· ${r}`, regular, 8.8, CW - 28))
        const boxH = 26 + bodyLines.length * 12.8 + 8
        ensureSpace(boxH + 10)
        drawRect(ML, y, CW, boxH, COLORS.tint, COLORS.line, 0.7)
        drawRect(ML, y, 3, boxH, COLORS.primary)
        drawText(title.toUpperCase(), ML + 12, y + 9, 7.5, bold, COLORS.primary)
        let ly = y + 23
        for (const ln of bodyLines) {
            drawText(ln, ML + 12, ly, 8.8, regular, COLORS.ink)
            ly += 12.8
        }
        y += boxH + 12
    }

    /**
     * Renderiza tabela com quebra automática por linha (§8.7):
     * - repete cabeçalho na nova página com "(Continuação)"
     * - evita iniciar tabela com menos de 3 linhas disponíveis (quando houver >= 3 linhas)
     * - nunca deixa a linha de total sozinha na página seguinte
     */
    const drawTable = (
        columns: TableColumn[],
        rows: string[][],
        opts: { title?: string; totalRow?: string[]; rowHeight?: number; compact?: boolean } = {}
    ) => {
        const rh = opts.rowHeight ?? (opts.compact ? 17 : 19)
        const headerH = 21
        const fontSize = opts.compact ? 8 : 8.5

        const minInitialRows = Math.min(rows.length, 3)
        const initialNeeded = (opts.title ? 16 : 0) + headerH + minInitialRows * rh + (opts.totalRow && rows.length <= 3 ? rh : 0)
        ensureSpace(initialNeeded)

        const drawHeader = (continuation: boolean) => {
            if (opts.title) {
                const heading = continuation ? `${opts.title} (Continuação)` : opts.title
                drawText(heading, ML, y, 9.5, bold, COLORS.ink)
                y += 14
            } else if (continuation) {
                drawText("Continuação", ML, y, 8, bold, COLORS.muted)
                y += 12
            }
            drawRect(ML, y, CW, headerH, COLORS.paper, COLORS.line, 0.6)
            let cx = ML
            for (const col of columns) {
                drawText(
                    col.label.toUpperCase(),
                    cx + 6,
                    y + 6.5,
                    7,
                    bold,
                    COLORS.muted,
                    col.align || "left",
                    col.width - 12
                )
                cx += col.width
            }
            y += headerH
        }

        drawHeader(false)

        for (let rIdx = 0; rIdx < rows.length; rIdx++) {
            const isLastRow = rIdx === rows.length - 1
            const reserveForTotal = isLastRow && opts.totalRow ? rh + 4 : 0
            if (y + rh + reserveForTotal > CONTENT_BOTTOM) {
                addPage()
                drawHeader(true)
            }
            const row = rows[rIdx]
            if (rIdx % 2 === 1) {
                drawRect(ML, y, CW, rh, COLORS.white)
            }
            drawLine(ML, y + rh, ML + CW, y + rh, COLORS.lineSoft, 0.5)
            let cx = ML
            columns.forEach((col, cIdx) => {
                drawText(
                    row[cIdx] ?? "",
                    cx + 6,
                    y + (rh - fontSize) / 2 - 0.5,
                    fontSize,
                    regular,
                    COLORS.ink,
                    col.align || "left",
                    col.width - 12
                )
                cx += col.width
            })
            y += rh
        }

        if (opts.totalRow) {
            drawRect(ML, y, CW, rh + 1, COLORS.paper, COLORS.line, 0.6)
            let cx = ML
            columns.forEach((col, cIdx) => {
                drawText(
                    opts.totalRow![cIdx] ?? "",
                    cx + 6,
                    y + (rh - fontSize) / 2,
                    fontSize,
                    bold,
                    COLORS.ink,
                    col.align || "left",
                    col.width - 12
                )
                cx += col.width
            })
            y += rh + 1
        }
        y += 12
    }

    const drawRetirementChart = () => {
        const chartH = 155
        ensureSpace(chartH + 44)
        drawSubheading("Projeção patrimonial em duas fases (poder de compra de hoje)")

        const sim = derived.retirementSim
        const N = Math.max(12, sim.N)
        const steps = Math.min(60, N)
        const x0 = ML + 48
        const x1 = ML + CW - 10
        const plotW = x1 - x0
        const top = y + 8
        const bottom = top + chartH

        const ptsP: number[] = []
        const ptsB: number[] = []
        const ptsD: number[] = []
        let maxV = Math.max(sim.CB, sim.CD, sim.PN, 10000)

        for (let i = 0; i <= steps; i++) {
            const m = Math.round((i / steps) * N)
            const pVal = sim.patrimonioProjetado(m)
            const bVal = sim.minimoBase(m)
            const dVal = sim.minimoPlano(m)
            ptsP.push(pVal)
            ptsB.push(bVal)
            ptsD.push(dVal)
            if (pVal > maxV) maxV = pVal
        }
        maxV *= 1.08

        // Sombreamento Fase 1 / Fase 2
        if (sim.mB > 0 && sim.mB < N) {
            const splitX = x0 + (sim.mB / N) * plotW
            drawRect(x0, top, splitX - x0, chartH, COLORS.paper)
            drawRect(splitX, top, x1 - splitX, chartH, COLORS.tint)
            drawLine(splitX, top, splitX, bottom, COLORS.primary, 0.8)
            const baseDateLabel = `Base garantida · ${formatMonthOffset(sim.mB)}`
            drawText(baseDateLabel, Math.min(splitX + 4, x1 - 120), top + 5, 7.2, bold, COLORS.primary)
        } else if (sim.mB === 0) {
            drawRect(x0, top, plotW, chartH, COLORS.tint)
            drawText("Base já garantida hoje · Fase 2 ativa", x0 + 6, top + 5, 7.2, bold, COLORS.primary)
        } else {
            drawRect(x0, top, plotW, chartH, COLORS.paper)
        }

        // Grade horizontal + eixo Y
        for (let g = 0; g <= 4; g++) {
            const v = (maxV * g) / 4
            const py = bottom - (chartH * g) / 4
            drawLine(x0, py, x1, py, COLORS.line, 0.4)
            const label =
                v >= 1_000_000
                    ? `R$ ${(v / 1_000_000).toFixed(1).replace(".", ",")}M`
                    : `R$ ${Math.round(v / 1000)}k`
            drawText(label, ML, py - 4, 7, regular, COLORS.muted, "right", 42)
        }

        const plotCurve = (vals: number[], color: ReturnType<typeof rgb>, thickness: number, dashed = false) => {
            for (let i = 1; i < vals.length; i++) {
                const px1 = x0 + ((i - 1) / steps) * plotW
                const py1 = bottom - (vals[i - 1] / maxV) * chartH
                const px2 = x0 + (i / steps) * plotW
                const py2 = bottom - (vals[i] / maxV) * chartH
                page.drawLine({
                    start: { x: px1, y: H - py1 },
                    end: { x: px2, y: H - py2 },
                    color,
                    thickness,
                    ...(dashed ? { dashArray: [3, 3] } : {}),
                })
            }
        }

        plotCurve(ptsD, COLORS.ink, 1.0, true)
        plotCurve(ptsB, COLORS.warning, 1.2, false)
        plotCurve(ptsP, COLORS.primary, 2.0, false)

        // Eixo X (idades)
        const idade0 = derived.retirementInput.idadeAtual
        const idadeN = derived.retirementInput.idadeAposentadoria
        for (let k = 0; k <= 4; k++) {
            const age = Math.round(idade0 + ((idadeN - idade0) * k) / 4)
            const lx = x0 + (k / 4) * plotW
            drawText(`${age} anos`, lx - 14, bottom + 5, 7.2, regular, COLORS.muted)
        }

        // Legenda
        const ly = bottom + 20
        drawLine(x0, ly + 3, x0 + 14, ly + 3, COLORS.primary, 2)
        drawText("Patrimônio projetado", x0 + 18, ly, 7.5, regular, COLORS.ink)
        drawLine(x0 + 125, ly + 3, x0 + 139, ly + 3, COLORS.warning, 1.4)
        drawText("Mínimo para a base", x0 + 143, ly, 7.5, regular, COLORS.ink)
        page.drawLine({
            start: { x: x0 + 245, y: H - (ly + 3) },
            end: { x: x0 + 259, y: H - (ly + 3) },
            color: COLORS.ink,
            thickness: 1,
            dashArray: [3, 2],
        })
        drawText("Mínimo para o plano", x0 + 263, ly, 7.5, regular, COLORS.ink)

        y = ly + 20
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // CAPA (Página 1 — sem fundo escuro, identidade clara ARVO §8.7)
    // ═══════════════════════════════════════════════════════════════════════════
    addPage()
    drawRect(0, 0, W, 6, COLORS.primary)
    drawText("ARVO", ML, 58, 22, bold, COLORS.ink)
    drawText("ORIENTAÇÃO FINANCEIRA INDEPENDENTE · FEE-ONLY", ML, 84, 8, bold, COLORS.primary)
    drawLine(ML, 108, ML + CW, 108, COLORS.line, 0.8)

    drawText("PLANEJAMENTO FINANCEIRO COMPLETO", ML, 148, 9, bold, COLORS.primary)
    const nomeLines = wrapLines(payload.cliente.nome, bold, 28, CW)
    let cy = 168
    for (const ln of nomeLines) {
        drawText(ln, ML, cy, 28, bold, COLORS.ink)
        cy += 34
    }
    cy += 8
    drawText(
        `Diagnóstico integrado dos 6 marcos, estratégia da Bússola, consolidação de carteiras e plano de ação.`,
        ML,
        cy,
        11,
        regular,
        COLORS.ink2,
        "left",
        CW
    )

    // Metadados da capa em grid claro
    const metaTop = cy + 42
    drawRect(ML, metaTop, CW, 84, COLORS.paper, COLORS.line, 0.7)
    const metaCols = [
        ["DATA-BASE", formatDataBaseBr(payload.documento.dataBase)],
        ["VERSÃO", `v${payload.documento.versao}`],
        ["PRÓXIMA REVISÃO", payload.documento.proximaRevisao],
        ["SITUAÇÃO", status === "publicado" ? "Publicado" : status === "em_revisao" ? "Em revisão" : "Rascunho (Prévia)"],
    ]
    metaCols.forEach(([lbl, val], i) => {
        const colW = CW / 4
        const mx = ML + i * colW + 12
        drawText(lbl, mx, metaTop + 16, 7.2, bold, COLORS.muted)
        drawText(val, mx, metaTop + 31, 10.5, bold, COLORS.ink, "left", colW - 20)
    })
    drawLine(ML + 12, metaTop + 52, ML + CW - 12, metaTop + 52, COLORS.line, 0.5)
    drawText(
        `Perfil: ${payload.bussola.perfil} (${payload.bussola.familia})  ·  UF: ${payload.cliente.uf}  ·  Jornada: ${payload.jornada.marcosConcluidos}/6 marcos`,
        ML + 12,
        metaTop + 62,
        8.5,
        regular,
        COLORS.ink2,
        "left",
        CW - 24
    )

    // Resumo visual de 4 indicadores na capa
    y = metaTop + 110
    drawKpiRow([
        { label: "Patrimônio líquido", value: brl(derived.patrimonioTotalLiquido), sub: "Investido + reserva + imóveis líq." },
        { label: "Sobra mensal", value: brl(derived.sobraMensal), sub: `${pct(derived.taxaPoupanca * 100, 0)} das entradas` },
        { label: "Estratégia alvo", value: payload.bussola.perfil, sub: payload.bussola.familia, accent: true },
        {
            label: "Renda aos " + derived.retirementInput.idadeAposentadoria + " anos",
            value: brl(derived.retirementSim.rendaN),
            sub: `${pct(derived.pctRendaDesejada, 0)} da renda desejada`,
        },
    ])

    // Rodapé da capa: planejador responsável
    const footTop = H - 130
    drawLine(ML, footTop, ML + CW, footTop, COLORS.line, 0.8)
    drawText("PLANEJADOR RESPONSÁVEL", ML, footTop + 16, 7.5, bold, COLORS.muted)
    drawText(`${payload.planejador.nome}, ${payload.planejador.certificacao}`, ML, footTop + 30, 12, bold, COLORS.ink)
    drawText(`${payload.planejador.empresa} · ${payload.planejador.contato}`, ML, footTop + 47, 9, regular, COLORS.ink2)
    if (isPreview) {
        drawRect(ML, footTop + 72, CW, 24, COLORS.warningBg, COLORS.warning, 0.6)
        drawText(
            "PRÉVIA · NÃO PUBLICADO — Documento gerado para revisão interna antes da liberação ao cliente.",
            ML + 10,
            footTop + 80,
            8,
            bold,
            COLORS.warning
        )
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // ÍNDICE (Página 2 — reservada; preenchida após todas as seções)
    // ═══════════════════════════════════════════════════════════════════════════
    const tocPageIndex = addPage() - 1

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 1 · SUMÁRIO EXECUTIVO
    // ═══════════════════════════════════════════════════════════════════════════
    startSection(
        "1",
        "Visão geral",
        "Sumário executivo",
        `Síntese da posição patrimonial, fluxo de caixa, aderência da carteira e prioridades para os próximos 90 dias de ${payload.cliente.nome}.`
    )

    drawKpiRow([
        { label: "Patrimônio investido", value: brl(derived.totalCarteiraConsolidada), sub: `${payload.carteiras.length} carteira(s)` },
        {
            label: "Reserva de emergência",
            value: brl(payload.raioX.reserva.atual),
            sub: `Meta: ${brl(derived.reservaMeta)} (${payload.raioX.reserva.mesesMeta}m)`,
        },
        { label: "Capacidade de aporte", value: brl(derived.sobraMensal), sub: `${pct(derived.taxaPoupanca * 100, 1)} da renda` },
        {
            label: "Projeção aposentadoria",
            value: `${brl(derived.retirementSim.rendaN)}/mês`,
            sub: `${pct(derived.pctRendaDesejada, 0)} da meta aos ${derived.retirementInput.idadeAposentadoria} anos`,
            accent: true,
        },
    ])

    drawSubheading("Perfil do cliente e estrutura familiar")
    drawTable(
        [
            { label: "Campo", width: 150 },
            { label: "Informação", width: 355.28 },
        ],
        [
            ["Cliente / Idade", `${payload.cliente.nome} · ${payload.cliente.idade} anos`],
            ["Profissão / Vínculo", `${payload.cliente.profissao} · ${payload.cliente.vinculo}`],
            ["Estado civil / Regime de bens", `${payload.cliente.estadoCivil} · ${payload.cliente.regimeBens}`],
            [
                "UF / Dependentes",
                `${payload.cliente.uf} · ${
                    payload.cliente.dependentes.length > 0
                        ? payload.cliente.dependentes
                              .map((d) => `${d.nome}${d.idade ? ` (${d.idade} anos)` : ""}`)
                              .join(", ")
                        : "Nenhum dependente informado"
                }`,
            ],
            ["Estratégia Bússola / Suitability", `${payload.bussola.perfil} (${payload.bussola.familia}) · Suitability: ${payload.jornada.suitability}`],
        ],
        { compact: true }
    )

    drawSubheading("Situação dos 6 marcos da Jornada ARVO")
    const marcosStatusRows: string[][] = [
        [
            "Marco 1 · Raio-X",
            derived.reservaFalta <= 0.01 ? "Estruturado" : "Em ajuste",
            derived.reservaFalta <= 0.01
                ? `Reserva completa (${derived.reservaMesesAtuais.toFixed(1).replace(".", ",")} meses)`
                : `Faltam ${brl(derived.reservaFalta)} na reserva`,
        ],
        [
            "Marco 2 · Proteção",
            derived.totalLacunaSeguro <= 0 ? "Adequado" : "Atenção",
            derived.totalLacunaSeguro <= 0
                ? "Sem lacuna crítica de cobertura"
                : `Lacuna estimada de ${brl(derived.totalLacunaSeguro)}`,
        ],
        [
            "Marco 3 · Metas",
            payload.metas.length > 0 ? "Mapeado" : "Sem metas intermediárias",
            payload.metas.length > 0
                ? `${payload.metas.length} meta(s) · aporte sugerido ${brl(derived.totalAportesMetas)}/mês`
                : "Foco concentrado na aposentadoria",
        ],
        [
            "Marco 4 · Aposentadoria",
            derived.pctRendaDesejada >= 99.5 ? "No caminho" : "Requer calibração",
            `Base garantida: ${derived.retirementSim.mB === 0 ? "já garantida hoje" : derived.retirementSim.mB > 0 ? formatMonthOffset(derived.retirementSim.mB) : "após a idade-alvo"} · Plano ${pct(derived.pctRendaDesejada, 0)}`,
        ],
        [
            "Marco 5 · Fiscal",
            derived.pgblEspaco > 500 ? "Oportunidade aberta" : "Otimizado",
            payload.fiscal.declaracao === "Completa" && derived.pgblEspaco > 500
                ? `Espaço de ${brl(derived.pgblEspaco)}/ano em PGBL`
                : `Declaração ${payload.fiscal.declaracao}`,
        ],
        [
            "Marco 6 · Legado",
            derived.checklistConcluidos === derived.checklistTotal ? "Estruturado" : "Pendências",
            `${derived.checklistConcluidos}/${derived.checklistTotal} itens · custo estimado de inventário ${brl(derived.custoTotalInventario)}`,
        ],
    ]
    drawTable(
        [
            { label: "Marco", width: 135 },
            { label: "Situação", width: 110 },
            { label: "Síntese técnica", width: 260.28 },
        ],
        marcosStatusRows,
        { compact: true }
    )

    const topAcoes = payload.acoes.filter(([p]) => p === "Alta").slice(0, 4)
    if (topAcoes.length > 0) {
        drawRecommendationsBox(
            "Prioridades dos próximos 90 dias",
            topAcoes.map(([, acao, prazo, resp]) => `${acao} (${prazo} · ${resp})`)
        )
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 2 · MARCO 1 · RAIO-X
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[2]) {
        startSection(
            "2",
            "Marco 1",
            "Raio-X financeiro e fluxo de caixa",
            "Levantamento de entradas líquidas, gastos mensais, inflação pessoal, dimensionamento da reserva de emergência e passivos."
        )

        drawKpiRow([
            { label: "Entradas líquidas", value: brl(derived.totalEntradas), sub: "Mensal" },
            { label: "Gastos mensais", value: brl(derived.totalGastos), sub: `Inflação pessoal: ${pct(payload.raioX.inflacaoPessoal, 2)} (IPCA ${pct(payload.raioX.ipca, 2)})` },
            { label: "Sobra / Aporte", value: brl(derived.sobraMensal), sub: `Taxa de poupança: ${pct(derived.taxaPoupanca * 100, 1)}`, accent: true },
            {
                label: "Reserva atual",
                value: brl(payload.raioX.reserva.atual),
                sub: `Meta ${payload.raioX.reserva.mesesMeta}m: ${brl(derived.reservaMeta)}`,
            },
        ])

        if (payload.raioX.entradas.length > 0) {
            drawTable(
                [
                    { label: "Origem da receita", width: 280 },
                    { label: "Valor mensal", width: 120, align: "right" },
                    { label: "% do total", width: 105.28, align: "right" },
                ],
                payload.raioX.entradas.map(([nome, val]) => [
                    nome,
                    brl(val),
                    derived.totalEntradas > 0 ? pct((val / derived.totalEntradas) * 100, 1) : "0,0%",
                ]),
                { title: "Entradas mensais líquidas", totalRow: ["Total de entradas", brl(derived.totalEntradas), "100,0%"] }
            )
        }

        if (payload.raioX.gastos.length > 0) {
            drawTable(
                [
                    { label: "Categoria de gasto", width: 280 },
                    { label: "Valor mensal", width: 120, align: "right" },
                    { label: "% dos gastos", width: 105.28, align: "right" },
                ],
                payload.raioX.gastos.map(([nome, val]) => [
                    nome,
                    brl(val),
                    derived.totalGastos > 0 ? pct((val / derived.totalGastos) * 100, 1) : "0,0%",
                ]),
                { title: "Gastos mensais por categoria", totalRow: ["Total de gastos", brl(derived.totalGastos), "100,0%"] }
            )
        }

        drawParagraph(
            `Reserva de emergência: atual de ${brl(payload.raioX.reserva.atual)} (${payload.raioX.reserva.onde}) frente à meta técnica de ${brl(derived.reservaMeta)} (${payload.raioX.reserva.mesesMeta} meses de gastos para vínculo ${payload.cliente.vinculo}). ${derived.reservaFalta > 0 ? `Faltam ${brl(derived.reservaFalta)} para concluir a meta.` : "Meta integralmente atendida."}`
        )

        if (payload.raioX.dividas.length > 0) {
            drawTable(
                [
                    { label: "Passivo / Dívida", width: 170 },
                    { label: "Saldo devedor", width: 95, align: "right" },
                    { label: "Parcela/mês", width: 85, align: "right" },
                    { label: "Custo", width: 85 },
                    { label: "Término", width: 70.28 },
                ],
                payload.raioX.dividas.map(([n, s, p, c, t]) => [n, brl(s), brl(p), c, t]),
                {
                    title: "Dívidas e financiamentos ativos",
                    totalRow: ["Total de passivos", brl(derived.totalDividasSaldo), brl(derived.totalDividasParcela), "", ""],
                }
            )
        }

        drawRecommendationsBox("O que fazer · Marco 1", payload.recomendacoes.m1)
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 3 · MARCO 2 · PROTEÇÃO
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[3]) {
        startSection(
            "3",
            "Marco 2",
            "Proteção pessoal e gestão de riscos",
            "Comparativo entre o capital segurado recomendado e as coberturas contratadas hoje."
        )

        if (derived.protecaoLinhas.length > 0) {
            drawTable(
                [
                    { label: "Risco avaliado", width: 155 },
                    { label: "Necessário", width: 85, align: "right" },
                    { label: "Existente", width: 85, align: "right" },
                    { label: "Lacuna", width: 85, align: "right" },
                    { label: "Observação", width: 95.28 },
                ],
                derived.protecaoLinhas.map((l) => [
                    l.risco,
                    brl(l.necessario),
                    brl(l.existente),
                    l.lacuna > 0 ? brl(l.lacuna) : "Coberto",
                    l.observacao,
                ]),
                { title: "Matriz de proteção familiar e de renda" }
            )
        }

        drawParagraph(`Assistência à saúde: ${payload.protecao.saude}.`)
        drawRecommendationsBox("O que fazer · Marco 2", payload.recomendacoes.m2)
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 4 · MARCO 3 · METAS
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[4]) {
        startSection(
            "4",
            "Marco 3",
            "Metas patrimoniais e distribuição dos aportes",
            "Dimensionamento do aporte mensal necessário por objetivo e alocação sugerida da capacidade de poupança."
        )

        if (derived.metasCalculadas.length > 0) {
            drawTable(
                [
                    { label: "Meta", width: 165 },
                    { label: "Ano-alvo", width: 55, align: "center" },
                    { label: "Valor alvo", width: 95, align: "right" },
                    { label: "Carteira", width: 70, align: "center" },
                    { label: "Aporte/mês", width: 120.28, align: "right" },
                ],
                derived.metasCalculadas.map((m) => [
                    m.nome,
                    String(m.ano),
                    brl(m.valor),
                    m.carteira,
                    brl(m.aporteMensalNecessario),
                ]),
                {
                    title: "Cronograma de metas",
                    totalRow: ["Total mensal para metas", "", "", "", brl(derived.totalAportesMetas)],
                }
            )
        }

        if (payload.distribuicaoAportes.length > 0) {
            drawTable(
                [
                    { label: "Destino do aporte mensal", width: 295 },
                    { label: "Valor mensal", width: 115, align: "right" },
                    { label: "% do aporte", width: 95.28, align: "right" },
                ],
                payload.distribuicaoAportes.map(([dest, val]) => [
                    dest,
                    brl(val),
                    derived.totalDistribuicaoAportes > 0
                        ? pct((val / derived.totalDistribuicaoAportes) * 100, 1)
                        : "0,0%",
                ]),
                {
                    title: "Distribuição mensal sugerida dos aportes",
                    totalRow: ["Total alocado por mês", brl(derived.totalDistribuicaoAportes), "100,0%"],
                }
            )
        }

        drawRecommendationsBox("O que fazer · Marco 3", payload.recomendacoes.m3)
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 5 · MARCO 4 · APOSENTADORIA (BASE + PLANO)
    // ═══════════════════════════════════════════════════════════════════════════
    startSection(
        "5",
        "Marco 4",
        "Aposentadoria · Base e plano patrimonial",
        `Simulação unificada (motor ARVO) com carteira ${derived.retirementInput.usarTaxaPropria ? `taxa própria (${pct(derived.retirementInput.taxaPropria, 1)} real)` : derived.retirementInput.carteira}, deságio de ${pct(derived.retirementInput.desagio, 1).replace("%", " p.p.")} e inflação de ${pct(derived.retirementInput.inflacao, 1)} a.a.`
    )

    const sim = derived.retirementSim
    const inp = derived.retirementInput
    const baseGarantidaTexto =
        sim.mB === 0
            ? "Já garantida hoje"
            : sim.mB > 0
            ? `${formatMonthOffset(sim.mB)} (${formatTempoMeses(sim.mB)})`
            : "Não alcançada até a idade-alvo"

    drawKpiRow([
        {
            label: "Aposentadoria base",
            value: inp.prazoBaseMeses === 0 ? brl(sim.pvB) : `${brl(sim.apB)}/mês`,
            sub:
                inp.prazoBaseMeses === 0
                    ? `À vista hoje (falta ${brl(sim.vista)})`
                    : `Durante ${sim.Me} meses · renda ${brl(inp.rendaBase)}/mês`,
        },
        { label: "Base garantida em", value: baseGarantidaTexto, sub: `Capital base: ${brl(sim.CB)}` },
        {
            label: `Renda projetada (${inp.idadeAposentadoria} anos)`,
            value: `${brl(sim.rendaN)}/mês`,
            sub: `${pct(derived.pctRendaDesejada, 0)} de ${brl(inp.rendaDesejada)}/mês`,
            accent: true,
        },
        {
            label: "Retorno real líquido",
            value: `IPCA + ${pct(sim.ra * 100, 2)}`,
            sub: `Equivalente nominal: ${pct(sim.nominalAnnual * 100, 1)} a.a.`,
        },
    ])

    drawParagraph(
        sim.mB === 0
            ? `Com o patrimônio atual de ${brl(inp.patrimonioInicial)}, a aposentadoria base de ${brl(inp.rendaBase)}/mês já está garantida hoje. Todo o aporte mensal de ${brl(inp.aporteMensal)} segue diretamente para a Fase 2 (construção do plano patrimonial).`
            : sim.mB > 0
            ? `Com o aporte atual de ${brl(inp.aporteMensal)}/mês, a base fica garantida em ${formatMonthOffset(sim.mB)}, aos ${Math.floor(inp.idadeAtual + sim.mB / 12)} anos. Daí em diante, todo aporte vai para o plano patrimonial (capital alvo: ${brl(sim.CD)}).`
            : `Mantendo o aporte atual de ${brl(inp.aporteMensal)}/mês, o patrimônio projetado aos ${inp.idadeAposentadoria} anos chega a ${brl(sim.PN)} em poder de compra de hoje (${brl(sim.PN * sim.nominalFactor)} nominais), abaixo do capital da base (${brl(sim.CB)}).`
    )

    drawRetirementChart()

    drawTable(
        [
            { label: "Carteira ARVO", width: 95 },
            { label: "Hist. 36m", width: 70, align: "right" },
            { label: "Retorno real", width: 85, align: "right" },
            { label: inp.prazoBaseMeses === 0 ? "Valor hoje base" : `Aporte base (${sim.Me}m)`, width: 105, align: "right" },
            { label: "Base garantida", width: 75, align: "center" },
            { label: "Renda plano", width: 75.28, align: "right" },
        ],
        derived.retirementSensitivity.map((s) => [
            s.nome,
            pct(s.historico36m, 1),
            `IPCA + ${pct(s.retornoReal, 2)}`,
            inp.prazoBaseMeses === 0 ? brl(s.sim.pvB) : brl(s.sim.apB),
            s.sim.mB === 0 ? "Hoje" : s.sim.mB > 0 ? formatMonthOffset(s.sim.mB) : "Após meta",
            brl(s.sim.rendaN),
        ]),
        { title: "Sensibilidade por carteira ARVO (mesmo aporte e horizonte)", compact: true }
    )

    drawRecommendationsBox("O que fazer · Marco 4", payload.recomendacoes.m4)

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 6 · ESTRATÉGIA (BÚSSOLA)
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[6]) {
        startSection(
            "6",
            "Estratégia recomendada",
            `Bússola ARVO · Carteira ${payload.bussola.perfil}`,
            `${payload.bussola.familia} · Volatilidade: ${payload.bussola.volatilidade} · Histórico: ${payload.bussola.historico}`
        )

        drawParagraph(payload.bussola.descricao)

        // Barra empilhada de alocação alvo por classe
        ensureSpace(58)
        drawSubheading("Alocação alvo por classe de ativo")
        const barH = 16
        let bx = ML
        for (const [, peso, cor] of payload.bussola.classes) {
            const segW = (CW * peso) / 100
            if (segW > 0.5) {
                drawRect(bx, y, segW, barH, hexToRgb(cor))
                bx += segW
            }
        }
        y += barH + 8
        // Legenda em 3 colunas
        const legColW = CW / 3
        payload.bussola.classes.forEach(([cls, peso, cor], idx) => {
            const col = idx % 3
            const row = Math.floor(idx / 3)
            const lx = ML + col * legColW
            const ly = y + row * 14
            drawRect(lx, ly + 2, 7, 7, hexToRgb(cor))
            drawText(`${cls}: ${pct(peso, 1)}`, lx + 11, ly, 8.2, regular, COLORS.ink, "left", legColW - 14)
        })
        y += Math.ceil(payload.bussola.classes.length / 3) * 14 + 12

        const baseAlvoTotal = derived.totalCarteiraConsolidada > 0 ? derived.totalCarteiraConsolidada : derived.retirementInput.patrimonioInicial
        drawTable(
            [
                { label: "Ativo recomendado", width: 195 },
                { label: "Classe", width: 105 },
                { label: "Gestora", width: 85 },
                { label: "Peso alvo", width: 55, align: "right" },
                { label: "Valor alvo", width: 65.28, align: "right" },
            ],
            payload.bussola.ativos.map(([ativo, classe, gestora, peso]) => [
                ativo,
                classe,
                gestora,
                pct(peso, 1),
                baseAlvoTotal > 0 ? brl((baseAlvoTotal * peso) / 100) : "-",
            ]),
            {
                title: "Composição da carteira recomendada",
                totalRow: [
                    "Total da carteira modelo",
                    "",
                    "",
                    "100,0%",
                    baseAlvoTotal > 0 ? brl(baseAlvoTotal) : "-",
                ],
                compact: true,
            }
        )
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 7 · CARTEIRA CONSOLIDADA
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[7]) {
        startSection(
            "7",
            "Diagnóstico da carteira",
            "Carteira consolidada e rebalanceamento",
            `Patrimônio total consolidado de ${brl(derived.totalCarteiraConsolidada)} distribuído em ${payload.carteiras.length} carteira(s). Ajustes abaixo de 2 pontos percentuais são considerados em dia.`
        )

        drawTable(
            [
                { label: "Instituição / Carteira", width: 255 },
                { label: "Ativos", width: 60, align: "center" },
                { label: "Valor consolidado", width: 110, align: "right" },
                { label: "% do total", width: 80.28, align: "right" },
            ],
            derived.totalPorInstituicao.map((c) => [
                `${c.instituicao} · ${c.nome}`,
                String(c.ativos.length),
                brl(c.valor),
                pct(c.pctTotal, 1),
            ]),
            {
                title: "Resumo por instituição",
                totalRow: [
                    "Total consolidado",
                    String(derived.ativosConsolidados.length),
                    brl(derived.totalCarteiraConsolidada),
                    "100,0%",
                ],
                compact: true,
            }
        )

        drawTable(
            [
                { label: "Classe", width: 125 },
                { label: "Atual", width: 62, align: "right" },
                { label: "Alvo", width: 62, align: "right" },
                { label: "Desvio", width: 65, align: "right" },
                { label: "Ajuste (R$)", width: 105, align: "right" },
                { label: "Situação", width: 86.28, align: "center" },
            ],
            derived.alocacaoPorClasse.map((a) => [
                a.classe,
                pct(a.pesoAtual, 1),
                pct(a.pesoAlvo, 1),
                `${a.ajustePp >= 0 ? "+" : ""}${a.ajustePp.toFixed(1).replace(".", ",")} p.p.`,
                a.status === "Em dia" ? "-" : `${a.valorAjuste >= 0 ? "+" : ""}${brl(a.valorAjuste)}`,
                a.status,
            ]),
            { title: "Alocação atual × alvo da Bússola", compact: true }
        )

        drawTable(
            [
                { label: "Ativo consolidado", width: 235 },
                { label: "Classe", width: 110 },
                { label: "Valor total", width: 95, align: "right" },
                { label: "% total", width: 65.28, align: "right" },
            ],
            derived.ativosConsolidados.map((a) => [a.ativo, a.classe, brl(a.valor), pct(a.pctTotal, 1)]),
            {
                title: "Posição consolidada por ativo",
                totalRow: ["Total consolidado", "", brl(derived.totalCarteiraConsolidada), "100,0%"],
                compact: true,
            }
        )

        drawRecommendationsBox("O que fazer · Rebalanceamento", payload.recomendacoes.carteira)
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 8 · CARTEIRAS POR INSTITUIÇÃO (§8.7: seguem na mesma página enquanto couberem)
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[8]) {
        startSection(
            "8",
            "Detalhamento por custódia",
            "Carteiras por instituição",
            "Abertura individual dos ativos por banco ou corretora, mostrando participação dentro da carteira e no patrimônio investido total."
        )

        for (const cart of derived.totalPorInstituicao) {
            drawTable(
                [
                    { label: "Ativo", width: 215 },
                    { label: "Classe", width: 100 },
                    { label: "Valor (R$)", width: 85, align: "right" },
                    { label: "% carteira", width: 52, align: "right" },
                    { label: "% total", width: 53.28, align: "right" },
                ],
                cart.ativos.map((a) => [
                    a.ativo,
                    a.classe,
                    brl(a.valor),
                    pct(a.pctCarteira, 1),
                    pct(a.pctTotal, 1),
                ]),
                {
                    title: `${cart.instituicao} — ${cart.nome} (${brl(cart.valor)})`,
                    totalRow: ["Subtotal da carteira", "", brl(cart.valor), "100,0%", pct(cart.pctTotal, 1)],
                    compact: true,
                }
            )
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 9 · MARCO 5 · FISCAL
    // ═══════════════════════════════════════════════════════════════════════════
    startSection(
        "9",
        "Marco 5",
        "Inteligência fiscal e eficiência tributária",
        "Avaliação do modelo de declaração do IR, limite dedutível em PGBL, ativos isentos e enquadramento societário."
    )

    drawKpiRow([
        { label: "Modelo de declaração", value: payload.fiscal.declaracao, sub: `Alíquota marginal: ${pct(payload.fiscal.aliquotaMarginal, 1)}` },
        { label: "Renda tributável anual", value: brl(payload.fiscal.rendaTributavelAnual), sub: "Base para teto PGBL (12%)" },
        { label: "Limite dedutível PGBL", value: brl(derived.pgblLimite), sub: `Atual: ${brl(payload.fiscal.pgblAtual)}` },
        {
            label: "IR diferido potencial",
            value: `${brl(derived.irDiferidoAnual)}/ano`,
            sub: derived.pgblEspaco > 0 ? `Espaço: ${brl(derived.pgblEspaco)}/ano` : "Teto utilizado ou não aplicável",
            accent: true,
        },
    ])

    drawParagraph(`Estrutura societária e rendimentos: ${payload.fiscal.societario}.`)
    drawParagraph(
        `Ativos isentos mapeados: ${payload.fiscal.isentos.length > 0 ? payload.fiscal.isentos.join(", ") : "Nenhum título isento informado (avaliar LCI, LCA, CRI, CRA e debêntures incentivadas dentro da carteira)."}`
    )
    drawRecommendationsBox("O que fazer · Marco 5", payload.recomendacoes.m5)

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 10 · MARCO 6 · LEGADO
    // ═══════════════════════════════════════════════════════════════════════════
    if (derived.hasSection[10]) {
        startSection(
            "10",
            "Marco 6",
            "Legado e estrutura sucessória",
            `Análise de liquidez sucessória, estimativa de ITCMD (${pct(payload.legado.aliquotaItcmd, 1)}) e custos de inventário (${pct(payload.legado.custosInventario, 1)}), e governança familiar.`
        )

        drawKpiRow([
            { label: "Patrimônio inventariável", value: brl(derived.patrimonioInventariavel), sub: "Imóveis líq. + invest. - VGBL + reserva" },
            { label: `ITCMD estimado (${pct(payload.legado.aliquotaItcmd, 1)})`, value: brl(derived.custoItcmd), sub: `UF referência: ${payload.cliente.uf}` },
            { label: `Custas e honorários (${pct(payload.legado.custosInventario, 1)})`, value: brl(derived.custoHonorarios), sub: "Estimativa processual" },
            { label: "Custo total de inventário", value: brl(derived.custoTotalInventario), sub: `VGBL fora inventário: ${brl(payload.legado.vgblForaInventario)}`, accent: true },
        ])

        if (payload.legado.imoveis.length > 0) {
            drawTable(
                [
                    { label: "Imóvel / Bem", width: 225 },
                    { label: "Valor de mercado", width: 95, align: "right" },
                    { label: "Saldo devedor", width: 90, align: "right" },
                    { label: "Valor líquido", width: 95.28, align: "right" },
                ],
                payload.legado.imoveis.map(([bem, v, d]) => [bem, brl(v), brl(d), brl(Math.max(0, v - d))]),
                {
                    title: "Bens imóveis considerados",
                    totalRow: ["Total imobiliário", brl(derived.imoveisBruto), brl(derived.imoveisDivida), brl(derived.imoveisLiquido)],
                    compact: true,
                }
            )
        }

        if (payload.legado.checklist.length > 0) {
            drawTable(
                [
                    { label: "Item de governança sucessória", width: 390 },
                    { label: "Situação", width: 115.28, align: "center" },
                ],
                payload.legado.checklist.map(([item, feito]) => [item, feito ? "Concluído" : "Pendente"]),
                { title: "Checklist de governança familiar", compact: true }
            )
        }

        drawRecommendationsBox("O que fazer · Marco 6", payload.recomendacoes.m6)
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 11 · PLANO DE AÇÃO
    // ═══════════════════════════════════════════════════════════════════════════
    startSection(
        "11",
        "Execução",
        "Plano de ação",
        `Lista priorizada de decisões revisadas pelo planejador. Próxima revisão programada: ${payload.documento.proximaRevisao}.`
    )

    drawTable(
        [
            { label: "Prioridade", width: 65, align: "center" },
            { label: "Ação recomendada", width: 245 },
            { label: "Prazo", width: 80 },
            { label: "Responsável", width: 80 },
            { label: "Feito", width: 35.28, align: "center" },
        ],
        payload.acoes.map(([prio, acao, prazo, resp]) => [prio, acao, prazo, resp, "[  ]"]),
        { title: "Cronograma de implementação" }
    )

    drawRecommendationsBox("Acompanhamento contínuo", [
        `Próxima revisão trimestral prevista para ${payload.documento.proximaRevisao}.`,
        "Sempre que houver mudança de renda, estrutura familiar, aquisição relevante ou alteração de objetivo, atualizar os marcos na plataforma antes da reunião.",
    ])

    // ═══════════════════════════════════════════════════════════════════════════
    // SEÇÃO 12 · PREMISSAS E AVISOS
    // ═══════════════════════════════════════════════════════════════════════════
    startSection(
        "12",
        "Transparência e metodologia",
        "Premissas, fórmulas e avisos legais",
        "Documentação das premissas matemáticas utilizadas e limites do planejamento financeiro."
    )

    const formulas = [
        "Retorno real líquido da carteira: (1 + retorno histórico 36 meses) / (1 + inflação) - 1 - deságio. Capitalização mensal pela taxa equivalente (1 + ra)^(1/12) - 1.",
        "Capital necessário na aposentadoria: modo preservar = renda mensal × 12 / taxa anual de retirada; modo consumir = valor presente da série de retiradas até a idade-limite.",
        "Base garantida: primeiro mês em que o patrimônio projetado atinge ou supera o valor presente do capital da base trazido à taxa real mensal.",
        "Reserva de emergência: gastos mensais × 6 meses (vínculos estáveis) ou × 12 meses (renda variável / PJ / empresário).",
        "Metas patrimoniais: aporte mensal = valor da meta / fator de acumulação composto na carteira atribuída à meta.",
        "Rebalanceamento: desvio = peso alvo da Bússola - peso atual consolidado. Desvios inferiores a 2 pontos percentuais são considerados em dia.",
        "Eficiência fiscal (PGBL): teto dedutível de 12% da renda tributável anual exclusivo para declaração completa; IR diferido = espaço adicional × alíquota marginal.",
        "Sucessão: patrimônio inventariável = imóveis líquidos + investimentos consolidados - VGBL + reserva; custo estimado = patrimônio × (ITCMD + custas de inventário).",
    ]
    for (const f of formulas) {
        drawParagraph(`· ${f}`, 8.5, COLORS.ink2)
    }

    drawSubheading("Avisos legais")
    drawParagraph(
        "Este documento reflete o planejamento financeiro elaborado em modelo fee-only (remuneração transparente e livre de comissões de produtos), com base nas informações declaradas pelo cliente na data-base indicada. Projeções de acumulação e renda são simulações condicionais às premissas adotadas e não representam garantia de rentabilidade futura. Rentabilidade passada não garante resultados futuros. Recomendações jurídicas ou tributárias específicas devem ser validadas junto a advogado ou contador habilitado.",
        8.2,
        COLORS.muted
    )

    ensureSpace(88)
    y += 18
    const sigW = (CW - 32) / 2
    drawLine(ML, y + 36, ML + sigW, y + 36, COLORS.line, 0.8)
    drawText(`${payload.planejador.nome}, ${payload.planejador.certificacao}`, ML, y + 42, 9, bold, COLORS.ink)
    drawText(payload.planejador.empresa, ML, y + 55, 8, regular, COLORS.muted)

    drawLine(ML + sigW + 32, y + 36, ML + CW, y + 36, COLORS.line, 0.8)
    drawText(payload.cliente.nome, ML + sigW + 32, y + 42, 9, bold, COLORS.ink, "left", sigW)
    drawText(`Ciente em ____/____/________`, ML + sigW + 32, y + 55, 8, regular, COLORS.muted)

    // ═══════════════════════════════════════════════════════════════════════════
    // PREENCHE O ÍNDICE (Página 2) COM OS NÚMEROS DE PÁGINA REAIS
    // ═══════════════════════════════════════════════════════════════════════════
    page = doc.getPage(tocPageIndex)
    y = CONTENT_TOP + 8
    drawText("SUMÁRIO DO DOCUMENTO", ML, y, 7.5, bold, COLORS.primary)
    y += 14
    drawText("Índice", ML, y, 20, bold, COLORS.ink)
    y += 28
    drawLine(ML, y, ML + CW, y, COLORS.line, 0.8)
    y += 16

    for (const entry of tocEntries) {
        drawText(entry.title, ML, y, 10.5, regular, COLORS.ink, "left", CW - 60)
        drawText(String(entry.pageNumber), ML + CW - 40, y, 10.5, bold, COLORS.primary, "right", 40)
        drawLine(ML, y + 17, ML + CW, y + 17, COLORS.lineSoft, 0.5)
        y += 26
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // 2ª PASSADA: CABEÇALHO E RODAPÉ COM "PÁGINA X DE N" EM TODAS AS PÁGINAS INTERNAS
    // ═══════════════════════════════════════════════════════════════════════════
    const totalPages = doc.getPageCount()
    const dataBaseBr = formatDataBaseBr(payload.documento.dataBase)
    for (let i = 1; i < totalPages; i++) {
        page = doc.getPage(i)
        // Cabeçalho
        drawText("ARVO", ML, 24, 11, bold, COLORS.ink)
        drawText(
            `Planejamento financeiro completo · ${payload.cliente.nome}`,
            ML + 46,
            26,
            8,
            regular,
            COLORS.muted,
            "left",
            CW - 46
        )
        drawLine(ML, 44, ML + CW, 44, COLORS.line, 0.6)

        // Rodapé
        const fy = H - 32
        drawLine(ML, fy - 8, ML + CW, fy - 8, COLORS.line, 0.6)
        const leftFoot = isPreview
            ? `Prévia · não publicado  ·  Data-base ${dataBaseBr}  ·  v${payload.documento.versao}`
            : payload.documento.exemplo
            ? `Dados de exemplo  ·  Data-base ${dataBaseBr}  ·  v${payload.documento.versao}`
            : `ARVO  ·  Data-base ${dataBaseBr}  ·  Versão v${payload.documento.versao}`
        drawText(leftFoot, ML, fy, 7.5, isPreview ? bold : regular, isPreview ? COLORS.warning : COLORS.muted, "left", CW - 90)
        drawText(`Página ${i + 1} de ${totalPages}`, ML + CW - 85, fy, 7.5, bold, COLORS.muted, "right", 85)
    }

    return doc.save()
}
