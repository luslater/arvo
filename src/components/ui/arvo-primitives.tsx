"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/* ─── PageHeader ────────────────────────────────────────────────────────────
 * Eyebrow (opcional, com barra inclinada "/") + H1 32px Inter Tight 600 (peso único)
 * + descrição 16px --arvo-muted (máx. 64ch) + ações à direita.
 */
export interface PageHeaderProps {
    eyebrow?: string
    title: string
    description?: React.ReactNode
    actions?: React.ReactNode
    className?: string
}

export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
    return (
        <header className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)}>
            <div className="space-y-2 min-w-0">
                {eyebrow && <p className="arvo-eyebrow">{eyebrow}</p>}
                <h1 className="font-display text-[28px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--arvo-ink)]">
                    {title}
                </h1>
                {description && (
                    <p className="text-[15px] sm:text-base leading-relaxed text-[var(--arvo-muted)] max-w-[64ch]">
                        {description}
                    </p>
                )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </header>
    )
}

/* ─── Kpi ───────────────────────────────────────────────────────────────────
 * Rótulo 12px eyebrow cinza + valor 24px (ou 44px em variant="hero") Inter Tight 600 .num
 * + apoio 13px + ícone opcional 16px em quadrado --arvo-primary-tint.
 */
export interface KpiProps {
    label: string
    value: React.ReactNode
    support?: React.ReactNode
    icon?: React.ReactNode
    variant?: "default" | "hero"
    tone?: "ink" | "primary" | "positive" | "attention" | "negative"
    surface?: "card" | "tint" | "plain"
    className?: string
    onClick?: () => void
}

const TONE_CLASS: Record<NonNullable<KpiProps["tone"]>, string> = {
    ink: "text-[var(--arvo-ink)]",
    primary: "text-[var(--arvo-primary)]",
    positive: "text-[var(--arvo-positive)]",
    attention: "text-[var(--arvo-attention)]",
    negative: "text-[var(--arvo-negative)]",
}

export function Kpi({
    label,
    value,
    support,
    icon,
    variant = "default",
    tone = "ink",
    surface = "card",
    className,
    onClick,
}: KpiProps) {
    const surfaceClass =
        surface === "card"
            ? "rounded-[16px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] shadow-[var(--arvo-shadow)] p-5 sm:p-6"
            : surface === "tint"
                ? "rounded-[16px] border border-[var(--arvo-line)] bg-[var(--arvo-primary-tint)] p-5 sm:p-6"
                : ""

    const Comp = onClick ? "button" : "div"
    return (
        <Comp
            type={onClick ? "button" : undefined}
            onClick={onClick}
            className={cn(
                "flex flex-col text-left min-w-0",
                surfaceClass,
                onClick && "cursor-pointer transition-colors hover:border-[var(--arvo-primary)]",
                className
            )}
        >
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-muted)]">
                    {label}
                </span>
                {icon && (
                    <span className="w-8 h-8 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center shrink-0">
                        {icon}
                    </span>
                )}
            </div>
            <div
                className={cn(
                    "font-display font-semibold tracking-[-0.02em] num mt-2 leading-[1.08]",
                    variant === "hero" ? "text-[36px] sm:text-[44px]" : "text-2xl",
                    TONE_CLASS[tone]
                )}
            >
                {value}
            </div>
            {support && (
                <div className="text-[13px] leading-snug text-[var(--arvo-muted)] mt-1.5">
                    {support}
                </div>
            )}
        </Comp>
    )
}

/* ─── Segmented ─────────────────────────────────────────────────────────────
 * Controle segmentado único: fundo --arvo-paper, item ativo branco com sombra leve.
 */
export interface SegmentedOption<T extends string | number> {
    value: T
    label: string
    badge?: string
}

export interface SegmentedProps<T extends string | number> {
    options: readonly SegmentedOption<T>[]
    value: T
    onChange: (value: T) => void
    size?: "sm" | "md"
    className?: string
    ariaLabel?: string
}

export function Segmented<T extends string | number>({
    options,
    value,
    onChange,
    size = "md",
    className,
    ariaLabel,
}: SegmentedProps<T>) {
    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            className={cn(
                "inline-flex flex-wrap items-center gap-1 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] p-1",
                className
            )}
        >
            {options.map((opt) => {
                const active = opt.value === value
                return (
                    <button
                        key={String(opt.value)}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            "inline-flex items-center gap-1.5 rounded-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                            size === "sm" ? "px-3 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
                            active
                                ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] shadow-[var(--arvo-shadow-control)]"
                                : "text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)]"
                        )}
                    >
                        <span>{opt.label}</span>
                        {opt.badge && (
                            <span className="text-xs font-medium text-[var(--arvo-muted)]">{opt.badge}</span>
                        )}
                    </button>
                )
            })}
        </div>
    )
}

/* ─── EmptyState ────────────────────────────────────────────────────────────
 * Ícone de linha em quadrado tint + uma frase + ação opcional. Sem setas "↓".
 */
export interface EmptyStateProps {
    icon: React.ReactNode
    title?: string
    description: string
    action?: React.ReactNode
    className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
    return (
        <div
            className={cn(
                "flex flex-col items-center justify-center text-center rounded-[16px] border border-[var(--arvo-line)] bg-[var(--arvo-surface)] p-8 sm:p-10",
                className
            )}
        >
            <div className="w-12 h-12 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center mb-4">
                {icon}
            </div>
            {title && (
                <h3 className="font-display text-lg font-semibold text-[var(--arvo-ink)] mb-1">
                    {title}
                </h3>
            )}
            <p className="text-sm text-[var(--arvo-muted)] max-w-md leading-relaxed">
                {description}
            </p>
            {action && <div className="mt-5">{action}</div>}
        </div>
    )
}

/* ─── DataTable ─────────────────────────────────────────────────────────────
 * Cabeçalho 12px eyebrow cinza; linhas 14px; números à direita .num; divisória --arvo-line-soft.
 */
export interface DataTableColumn<T> {
    key: string
    header: string
    align?: "left" | "right" | "center"
    numeric?: boolean
    render: (row: T, index: number) => React.ReactNode
    className?: string
}

export interface DataTableProps<T> {
    columns: DataTableColumn<T>[]
    data: T[]
    rowKey: (row: T, index: number) => string | number
    className?: string
}

export function DataTable<T>({ columns, data, rowKey, className }: DataTableProps<T>) {
    return (
        <div className={cn("w-full overflow-x-auto", className)}>
            <table className="w-full border-collapse text-left">
                <thead>
                    <tr className="border-b border-[var(--arvo-line)]">
                        {columns.map((col) => (
                            <th
                                key={col.key}
                                className={cn(
                                    "py-3 px-3 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-muted)] whitespace-nowrap",
                                    col.align === "right" && "text-right",
                                    col.align === "center" && "text-center",
                                    col.className
                                )}
                            >
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-[var(--arvo-line-soft)] text-sm text-[var(--arvo-ink-2)]">
                    {data.map((row, idx) => (
                        <tr key={rowKey(row, idx)} className="hover:bg-[var(--arvo-paper)]/60 transition-colors">
                            {columns.map((col) => (
                                <td
                                    key={col.key}
                                    className={cn(
                                        "py-3 px-3",
                                        col.align === "right" && "text-right",
                                        col.align === "center" && "text-center",
                                        col.numeric && "num font-medium text-[var(--arvo-ink)]",
                                        col.className
                                    )}
                                >
                                    {col.render(row, idx)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

/* ─── ChartTheme ────────────────────────────────────────────────────────────
 * Tema único de gráficos (Recharts e SVG) em todo o site e plataforma.
 */
export const ARVO_CHART_THEME = {
    grid: "#E6EAEC",
    tick: { fontSize: 12, fill: "#5B6B75", fontFamily: "Inter, system-ui, sans-serif" },
    tooltipStyle: {
        borderRadius: "12px",
        border: "1px solid #DDE1E3",
        boxShadow: "0 1px 2px rgba(18, 48, 68, 0.04), 0 8px 24px rgba(18, 48, 68, 0.06)",
        backgroundColor: "#FFFFFF",
        fontSize: "13px",
        fontFamily: "Inter, system-ui, sans-serif",
    },
    tooltipLabelStyle: {
        color: "#123044",
        fontWeight: 600,
        marginBottom: "4px",
    },
    portfolios: {
        Abrigo: "#BFA075",
        Ritmo: "#4FA080",
        "Visão": "#123044",
        Oceano: "#2B6E76",
    } as Record<string, string>,
    references: {
        CDI: "#8A918A",
        IPCA: "#A0772F",
        IBOV: "#5B6B75",
    },
    classes: {
        rendaFixa: "#123044",
        inflacao: "#2B6E76",
        multimercado: "#4FA080",
        acoesBrasil: "#7FA9AE",
        internacional: "#BFA075",
        caixa: "#C9D6D8",
    },
} as const

export const ChartTheme = ARVO_CHART_THEME
