import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 transition-colors",
    {
        variants: {
            variant: {
                default: "border-transparent bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)]",
                primary: "border-transparent bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)]",
                neutral: "border-[var(--arvo-line)] bg-[var(--arvo-paper)] text-[var(--arvo-ink-2)]",
                secondary: "border-[var(--arvo-line)] bg-[var(--arvo-paper)] text-[var(--arvo-ink-2)]",
                positive: "border-transparent bg-[var(--arvo-positive-tint)] text-[var(--arvo-positive)]",
                attention: "border-transparent bg-[var(--arvo-attention-tint)] text-[var(--arvo-attention)]",
                negative: "border-transparent bg-[var(--arvo-negative-tint)] text-[var(--arvo-negative)]",
                destructive: "border-transparent bg-[var(--arvo-negative-tint)] text-[var(--arvo-negative)]",
                outline: "border-[var(--arvo-line)] bg-[var(--arvo-surface)] text-[var(--arvo-ink)]",
            },
        },
        defaultVariants: {
            variant: "primary",
        },
    }
)

export interface BadgeProps
    extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> { }

function Badge({ className, variant, ...props }: BadgeProps) {
    return (
        <div className={cn(badgeVariants({ variant }), className)} {...props} />
    )
}

export { Badge, badgeVariants }
