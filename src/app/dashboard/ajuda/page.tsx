"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { Search, MessageSquare, Calendar, Mail, ChevronDown, ExternalLink, ArrowRight } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageHeader, EmptyState } from "@/components/ui/arvo-primitives"

interface FAQItem {
    id: string
    category: "Metodologia e fee-only" | "Bússola e carteiras" | "Tributação e previdência" | "Segurança e conta"
    question: string
    answer: string
}

const FAQS: FAQItem[] = [
    {
        id: "fee-only-1",
        category: "Metodologia e fee-only",
        question: "O que é o modelo fee-only e por que a ARVO não recebe comissões?",
        answer: "No modelo fee-only (remuneração direta e transparente), nós não recebemos nenhum rebate, corretagem ou comissão sobre os produtos financeiros recomendados. Isso elimina os conflitos de interesse habituais do mercado financeiro tradicional, garantindo que toda recomendação seja formulada exclusivamente no melhor interesse do cliente."
    },
    {
        id: "fee-only-2",
        category: "Metodologia e fee-only",
        question: "Qual a diferença entre a consultoria ARVO e uma assessoria de investimentos de corretora?",
        answer: "Assessorias tradicionais ganham comissões por produtos vendidos (spreads, taxas de carregamento, rebates de fundos). Na ARVO, atuamos com planejamento financeiro patrimonial independente, suitability fiduciário e alocação de carteiras sem vínculos com produtos embutidos."
    },
    {
        id: "bussola-1",
        category: "Bússola e carteiras",
        question: "Como a Bússola calcula as proporções entre Abrigo, Ritmo, Visão e Oceano?",
        answer: "A Bússola utiliza as respostas do seu diagnóstico de 6 Marcos e do Suitability para mensurar 4 dimensões técnicas: tolerância emocional a oscilações, capacidade de absorver perdas de curto prazo, horizonte de tempo dos objetivos e necessidade de liquidez. A partir desses vetores, os pesos de cada classe de ativo são calibrados dinamicamente."
    },
    {
        id: "bussola-2",
        category: "Bússola e carteiras",
        question: "Quando e como devo rebalancear minha carteira?",
        answer: "Recomendamos rebalanceamentos periódicos a cada 6 meses ou sempre que o desvio de uma classe de ativos superar 5% em relação à meta estipulada na Bússola. O rebalanceamento prioritário deve ser feito através dos novos aportes mensais, direcionando os novos recursos para as classes que ficaram abaixo do percentual alvo."
    },
    {
        id: "tributario-1",
        category: "Tributação e previdência",
        question: "Quando vale a pena optar por PGBL em vez de VGBL?",
        answer: "O PGBL é indicado para quem faz a Declaração Completa do IRPF e contribui para a previdência oficial (INSS ou RPPS). Ele permite deduzir até 12% da sua renda tributável anual da base de cálculo do IRPF, gerando uma restituição maior no ano seguinte. O VGBL é indicado para quem faz a declaração simplificada ou já atingiu o teto de 12% em PGBL."
    },
    {
        id: "tributario-2",
        category: "Tributação e previdência",
        question: "Como funciona a tabela regressiva de Imposto de Renda?",
        answer: "A tabela regressiva premia investimentos de longo prazo: a alíquota de IR começa em 35% nos primeiros 2 anos e diminui 5 pontos percentuais a cada 2 anos, atingindo a alíquota mínima de 10% para recursos mantidos por mais de 10 anos."
    },
    {
        id: "seguranca-1",
        category: "Segurança e conta",
        question: "Onde meus investimentos e meu patrimônio ficam custodiados?",
        answer: "A ARVO não realiza custódia direta de recursos financeiros. Seus ativos permanecem registrados em seu nome e CPF nas corretoras e instituições financeiras de sua preferência (XP, BTG, Itaú, Avenue etc.). Nós orientamos as decisões estratégicas e o planejamento técnico."
    },
    {
        id: "seguranca-2",
        category: "Segurança e conta",
        question: "Como a ARVO protege a privacidade e sigilo dos meus dados?",
        answer: "Todos os dados financeiros preenchidos na Jornada são criptografados e armazenados com padrões de segurança e conformidade com a LGPD. Nenhuma informação pessoal ou patrimonial é compartilhada com terceiros ou utilizada para envio de propagandas comerciais."
    }
]

const CATEGORIES = ["Todos", "Metodologia e fee-only", "Bússola e carteiras", "Tributação e previdência", "Segurança e conta"]

export default function AjudaPage() {
    const [searchQuery, setSearchQuery] = useState("")
    const [openFaq, setOpenFaq] = useState<string | null>("fee-only-1")
    const [selectedCategory, setSelectedCategory] = useState<string>("Todos")

    const filteredFaqs = useMemo(() => {
        return FAQS.filter(faq => {
            const matchesCat = selectedCategory === "Todos" || faq.category === selectedCategory
            const q = searchQuery.toLowerCase().trim()
            const matchesSearch = !q || faq.question.toLowerCase().includes(q) || faq.answer.toLowerCase().includes(q)
            return matchesCat && matchesSearch
        })
    }, [searchQuery, selectedCategory])

    return (
        <div className="space-y-8">
            <PageHeader
                eyebrow="Central de orientação ARVO"
                title="Como podemos ajudar você?"
                description="Tire dúvidas sobre a metodologia independente fee-only, calibração da Bússola, regras fiscais ou fale diretamente com nossos planejadores CFP®."
            />

            {/* Busca */}
            <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--arvo-muted)]" />
                <input
                    type="text"
                    placeholder="Buscar dúvidas por palavra-chave (ex.: fee-only, PGBL, Bússola, rebalanceamento)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-12 pl-12 pr-4 rounded-[12px] bg-[var(--arvo-surface)] border border-[var(--arvo-line)] text-base text-[var(--arvo-ink)] placeholder:text-[var(--arvo-muted)] outline-none focus:border-[var(--arvo-primary)] transition-colors"
                />
            </div>

            {/* Canais de contato */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Link href="/dashboard/agendamento" className="block group">
                    <Card className="p-6 h-full flex flex-col justify-between hover:border-[var(--arvo-primary)] transition-colors">
                        <div className="space-y-3">
                            <div className="w-10 h-10 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center">
                                <Calendar className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)] group-hover:text-[var(--arvo-primary)] transition-colors">
                                    Agendar reunião 1:1
                                </h2>
                                <p className="text-sm text-[var(--arvo-muted)] mt-1">
                                    Converse com a equipe de planejadores financeiros CFP®.
                                </p>
                            </div>
                        </div>
                        <div className="mt-5 pt-3 border-t border-[var(--arvo-line-soft)] flex items-center justify-between text-xs font-semibold text-[var(--arvo-primary)]">
                            <span>Marcar horário</span>
                            <ArrowRight className="w-4 h-4" />
                        </div>
                    </Card>
                </Link>

                <a
                    href="https://wa.me/5511999999999?text=Olá,%20gostaria%20de%20tirar%20uma%20dúvida%20sobre%20a%20ARVO"
                    target="_blank"
                    rel="noreferrer"
                    className="block group"
                >
                    <Card className="p-6 h-full flex flex-col justify-between hover:border-[var(--arvo-primary)] transition-colors">
                        <div className="space-y-3">
                            <div className="w-10 h-10 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center">
                                <MessageSquare className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)] group-hover:text-[var(--arvo-primary)] transition-colors">
                                    WhatsApp direto
                                </h2>
                                <p className="text-sm text-[var(--arvo-muted)] mt-1">
                                    Canal ágil para suporte e dúvidas operacionais da plataforma.
                                </p>
                            </div>
                        </div>
                        <div className="mt-5 pt-3 border-t border-[var(--arvo-line-soft)] flex items-center justify-between text-xs font-semibold text-[var(--arvo-primary)]">
                            <span>Iniciar conversa</span>
                            <ExternalLink className="w-4 h-4" />
                        </div>
                    </Card>
                </a>

                <a
                    href="mailto:contato@meuarvo.com.br?subject=Dúvida%20ARVO%20Painel"
                    className="block group"
                >
                    <Card className="p-6 h-full flex flex-col justify-between hover:border-[var(--arvo-primary)] transition-colors">
                        <div className="space-y-3">
                            <div className="w-10 h-10 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center">
                                <Mail className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)] group-hover:text-[var(--arvo-primary)] transition-colors">
                                    E-mail de atendimento
                                </h2>
                                <p className="text-sm text-[var(--arvo-muted)] mt-1">
                                    contato@meuarvo.com.br · resposta em até 1 dia útil.
                                </p>
                            </div>
                        </div>
                        <div className="mt-5 pt-3 border-t border-[var(--arvo-line-soft)] flex items-center justify-between text-xs font-semibold text-[var(--arvo-primary)]">
                            <span>Enviar e-mail</span>
                            <ArrowRight className="w-4 h-4" />
                        </div>
                    </Card>
                </a>
            </div>

            {/* Perguntas frequentes */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-[var(--arvo-ink)]">
                        Perguntas frequentes
                    </h2>
                    <span className="text-xs text-[var(--arvo-muted)] num">
                        {filteredFaqs.length} {filteredFaqs.length === 1 ? "artigo" : "artigos"}
                    </span>
                </div>

                <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                                selectedCategory === cat
                                    ? "bg-[var(--arvo-primary)] text-white"
                                    : "bg-[var(--arvo-surface)] border border-[var(--arvo-line)] text-[var(--arvo-ink-2)] hover:bg-[var(--arvo-paper)]"
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <div className="space-y-3">
                    {filteredFaqs.map((faq) => {
                        const isOpen = openFaq === faq.id
                        return (
                            <Card key={faq.id} className="overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--arvo-paper)]/60 transition-colors"
                                >
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <Badge variant="primary">{faq.category}</Badge>
                                        <span className="text-sm sm:text-base font-semibold text-[var(--arvo-ink)]">
                                            {faq.question}
                                        </span>
                                    </div>
                                    <ChevronDown className={`w-4 h-4 text-[var(--arvo-primary)] shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                                </button>

                                {isOpen && (
                                    <div className="px-6 pb-5 pt-2 text-sm text-[var(--arvo-ink-2)] leading-relaxed border-t border-[var(--arvo-line-soft)]">
                                        {faq.answer}
                                    </div>
                                )}
                            </Card>
                        )
                    })}

                    {filteredFaqs.length === 0 && (
                        <EmptyState
                            icon={<Search className="w-5 h-5" />}
                            title="Nenhum resultado encontrado"
                            description="Tente buscar por termos diferentes ou selecione outra categoria."
                        />
                    )}
                </div>
            </div>
        </div>
    )
}
