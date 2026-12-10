"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PlanejamentoContent from "../planejamento/page";
import { CalculadoraJurosCompostos } from "@/components/calculators/juros-compostos";
import { CalculadoraFinanciamento } from "@/components/calculators/financiamento";
import ComparadorPage from "../comparador/page";
import CalculadoraInflacao from "@/components/calculators/inflacao";
import { CalculadoraMinhaInflacaoReal } from "@/components/calculators/minha-inflacao-real";
import { CalculadoraAposentadoriaBase } from "@/components/calculators/aposentadoria-base";
import { Calculator, TrendingUp, Home, ArrowLeftRight, Percent, Shield } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/arvo-primitives";

function StairsIcon({ className = "w-4 h-4" }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M4 19h4v-4h4v-4h4V7h4" />
        </svg>
    );
}

export type CalculadoraTab = "aposentadoria-base" | "inflacao-real" | "pl" | "compostos" | "financiamento" | "comparador" | "inflacao";

const TAB_ITEMS: Array<{ id: CalculadoraTab; label: string; icon: React.ReactNode }> = [
    { id: "aposentadoria-base", label: "Aposentadoria Base", icon: <Shield className="w-4 h-4" /> },
    { id: "inflacao-real", label: "Minha Inflação Real", icon: <StairsIcon className="w-4 h-4" /> },
    { id: "pl", label: "Plano Patrimonial", icon: <TrendingUp className="w-4 h-4" /> },
    { id: "compostos", label: "Juros Compostos", icon: <Percent className="w-4 h-4" /> },
    { id: "financiamento", label: "Comprar vs Alugar", icon: <Home className="w-4 h-4" /> },
    { id: "comparador", label: "Comparador de Ativos", icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: "inflacao", label: "Correção Histórica", icon: <Calculator className="w-4 h-4" /> },
];

function CalculadorasHubInner() {
    const searchParams = useSearchParams();
    const tabParam = searchParams.get("tab") as CalculadoraTab | null;
    const [activeTab, setActiveTab] = useState<CalculadoraTab>("aposentadoria-base");

    useEffect(() => {
        if (tabParam && TAB_ITEMS.some((t) => t.id === tabParam)) {
            setActiveTab(tabParam);
        }
    }, [tabParam]);

    return (
        <div className="flex flex-col gap-6 w-full pb-12">
            <PageHeader
                eyebrow="Ferramentas"
                title="Calculadoras ARVO"
                description="Ferramentas interativas para simular cenários e apoiar sua tomada de decisão financeira."
            />

            {/* Tabs no padrão ARVO (fundo paper, item ativo branco com sombra leve) */}
            <div
                role="tablist"
                aria-label="Calculadoras disponíveis"
                className="flex flex-wrap items-center gap-1 rounded-[12px] border border-[var(--arvo-line)] bg-[var(--arvo-paper)] p-1.5"
            >
                {TAB_ITEMS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex-1 sm:flex-none px-4 py-2 rounded-[12px] text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                                active
                                    ? "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] shadow-[0_1px_2px_rgba(18,48,68,0.08)]"
                                    : "text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)]"
                            }`}
                        >
                            <span className={active ? "text-[var(--arvo-primary)]" : "text-[var(--arvo-muted)]"}>
                                {tab.icon}
                            </span>
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="mt-1">
                {activeTab === "aposentadoria-base" && <CalculadoraAposentadoriaBase />}
                {activeTab === "inflacao-real" && <CalculadoraMinhaInflacaoReal />}
                {activeTab === "pl" && (
                    <Card className="p-5 sm:p-8">
                        <PlanejamentoContent />
                    </Card>
                )}
                {activeTab === "compostos" && (
                    <Card className="p-5 sm:p-8">
                        <CalculadoraJurosCompostos />
                    </Card>
                )}
                {activeTab === "financiamento" && (
                    <Card className="p-5 sm:p-8">
                        <CalculadoraFinanciamento />
                    </Card>
                )}
                {activeTab === "comparador" && (
                    <Card className="overflow-hidden">
                        <ComparadorPage />
                    </Card>
                )}
                {activeTab === "inflacao" && (
                    <Card className="overflow-hidden">
                        <CalculadoraInflacao />
                    </Card>
                )}
            </div>
        </div>
    );
}

export default function CalculadorasHubPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-sm text-[var(--arvo-muted)]">Carregando calculadoras...</div>}>
            <CalculadorasHubInner />
        </Suspense>
    );
}
