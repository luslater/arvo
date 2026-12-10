/**
 * Formatação oficial ARVO em pt-BR (vírgula decimal, R$, plurais).
 * Usar em toda a interface no lugar de .toFixed() direto no JSX.
 */

export const brl = (v: number, dec = 0): string => {
    const safe = Number.isFinite(v) ? v : 0
    return safe.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
    })
}

export const pct = (v: number, dec = 2): string => {
    const safe = Number.isFinite(v) ? v : 0
    return (
        safe.toLocaleString("pt-BR", {
            minimumFractionDigits: dec,
            maximumFractionDigits: dec,
        }) + "%"
    )
}

export const signedPct = (v: number, dec = 2): string => {
    const safe = Number.isFinite(v) ? v : 0
    const prefix = safe > 0 ? "+" : ""
    return prefix + pct(safe, dec)
}

export const num = (v: number, dec = 1): string => {
    const safe = Number.isFinite(v) ? v : 0
    return safe.toLocaleString("pt-BR", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
    })
}

export const anos = (n: number): string => {
    const rounded = Math.round(Number.isFinite(n) ? n : 0)
    return `${rounded.toLocaleString("pt-BR")} ${rounded === 1 ? "ano" : "anos"}`
}

export const meses = (n: number, dec = 1): string => {
    const safe = Number.isFinite(n) ? n : 0
    const isOne = Math.abs(safe - 1) < 1e-6
    return `${num(safe, dec)} ${isOne ? "mês" : "meses"}`
}
