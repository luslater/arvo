"use client"

import Link from "next/link"
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react"
import { useSession } from "next-auth/react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/arvo-primitives"

export default function DashboardAssinaturaPage() {
    const { data: session } = useSession()
    const subscriptionStatus = (session?.user?.subscriptionStatus as string) || "FREE"
    const isPremium = subscriptionStatus !== "FREE"

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow="Sua conta"
                title="Assinatura"
                description="Gerencie seu plano e acompanhe os recursos disponíveis na plataforma ARVO."
            />

            {/* Status Card — Plano atual em tint (sem fundo escuro) */}
            <Card variant="tint" className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--arvo-primary)]">
                            Plano atual
                        </div>
                        <div className="font-display text-3xl font-semibold tracking-[-0.02em] text-[var(--arvo-ink)]">
                            {isPremium ? "ARVO Premium" : "Plano Gratuito"}
                        </div>
                        <p className="text-sm text-[var(--arvo-ink-2)]">
                            {isPremium
                                ? "Acesso completo a todas as carteiras, ferramentas e orientação da equipe ARVO."
                                : "Você tem acesso às ferramentas iniciais. Assine para liberar todas as carteiras e o acompanhamento completo."}
                        </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                        <div className="w-12 h-12 rounded-[12px] bg-[var(--arvo-surface)] border border-[var(--arvo-line)] text-[var(--arvo-primary)] flex items-center justify-center">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        {!isPremium && (
                            <Button asChild variant="primary">
                                <Link href="/premium">
                                    Assinar plano
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
            </Card>

            {/* Comparação de planos — dois cards brancos lado a lado */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                            <h2 className="font-display text-xl font-semibold text-[var(--arvo-ink)]">
                                Plano Gratuito
                            </h2>
                            {!isPremium && <Badge variant="neutral">Atual</Badge>}
                        </div>
                        <div className="flex flex-col gap-3">
                            {[
                                "Acesso à 1 carteira ARVO",
                                "Simulador de independência financeira",
                                "Acompanhamento básico de portfólio",
                                "Trilhas de educação financeira",
                            ].map((feature) => (
                                <div key={feature} className="flex items-center gap-2.5 text-sm text-[var(--arvo-ink-2)]">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--arvo-muted)] shrink-0" />
                                    <span>{feature}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </Card>

                <Card className="p-6 flex flex-col justify-between border-2 border-[var(--arvo-primary)]">
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                            <h2 className="font-display text-xl font-semibold text-[var(--arvo-ink)]">
                                Plano ARVO Premium
                            </h2>
                            <Badge variant="primary">Recomendado</Badge>
                        </div>
                        <div className="flex flex-col gap-3">
                            {[
                                "Acesso a todas as 4 carteiras ARVO",
                                "Planejamento financeiro personalizado",
                                "Acompanhamento em tempo real",
                                "Vídeos exclusivos da equipe",
                                "Suporte prioritário e agendamento 1:1",
                                "Relatórios trimestrais de desempenho",
                            ].map((feature) => (
                                <div key={feature} className="flex items-center gap-2.5 text-sm text-[var(--arvo-ink-2)]">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--arvo-primary)] shrink-0" />
                                    <span>{feature}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {!isPremium && (
                        <div className="mt-6 pt-4 border-t border-[var(--arvo-line-soft)]">
                            <Button asChild variant="primary" className="w-full">
                                <Link href="/premium">
                                    Assinar agora
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            </Button>
                            <p className="text-xs text-[var(--arvo-muted)] text-center mt-2.5">
                                Pagamento via Pix ou cartão de crédito · Garantia de 7 dias
                            </p>
                        </div>
                    )}
                </Card>
            </div>
        </div>
    )
}
