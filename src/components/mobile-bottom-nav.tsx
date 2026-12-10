"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Map, Wallet, Calculator, Menu } from "lucide-react";

interface MobileBottomNavProps {
    onOpenMenu: () => void;
}

export function MobileBottomNav({ onOpenMenu }: MobileBottomNavProps) {
    const pathname = usePathname();

    const navItems = [
        {
            href: "/dashboard/jornada",
            label: "Jornada",
            icon: Map,
            isActive: pathname.startsWith("/dashboard/jornada"),
        },
        {
            href: "/dashboard/bussola",
            label: "Bússola",
            icon: Compass,
            isActive: pathname.startsWith("/dashboard/bussola"),
        },
        {
            href: "/dashboard/carteira",
            label: "Carteira",
            icon: Wallet,
            isActive: pathname === "/dashboard/carteira",
        },
        {
            href: "/dashboard/calculadoras",
            label: "Cálculos",
            icon: Calculator,
            isActive:
                pathname.startsWith("/dashboard/calculadoras") ||
                pathname.startsWith("/dashboard/planejamento") ||
                pathname.startsWith("/dashboard/inflacao") ||
                pathname.startsWith("/dashboard/aposentadoria-base"),
        },
    ];

    return (
        <nav
            aria-label="Navegação principal"
            className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--arvo-surface)]/95 backdrop-blur-xl border-t border-[var(--arvo-line)] shadow-[0_-6px_24px_rgba(18,48,68,0.06)] px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        >
            <div className="grid grid-cols-5 items-center justify-around max-w-md mx-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex flex-col items-center justify-center py-1 px-1 rounded-[12px] transition-colors ${
                                item.isActive
                                    ? "text-[var(--arvo-primary)] font-semibold"
                                    : "text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] font-medium"
                            }`}
                        >
                            <div
                                className={`w-9 h-7 flex items-center justify-center rounded-[12px] transition-colors ${
                                    item.isActive
                                        ? "bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)]"
                                        : "bg-transparent text-current"
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                            </div>
                            <span className="text-xs tracking-tight mt-0.5 leading-none">
                                {item.label}
                            </span>
                        </Link>
                    );
                })}

                <button
                    type="button"
                    onClick={onOpenMenu}
                    className="flex flex-col items-center justify-center py-1 px-1 rounded-[12px] text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] font-medium transition-colors cursor-pointer"
                >
                    <div className="w-9 h-7 flex items-center justify-center rounded-[12px] bg-transparent">
                        <Menu className="w-4 h-4" />
                    </div>
                    <span className="text-xs tracking-tight mt-0.5 leading-none">
                        Mais
                    </span>
                </button>
            </div>
        </nav>
    );
}
