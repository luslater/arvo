"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
    Wallet, BookOpen, HelpCircle,
    Target, CreditCard, BarChart3, LogOut, ChevronDown, Calculator, TrendingUp, Lock, Check, X, Compass, Map, ShieldCheck, Calendar, FileText, Presentation
} from "lucide-react"
import { useSession, signOut } from "next-auth/react"
import { useState } from "react"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"
import { ArvoLogo } from "@/components/brand/ArvoLogo"

interface NavItem {
    href: string
    icon: React.ReactNode
    label: string
    exact?: boolean
    locked?: boolean
    onLockedClick?: () => void
    onClick?: () => void
    target?: string
}

function NavLink({ href, icon, label, exact, locked, onLockedClick, onClick, target }: NavItem) {
    const pathname = usePathname()
    const isActive = exact ? pathname === href : pathname.startsWith(href)

    if (locked) {
        return (
            <button
                onClick={onLockedClick}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-[12px] text-sm transition-colors text-[var(--arvo-muted)] hover:bg-[var(--arvo-paper)] hover:text-[var(--arvo-ink)] font-normal cursor-pointer"
            >
                <div className="flex items-center gap-2.5">
                    <span className="opacity-70">{icon}</span>
                    {label}
                </div>
                <Lock className="w-3.5 h-3.5 opacity-50" />
            </button>
        )
    }

    return (
        <Link
            href={href}
            target={target}
            rel={target === "_blank" ? "noopener noreferrer" : undefined}
            onClick={onClick}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm transition-colors ${isActive
                ? "bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] font-medium"
                : "text-[var(--arvo-ink-2)] hover:bg-[var(--arvo-paper)] hover:text-[var(--arvo-ink)] font-normal"
                }`}
        >
            <span className={isActive ? "text-[var(--arvo-primary)]" : "text-[var(--arvo-muted)]"}>{icon}</span>
            <span className="truncate">{label}</span>
        </Link>
    )
}

export function DashboardSidebar() {
    const { data: session } = useSession()
    const [showUserMenu, setShowUserMenu] = useState(false)
    const [showUpgradeModal, setShowUpgradeModal] = useState(false)
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

    const closeMobileMenu = () => setIsMobileMenuOpen(false)

    return (
        <>
            {/* Mobile Top Header */}
            <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-[var(--arvo-surface)]/95 backdrop-blur-xl border-b border-[var(--arvo-line)] flex items-center justify-between px-4 z-30">
                <Link href="/dashboard" onClick={closeMobileMenu} className="flex items-center gap-2 py-1">
                    <ArvoLogo height={20} color="#123044" />
                </Link>
                <div className="flex items-center gap-2">
                    <Link
                        href="/dashboard/assinatura"
                        className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] text-xs font-semibold"
                    >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        fee-only
                    </Link>
                    <button
                        onClick={() => setIsMobileMenuOpen(true)}
                        className="w-8 h-8 rounded-full bg-[var(--arvo-navy)] text-white flex items-center justify-center text-xs font-semibold cursor-pointer"
                        aria-label="Abrir Menu Completo"
                    >
                        {session?.user?.name ? session.user.name.charAt(0).toUpperCase() : "A"}
                    </button>
                </div>
            </header>

            {/* Mobile Backdrop */}
            {isMobileMenuOpen && (
                <div
                    className="md:hidden fixed inset-0 bg-[#123044]/40 backdrop-blur-sm z-50"
                    onClick={closeMobileMenu}
                />
            )}

            {/* Sidebar Drawer */}
            <aside className={`w-[280px] md:w-[232px] bg-[var(--arvo-surface)] border-r border-[var(--arvo-line)] flex flex-col shrink-0 fixed top-0 left-0 h-screen font-sans z-50 transition-transform duration-300 ease-out shadow-xl md:shadow-none ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}>
                {/* Logo */}
                <div className="px-6 py-5 border-b border-[var(--arvo-line)] flex items-center justify-between">
                    <Link href="/dashboard" onClick={closeMobileMenu} className="flex items-center py-0.5">
                        <ArvoLogo height={24} color="#123044" />
                    </Link>
                    <button
                        onClick={closeMobileMenu}
                        className="md:hidden p-1.5 rounded-[12px] text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] hover:bg-[var(--arvo-paper)] cursor-pointer"
                        aria-label="Fechar menu"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto p-4 flex flex-col gap-0.5">
                    <span className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em] px-3 py-2 mt-1">Principal</span>
                    <NavLink href="/dashboard/jornada" icon={<Map className="w-4 h-4" />} label="Jornada" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/aposentadoria-base" icon={<Target className="w-4 h-4" />} label="Aposentadoria Base" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/planejamento" icon={<TrendingUp className="w-4 h-4" />} label="Plano Patrimonial" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/bussola" icon={<Compass className="w-4 h-4" />} label="Bússola" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/carteira" icon={<Wallet className="w-4 h-4" />} label="Minha Carteira" exact onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/analise-carteiras" icon={<BarChart3 className="w-4 h-4" />} label="Análise de Carteiras" onClick={closeMobileMenu} />

                    <span className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em] px-3 py-2 mt-4">Aprendizado</span>
                    <NavLink href="/dashboard/educacao" icon={<BookOpen className="w-4 h-4" />} label="Educação" onClick={closeMobileMenu} />
                    <NavLink href="/carta/novembro-2026" icon={<FileText className="w-4 h-4" />} label="Carta Mensal (Nov/26)" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/calculadoras" icon={<Calculator className="w-4 h-4" />} label="Outras Calculadoras" onClick={closeMobileMenu} />

                    <span className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em] px-3 py-2 mt-4">Apresentação</span>
                    <NavLink href="/apresentacao" icon={<Presentation className="w-4 h-4" />} label="Apresentação" target="_blank" onClick={closeMobileMenu} />

                    <span className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.08em] px-3 py-2 mt-4">Conta e Contato</span>
                    <NavLink href="/dashboard/assinatura" icon={<CreditCard className="w-4 h-4" />} label="Assinatura" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/agendamento" icon={<Calendar className="w-4 h-4" />} label="Agendamento" onClick={closeMobileMenu} />
                    <NavLink href="/dashboard/ajuda" icon={<HelpCircle className="w-4 h-4" />} label="Ajuda" onClick={closeMobileMenu} />

                    {session?.user?.email?.includes("lucas") && (
                        <NavLink href="/dashboard/admin" icon={<ShieldCheck className="w-4 h-4" />} label="Painel do Gestor" onClick={closeMobileMenu} />
                    )}
                </nav>

                {/* Equipe ARVO Card */}
                <div className="px-4 pb-2">
                    <div className="bg-[var(--arvo-primary-tint)] border border-[var(--arvo-line)] rounded-[16px] p-4 mb-3">
                        <div className="text-sm font-semibold text-[var(--arvo-ink)] leading-tight">Equipe ARVO</div>
                        <div className="text-xs text-[var(--arvo-ink-2)] mt-0.5">Lucas Matos, CFP®</div>
                        <Link href="/dashboard/agendamento" onClick={closeMobileMenu} className="block mt-3">
                            <button
                                type="button"
                                className="w-full h-9 text-xs bg-[var(--arvo-primary)] hover:bg-[var(--arvo-primary-hover)] text-white rounded-[12px] transition-colors font-semibold cursor-pointer"
                            >
                                Agendar conversa
                            </button>
                        </Link>
                    </div>
                </div>

                {/* User profile footer */}
                <div className="px-4 pb-4 border-t border-[var(--arvo-line)] pt-3">
                    <button
                        type="button"
                        onClick={() => setShowUserMenu(!showUserMenu)}
                        className="w-full flex items-center gap-2.5 px-2 py-2 rounded-[12px] hover:bg-[var(--arvo-paper)] transition-colors text-left cursor-pointer"
                    >
                        <div className="w-8 h-8 rounded-full bg-[var(--arvo-navy)] text-white flex items-center justify-center font-semibold text-xs shrink-0">
                            {session?.user?.name ? session.user.name.charAt(0).toUpperCase() : "A"}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-[var(--arvo-ink)] truncate">
                                {session?.user?.name ?? "Meu Perfil"}
                            </div>
                            <div className="text-xs text-[var(--arvo-muted)] truncate">
                                {session?.user?.email ?? ""}
                            </div>
                        </div>
                        <ChevronDown className={`w-4 h-4 text-[var(--arvo-muted)] transition-transform ${showUserMenu ? "rotate-180" : ""}`} />
                    </button>

                    {showUserMenu && (
                        <div className="mt-1.5 bg-[var(--arvo-surface)] border border-[var(--arvo-line)] rounded-[12px] shadow-[var(--arvo-shadow)] overflow-hidden">
                            <Link href="/dashboard/assinatura" onClick={closeMobileMenu} className="flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-[var(--arvo-ink)] hover:bg-[var(--arvo-paper)] transition-colors">
                                <CreditCard className="w-4 h-4 text-[var(--arvo-muted)]" />
                                Minha assinatura
                            </Link>
                            <button
                                type="button"
                                onClick={() => signOut({ callbackUrl: "/login" })}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-[var(--arvo-negative)] hover:bg-[var(--arvo-negative-tint)] transition-colors cursor-pointer"
                            >
                                <LogOut className="w-4 h-4" />
                                Sair
                            </button>
                        </div>
                    )}
                </div>
            </aside>

            {showUpgradeModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-[#123044]/40 backdrop-blur-sm" onClick={() => setShowUpgradeModal(false)} />
                    <div className="relative w-full max-w-md bg-[var(--arvo-surface)] border border-[var(--arvo-line)] rounded-[16px] shadow-[var(--arvo-shadow)] overflow-hidden">
                        <div className="p-6">
                            <div className="w-12 h-12 bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] rounded-[12px] flex items-center justify-center mb-4">
                                <Lock className="w-6 h-6" />
                            </div>
                            <h3 className="font-display text-xl font-semibold text-[var(--arvo-ink)] mb-2">Libere o acesso completo</h3>
                            <p className="text-[var(--arvo-muted)] text-sm mb-6">
                                Esta funcionalidade é exclusiva para assinantes da ARVO. Libere acesso completo à plataforma.
                            </p>
                            <ul className="space-y-3 mb-8">
                                {["Carteiras recomendadas ARVO", "Agendamento de reuniões 1:1", "Análise de carteira completa"].map((benefit) => (
                                    <li key={benefit} className="flex items-center gap-2 text-sm text-[var(--arvo-ink-2)]">
                                        <Check className="w-4 h-4 text-[var(--arvo-positive)]" /> {benefit}
                                    </li>
                                ))}
                            </ul>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowUpgradeModal(false)}
                                    className="flex-1 h-11 text-sm font-semibold text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] transition-colors cursor-pointer"
                                >
                                    Agora não
                                </button>
                                <Link
                                    href="/dashboard/assinatura"
                                    onClick={() => setShowUpgradeModal(false)}
                                    className="flex-1 h-11 inline-flex items-center justify-center text-sm font-semibold bg-[var(--arvo-primary)] text-white rounded-[12px] hover:bg-[var(--arvo-primary-hover)] transition-colors"
                                >
                                    Ver planos
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <MobileBottomNav onOpenMenu={() => setIsMobileMenuOpen(true)} />
        </>
    )
}
