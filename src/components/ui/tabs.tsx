"use client"

import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

const Tabs = TabsPrimitive.Root

const TabsVariantContext = React.createContext<"segmented" | "underline">("segmented")

interface TabsListProps extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> {
    variant?: "segmented" | "underline"
}

const TabsList = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.List>,
    TabsListProps
>(({ className, variant = "segmented", ...props }, ref) => (
    <TabsVariantContext.Provider value={variant}>
        <TabsPrimitive.List
            ref={ref}
            className={cn(
                variant === "underline"
                    ? "inline-flex items-center gap-6 border-b border-[var(--arvo-line)] text-[var(--arvo-muted)]"
                    : "inline-flex items-center gap-1 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] p-1 text-[var(--arvo-muted)]",
                className
            )}
            {...props}
        />
    </TabsVariantContext.Provider>
))
TabsList.displayName = TabsPrimitive.List.displayName

interface TabsTriggerProps extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
    variant?: "segmented" | "underline"
}

const TabsTrigger = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.Trigger>,
    TabsTriggerProps
>(({ className, variant, ...props }, ref) => {
    const contextVariant = React.useContext(TabsVariantContext)
    const activeVariant = variant ?? contextVariant

    return (
        <TabsPrimitive.Trigger
            ref={ref}
            className={cn(
                activeVariant === "underline"
                    ? "inline-flex items-center justify-center whitespace-nowrap border-b-2 border-transparent pb-3 pt-1 text-sm font-medium text-[var(--arvo-muted)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--arvo-primary)] disabled:pointer-events-none disabled:opacity-50 hover:text-[var(--arvo-ink)] data-[state=active]:border-[var(--arvo-primary)] data-[state=active]:text-[var(--arvo-ink)] data-[state=active]:font-semibold -mb-px"
                    : "inline-flex items-center justify-center whitespace-nowrap rounded-[12px] px-3.5 py-2 text-sm font-medium text-[var(--arvo-muted)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--arvo-primary)] disabled:pointer-events-none disabled:opacity-50 hover:text-[var(--arvo-ink)] data-[state=active]:bg-[var(--arvo-surface)] data-[state=active]:text-[var(--arvo-ink)] data-[state=active]:font-semibold data-[state=active]:shadow-[var(--arvo-shadow-control)]",
                className
            )}
            {...props}
        />
    )
})
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
    React.ElementRef<typeof TabsPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.Content
        ref={ref}
        className={cn(
            "mt-4 focus-visible:outline-none",
            className
        )}
        {...props}
    />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
