import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--arvo-primary)] disabled:pointer-events-none disabled:opacity-50",
    {
        variants: {
            variant: {
                default: "bg-[var(--arvo-primary)] text-white hover:bg-[var(--arvo-primary-hover)]",
                primary: "bg-[var(--arvo-primary)] text-white hover:bg-[var(--arvo-primary-hover)]",
                conclude: "bg-[var(--arvo-navy)] text-[var(--arvo-paper)] hover:bg-[var(--arvo-navy-hover)]",
                secondary:
                    "border border-[var(--arvo-line)] bg-[var(--arvo-surface)] text-[var(--arvo-ink)] hover:border-[var(--arvo-line-hover)] hover:bg-[var(--arvo-paper)]",
                outline:
                    "border border-[var(--arvo-line)] bg-[var(--arvo-surface)] text-[var(--arvo-ink)] hover:border-[var(--arvo-line-hover)] hover:bg-[var(--arvo-paper)]",
                ghost: "bg-transparent text-[var(--arvo-primary)] hover:bg-[var(--arvo-primary-tint)]",
                destructive:
                    "bg-[var(--arvo-negative)] text-white hover:opacity-90",
                link: "text-[var(--arvo-primary)] underline-offset-4 hover:underline",
                premium: "bg-[var(--arvo-primary)] text-white hover:bg-[var(--arvo-primary-hover)]",
            },
            size: {
                default: "h-11 px-5 text-sm",
                sm: "h-9 px-3.5 text-xs",
                compact: "h-9 px-3.5 text-sm",
                lg: "h-12 px-6 text-base",
                icon: "h-10 w-10",
            },
        },
        defaultVariants: {
            variant: "primary",
            size: "default",
        },
    }
)

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
    asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, ...props }, ref) => {
        const Comp = asChild ? Slot : "button"
        return (
            <Comp
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                {...props}
            />
        )
    }
)
Button.displayName = "Button"

export { Button, buttonVariants }
