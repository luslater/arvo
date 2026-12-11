"use client"

import { useState, useEffect, useMemo, useRef, useCallback, Fragment } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { 
    Check, ArrowRight, ArrowLeft, ArrowRightCircle, Target, 
    Wallet, ShieldCheck, HeartPulse, Building2, Landmark, 
    Compass, Loader2, CheckCircle2, RotateCcw, Plus, Trash2, 
    DollarSign, AlertCircle, CloudCheck, CloudOff, Info, 
    HelpCircle, Shield, ArrowUpRight
} from "lucide-react"
import PlanoArvoDashboard from "@/components/plano-arvo-dashboard"
import { RaioXFluxoCaixa } from "@/components/dashboard/raio-x-fluxo-caixa"
import { PageHeader } from "@/components/ui/arvo-primitives"
import { saveJornadaProgress, getJornadaProgress } from "./actions"
import { calculateInvestorProfile, getSuitabilityDiagnostic } from "@/lib/profile-calculator"

// ─── TYPES & FIELD DEFINITIONS ────────────────────────────────────────────────
type FieldDef = {
    name: string
    label: string | ((data: Record<string, string>) => string)
    type: "text" | "number" | "currency" | "select" | "radio"
    options?: string[]
    placeholder?: string | ((data: Record<string, string>) => string)
    required?: boolean
    helpText?: string | ((data: Record<string, string>) => string)
    min?: number
    max?: number
    conditional?: (data: Record<string, string>) => boolean
}

function getFieldLabel(field: FieldDef, data: Record<string, string>): string {
    return typeof field.label === "function" ? field.label(data) : field.label
}

function getFieldHelpText(field: FieldDef, data: Record<string, string>): string | undefined {
    return typeof field.helpText === "function" ? field.helpText(data) : field.helpText
}

function getFieldPlaceholder(field: FieldDef, data: Record<string, string>): string | undefined {
    return typeof field.placeholder === "function" ? field.placeholder(data) : field.placeholder
}

type CustomExpense = {
    id: string
    name: string
    value: string
    reajuste?: string
}

type StepStatus = "not_started" | "in_progress" | "completed" | "has_error"

const SUITABILITY_QUESTIONS = [
    {
        id: 0,
        name: "perfil_experiencia",
        title: "Qual a sua experiência prática com investimentos no mercado?",
        subtitle: "Selecione a opção mais aderente ao seu histórico até hoje:",
        options: [
            { letter: "A", text: "Iniciante: Somente poupança ou ainda não comecei a investir" },
            { letter: "B", text: "Básico: Invisto em Renda Fixa tradicional (CDB, Tesouro Selic, LCI/LCA)" },
            { letter: "C", text: "Intermediário: Diversifico entre Renda Fixa, Fundos de Investimento e FIIs" },
            { letter: "D", text: "Avançado: Invisto ativamente em Ações, FIIs, Criptoativos e Ativos Globais" }
        ]
    },
    {
        id: 1,
        name: "perfil_reacao_queda",
        title: "Se seus investimentos oscilassem negativamente 15% em um mês de forte estresse:",
        subtitle: "Avalie como você costuma reagir emocionalmente a variações de mercado:",
        options: [
            { letter: "A", text: "Ficaria desconfortável e resgataria os recursos imediatamente para não arriscar" },
            { letter: "B", text: "Ficaria apreensivo e transferiria uma parte para títulos pós-fixados mais conservadores" },
            { letter: "C", text: "Compreenderia que faz parte do ciclo natural de mercado e manteria a rota traçada" },
            { letter: "D", text: "Identificaria como oportunidade tática de compra e aportaria recursos adicionais" }
        ]
    },
    {
        id: 2,
        name: "perfil_objetivo",
        title: "Qual é a prioridade estratégica principal para o seu patrimônio?",
        subtitle: "Defina o mandato que deve orientar a alocação dos seus ativos:",
        options: [
            { letter: "A", text: "Preservação absoluta do capital e liquidez imediata (sem tolerância a oscilações)" },
            { letter: "B", text: "Superar a inflação com baixo risco e geração de renda previsível (estabilidade)" },
            { letter: "C", text: "Crescimento patrimonial de longo prazo aceitando oscilações moderadas de mercado" },
            { letter: "D", text: "Maximizar o retorno acumulado no longo prazo aceitando volatilidade elevada" }
        ]
    },
    {
        id: 3,
        name: "perfil_horizonte",
        title: "Por quanto tempo você pretende manter a maior parte do capital investida?",
        subtitle: "O horizonte temporal determina a capacidade de carregar ativos com maior potencial de retorno:",
        options: [
            { letter: "A", text: "Menos de 1 ano (necessidade iminente de liquidez ou projetos imediatos)" },
            { letter: "B", text: "De 1 a 3 anos (horizonte de curto a médio prazo)" },
            { letter: "C", text: "De 3 a 7 anos (médio/longo prazo estrutural)" },
            { letter: "D", text: "Mais de 7 a 10 anos (foco exclusivo em independência financeira e longo prazo)" }
        ]
    },
    {
        id: 4,
        name: "perfil_liquidez",
        title: "Qual parcela do patrimônio investido você pode necessitar resgatar em 12 meses?",
        subtitle: "Isso define a necessidade de liquidez imediata versus ativos com prazos de maturação:",
        options: [
            { letter: "A", text: "Mais de 50% do total investido (alta demanda de liquidez de curto prazo)" },
            { letter: "B", text: "Entre 20% e 50% do total investido" },
            { letter: "C", text: "Entre 10% e 20% do total investido" },
            { letter: "D", text: "Menos de 10% (minha reserva de emergência já está 100% separada e estruturada)" }
        ]
    },
    {
        id: 5,
        name: "perfil_perdas",
        title: "Qual postura melhor reflete sua relação entre risco e retorno esperado?",
        subtitle: "Sua disposição em aceitar oscilações para capturar prêmios de risco:",
        options: [
            { letter: "A", text: "Não admito variações nominais negativas em nenhuma circunstância" },
            { letter: "B", text: "Aceito pequenas oscilações temporárias para buscar rentabilidade acima do CDI" },
            { letter: "C", text: "Aceito oscilações moderadas de médio prazo para capturar ganho real expressivo" },
            { letter: "D", text: "Busco rentabilidade máxima e tolero quedas severas de curto prazo sem desviar da meta" }
        ]
    }
]

const PLAN_DATA: Array<{
    title: string
    short: string
    status: string
    desc: string
    objective: string
    delivery: string
    signal: string
    icon: React.ReactNode
    fields: FieldDef[]
    analysis: string[]
}> = [
    {
        title: "Raio-X Financeiro & Fluxo de Caixa",
        short: "Entradas, Gastos e Reserva",
        status: "Marco 1 de 6",
        desc: "Diagnóstico completo das suas receitas, despesas essenciais, taxa de comprometimento e dimensionamento da reserva de emergência.",
        objective: "Criar clareza sobre suas entradas líquidas, padrão de gastos e fluxo de caixa mensal.",
        delivery: "Diagnóstico de capacidade de aporte e meta técnica de reserva de emergência.",
        signal: "Você sabe exatamente quanto pode poupar e investir sem comprometer sua segurança.",
        icon: <Wallet className="text-[#2B6E76] shrink-0" size={24} />,
        fields: [
            { name: "salarioLiquido", label: "Salário / Pró-labore Líquido Mensal", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Valor líquido que entra na conta após descontos em folha." },
            { name: "tipoVinculo", label: "Tipo de Vínculo Profissional", type: "select", options: ["CLT", "PJ", "Autônomo", "Funcionário Público", "Empresário", "Misto"], required: true, helpText: "Determina o fator de meses recomendado para a reserva (6m para estáveis, 12m para renda variável)." },
            { name: "rendaVariavel", label: "Renda Variável Média Mensal (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, helpText: "Comissões, bônus, dividendos ou receitas complementares." },
            { name: "gastoMoradia", label: "Gastos com Moradia", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Aluguel, condomínio, IPTU, energia, água, internet e manutenção." },
            { name: "gastoAlimentacao", label: "Gastos com Alimentação", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Supermercado, feira e refeições habituais." },
            { name: "gastoTransporte", label: "Gastos com Transporte", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Combustível, seguro, manutenção de veículo ou transporte público." },
            { name: "gastoSaude", label: "Gastos com Saúde", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Plano de saúde, consultas, farmácia e terapias regulares." },
            { name: "reservaAtual", label: "Reserva de Emergência Guardada", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Valor disponível em instrumentos de liquidez diária exclusiva para emergências." },
            { name: "localReserva", label: "Onde a reserva está aplicada?", type: "select", options: ["CDB Liquidez Diária", "Tesouro Selic", "Poupança", "Conta Corrente", "Outro", "Não possuo reserva"], required: true, helpText: "O ideal são instrumentos com liquidez D+0/D+1 e baixo risco de crédito." },
            { name: "possuiDividas", label: "Possui dívidas ativas ou financiamentos?", type: "radio", options: ["Não possuo dívidas", "Sim, possuo"], required: true },
            { name: "tipoDivida", label: "Tipo principal de dívida", type: "select", options: ["Financiamento Imobiliário", "Financiamento de Veículo", "Empréstimo Consignado", "Cartão de Crédito / Rotativo", "Empréstimo Pessoal", "Outro"], required: true, conditional: (d) => d.possuiDividas === "Sim, possuo" },
            { name: "totalDividas", label: "Saldo devedor total acumulado", type: "currency", placeholder: "R$ 0,00", required: true, conditional: (d) => d.possuiDividas === "Sim, possuo", helpText: "Valor total para quitação hoje." },
            { name: "parcelasDividas", label: "Parcela mensal das dívidas", type: "currency", placeholder: "R$ 0,00", required: true, conditional: (d) => d.possuiDividas === "Sim, possuo", helpText: "Comprometimento mensal com amortizações e juros." }
        ],
        analysis: [
            "Taxa de Comprometimento da Renda Líquida",
            "Cálculo Técnico da Reserva de Emergência (6 ou 12 meses)",
            "Capacidade Real de Investimento Mensal",
            "Mapeamento do Impacto das Dívidas no Fluxo de Caixa"
        ]
    },
    {
        title: "Proteção & Gestão de Riscos Pessoais",
        short: "Coberturas e Vulnerabilidades",
        status: "Marco 2 de 6",
        desc: "Mapeamento das vulnerabilidades financeiras contra imprevistos graves (invalidez, perda de renda e proteção de dependentes).",
        objective: "Identificar exposições a riscos biológicos e estruturar blindagem do padrão de vida.",
        delivery: "Diagnóstico de coberturas necessárias e capital segurado sugerido.",
        signal: "Riscos graves estão mitigados sem gerar custos excessivos de apólices desnecessárias.",
        icon: <HeartPulse className="text-[#2B6E76] shrink-0" size={24} />,
        fields: [
            { name: "idade", label: "Sua Idade Atual", type: "number", placeholder: "Ex: 35", required: true, min: 18, max: 100 },
            { name: "profissao", label: "Profissão / Ocupação Principal", type: "text", placeholder: "Ex: Médico, Engenheiro, Empresário", required: false, helpText: "Utilizada para contextualizar o plano financeiro e a análise de proteção de renda." },
            { name: "uf", label: "Estado (UF) de Residência", type: "select", options: ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"], required: false, helpText: "Referência para alíquota estadual de ITCMD na análise sucessória." },
            { name: "estadoCivil", label: "Estado Civil", type: "select", options: ["Solteiro", "Casado / União Estável", "Divorciado", "Viúvo"], required: true },
            { name: "dependentes", label: "Número de Dependentes Financeiros", type: "number", placeholder: "Ex: 2", required: true, min: 0, max: 20, helpText: "Filhos, cônjuge sem renda, pais ou familiares dependentes." },
            { name: "dependentesDetalhe", label: "Detalhamento dos Dependentes (Opcional)", type: "text", placeholder: "Ex: Sofia (filha, 6 anos), Pedro (filho, 3 anos)", required: false, conditional: (d) => Number(d.dependentes || 0) > 0, helpText: "Informe nome, parentesco e idade separados por vírgula para constar no relatório." },
            { name: "principalProvedor", label: "Qual seu papel no sustento familiar?", type: "select", options: ["Principal provedor da casa", "Divido o sustento igualmente", "Não sou o principal provedor"], required: true },
            { name: "tipoMoradia", label: "Tipo de Moradia", type: "select", options: ["Própria quitada", "Própria financiada", "Alugada", "Cedida / Familiar"], required: true },
            { name: "profissaoRisco", label: "Nível de Risco Ocupacional", type: "select", options: ["Baixo (Escritório / Administrativo)", "Médio (Operacional / Engenharia / Trânsito)", "Alto (Atividade de risco / Insalubre)"], required: true },
            { name: "planoSaude", label: "Possui Plano de Saúde?", type: "select", options: ["Sim - Cobertura Empresarial", "Sim - Individual / Familiar", "Não (Uso exclusivo do SUS)"], required: true },
            { name: "possuiSeguroVida", label: "Possui Seguro de Vida ativo?", type: "radio", options: ["Não possuo", "Sim, possuo"], required: true },
            { name: "seguroVidaAtual", label: "Capital Segurado de Vida contratado", type: "currency", placeholder: "R$ 0,00", required: true, conditional: (d) => d.possuiSeguroVida === "Sim, possuo", helpText: "Indenização prevista em caso de morte." },
            { name: "seguroInvalidezAtual", label: "Capital Segurado para Invalidez / Doenças Graves (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, conditional: (d) => d.possuiSeguroVida === "Sim, possuo", helpText: "Cobertura contratada para invalidez permanente ou doenças graves." },
            { name: "seguroResidencial", label: "Possui Seguro Residencial?", type: "radio", options: ["Sim", "Não"], required: false }
        ],
        analysis: [
            "Matriz de Vulnerabilidade Familiar (Morte e Invalidez)",
            "Cálculo de Capital Segurado Temporário Necessário",
            "Adequação de Cobertura de Saúde e Risco de DIT",
            "Proteção Patrimonial contra Passivos Inesperados"
        ]
    },
    {
        title: "Construção de Patrimônio & Metas",
        short: "Objetivos, Aportes e Prazos",
        status: "Marco 3 de 6",
        desc: "Alinhamento das metas financeiras de médio e longo prazo com o ritmo dos seus aportes mensais.",
        objective: "Conectar sua capacidade de poupança mensal a objetivos concretos de vida.",
        delivery: "Cronograma de metas com alocação e cálculo de viabilidade temporal.",
        signal: "Cada aporte mensal tem destino e meta quantitativa definidos.",
        icon: <Target className="text-[#2B6E76] shrink-0" size={24} />,
        fields: [
            { name: "patrimonioInvestido", label: "Patrimônio Investido Atual", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Soma de todos os seus investimentos atuais (Renda Fixa, Ações, FIIs, Fundos), excluindo a reserva de emergência." },
            { name: "aporteMensal", label: "Capacidade de Aporte Mensal", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Valor que você planeja destinar todo mês para novos investimentos." },
            { name: "objetivoPrincipal", label: "Principal Objetivo Financeiro (além da aposentadoria)", type: "select", options: ["Compra de Imóvel ou Bem de Alto Valor", "Educação dos Filhos / Família", "Abrir ou Expandir Negócio Próprio", "Transição de Carreira / Sabático", "Crescimento de Patrimônio Geral", "Independência Financeira Antecipada"], required: true },
            { 
                name: "valorObjetivoPrincipal", 
                label: (d) => {
                    const obj = d.objetivoPrincipal
                    if (obj === "Compra de Imóvel ou Bem de Alto Valor") return "Qual o valor estimado do imóvel ou bem a ser adquirido?"
                    if (obj === "Educação dos Filhos / Família") return "Qual o custo total estimado para o projeto educacional?"
                    if (obj === "Abrir ou Expandir Negócio Próprio") return "Qual o capital necessário para iniciar ou expandir o negócio?"
                    if (obj === "Transição de Carreira / Sabático") return "Qual a reserva total necessária para o período de transição?"
                    if (obj === "Independência Financeira Antecipada" || obj === "Crescimento de Patrimônio Geral") {
                        return "Qual a renda mensal que você gostaria de usufruir? (Em valores de hoje)"
                    }
                    return "Qual o valor estimado para esse objetivo?"
                }, 
                type: "currency", 
                placeholder: (d) => {
                    const obj = d.objetivoPrincipal
                    if (obj === "Compra de Imóvel ou Bem de Alto Valor") return "Ex: R$ 800.000,00"
                    if (obj === "Educação dos Filhos / Família") return "Ex: R$ 250.000,00"
                    if (obj === "Abrir ou Expandir Negócio Próprio") return "Ex: R$ 300.000,00"
                    if (obj === "Transição de Carreira / Sabático") return "Ex: R$ 120.000,00"
                    if (obj === "Independência Financeira Antecipada" || obj === "Crescimento de Patrimônio Geral") {
                        return "Ex: R$ 15.000,00 / mês"
                    }
                    return "R$ 0,00"
                }, 
                required: true, 
                helpText: (d) => {
                    const obj = d.objetivoPrincipal
                    if (obj === "Compra de Imóvel ou Bem de Alto Valor") return "Valor de compra do imóvel ou bem pretendido a poder de compra de hoje."
                    if (obj === "Educação dos Filhos / Família") return "Estimativa de gastos totais com faculdade, intercâmbio ou cursos."
                    if (obj === "Abrir ou Expandir Negócio Próprio") return "Capital inicial necessário para viabilizar o investimento no negócio."
                    if (obj === "Transição de Carreira / Sabático") return "Valor total para custear o período sem renda de trabalho."
                    if (obj === "Independência Financeira Antecipada" || obj === "Crescimento de Patrimônio Geral") {
                        return "Informe a renda mensal líquida desejada a poder de compra de hoje. O montante total necessário é calculado pela ARVO."
                    }
                    return "Informe o valor estimado em valores de hoje."
                }
            },
            { name: "prazoPrincipalObjetivo", label: "Em quanto tempo pretende alcançar esse objetivo?", type: "select", options: ["Curto prazo (até 2 anos)", "Médio prazo (2 a 5 anos)", "Longo prazo (5 a 10 anos)", "Mais de 10 anos"], required: true },
            { name: "acumuladoObjetivoPrincipal", label: "Quanto você já tem reservado para esse objetivo? (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false },
            { name: "prioridadeAportes", label: "Prioridade Imediata dos seus Próximos Aportes", type: "select", options: ["Completar Reserva de Emergência", "Acelerar esse Objetivo de Médio Prazo", "Acelerar Aposentadoria / Liberdade Financeira", "Diversificação Internacional"], required: true },
            { name: "distribuicaoAportes", label: "Distribuição mensal sugerida dos aportes (Opcional)", type: "text", placeholder: "Ex: Reserva R$ 1.500; Meta principal R$ 2.000; Aposentadoria R$ 4.000", required: false, helpText: "Informe como pretende dividir o aporte mensal entre reserva, metas e aposentadoria (separado por ponto e vírgula)." }
        ],
        analysis: [
            "Viabilidade Matemática da Meta Principal vs. Aporte",
            "Efeito dos Juros Compostos no Horizonte Estipulado",
            "Taxa de Poupança vs. Renda Líquida Total",
            "Plano de Distribuição dos Novos Aportes"
        ]
    },
    {
        title: "Futuro & Aposentadoria",
        short: "Independência Financeira",
        status: "Marco 4 de 6",
        desc: "Projeção de acumulação do capital necessário para sustentar seu padrão de vida desejado na aposentadoria (Regra dos 4%).",
        objective: "Calcular o capital de independência financeira e medir o gap temporal.",
        delivery: "Projeção de acumulação, gap de independência e aporte ideal necessário.",
        signal: "Você tem um plano com data-alvo e aporte calibrado para sua meta de renda.",
        icon: <Landmark className="text-[#2B6E76] shrink-0" size={24} />,
        fields: [
            { name: "idadeIf", label: "Idade Desejada para Aposentadoria / Transição", type: "number", placeholder: "Ex: 60", required: true, min: 25, max: 100, helpText: "Idade em que você planeja parar ou ter independência para trabalhar por escolha." },
            { name: "rendaAposentadoria", label: "Renda Mensal Desejada na Aposentadoria (Valores de Hoje)", type: "currency", placeholder: "R$ 0,00", required: true, helpText: "Renda líquida mensal pretendida a poder de compra de hoje." },
            { name: "expectativaInss", label: "Pretende contar com benefício do INSS / RPPS?", type: "select", options: ["Sim, pretendo contar", "Parcialmente (apenas piso/teto base)", "Não pretendo depender do INSS"], required: true },
            { name: "valorInss", label: "Estimativa Mensal de Benefício do INSS", type: "currency", placeholder: "R$ 0,00", required: true, conditional: (d) => d.expectativaInss !== "Não pretendo depender do INSS", helpText: "Valor bruto estimado de aposentadoria pública." },
            { name: "possuiPrevidencia", label: "Possui Previdência Privada contratada?", type: "select", options: ["Não possuo previdência", "PGBL", "VGBL", "Ambos (PGBL + VGBL)"], required: true },
            { name: "saldoPrevidencia", label: "Saldo Acumulado em Previdência (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, conditional: (d) => Boolean(d.possuiPrevidencia && d.possuiPrevidencia !== "Não possuo previdência") }
        ],
        analysis: [
            "Capital Necessário pela Regra dos 4% (300x custo mensal)",
            "Projeção Composta com a Carteira da Bússola",
            "Cálculo do Gap Projetado até a Idade Alvo",
            "Aporte Mensal Ideal para Cobertura Plena da Meta"
        ]
    },
    {
        title: "Inteligência Fiscal & Eficiência Tributária",
        short: "IR, Benefício PGBL e Isenções",
        status: "Marco 5 de 6",
        desc: "Mapeamento da eficiência tributária sobre seus rendimentos e investimentos para reter mais patrimônio de forma 100% legal.",
        objective: "Identificar atalhos fiscais legítimos e evitar perdas silenciosas com tributação ineficiente.",
        delivery: "Diagnóstico de elegibilidade a PGBL e oportunidades de ativos isentos.",
        signal: "Sua estrutura fiscal está otimizada para o seu regime de renda.",
        icon: <ShieldCheck className="text-[#2B6E76] shrink-0" size={24} />,
        fields: [
            { name: "declaracaoIr", label: "Modelo de Declaração do Imposto de Renda", type: "select", options: ["Completa (por deduções legais)", "Simplificada (desconto padrão de 20%)", "Isento", "Não sei informar"], required: true, helpText: "A declaração completa é pré-requisito legal para deduzir até 12% da renda bruta via PGBL." },
            { name: "faixaRenda", label: "Faixa de Renda Tributável Anual", type: "select", options: ["Isento de IRPF", "Faixa Intermediária (7,5% a 22,5%)", "Alíquota Máxima (27,5%)"], required: true },
            { name: "tipoRendimento", label: "Origem Principal dos seus Rendimentos", type: "select", options: ["Salário CLT", "Pró-labore", "Distribuição de Lucros / Dividendos", "Autônomo (Carnê-Leão)", "Misto (CLT + PJ/Outros)"], required: true },
            { name: "possuiPj", label: "Possui Empresa ou CNPJ Ativo?", type: "select", options: ["Não possuo empresa", "MEI", "Simples Nacional", "Lucro Presumido", "Lucro Real"], required: true },
            { name: "gastosDedutiveis", label: "Possui despesas dedutíveis relevantes?", type: "select", options: ["Sim - Despesas expressivas com saúde/educação/dependentes", "Sim - Volume moderado", "Não / Despesas baixas"], required: true, helpText: "Despesas médicas, instrução própria/dependentes e previdência PGBL." },
            { name: "rendaTributavelAnual", label: "Renda Tributável Anual Estimada (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, helpText: "Usada para calcular o teto exato de 12% de dedução em PGBL na declaração completa." },
            { name: "pgblAtual", label: "Aporte Anual Atual em PGBL (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, helpText: "Valor já contribuído em PGBL ao longo do ano." },
            { name: "ativosIsentos", label: "Ativos Isentos de IR Utilizados (Opcional)", type: "text", placeholder: "Ex: LCI, LCA, CRI, CRA, Debêntures Incentivadas", required: false, helpText: "Liste os títulos ou classes isentas de IR que compõem sua estratégia." }
        ],
        analysis: [
            "Elegibilidade e Oportunidade de Diferimento Fiscal via PGBL (até 12%)",
            "Eficiência da Renda Tributável vs. Isenções (LCI/LCA/CRI/CRA/Debêntures)",
            "Diagnóstico de Compensação de Perdas em Renda Variável",
            "Mapeamento de Eficiência Societária e Distribuição de Lucros"
        ]
    },
    {
        title: "Legado & Estrutura Sucessória",
        short: "Regime de Bens e Transmissão",
        status: "Marco 6 de 6",
        desc: "Organização preventiva da sucessão patrimonial para proteger herdeiros, mitigar custos de inventário e evitar conflitos.",
        objective: "Mapear a divisão legal de bens e estruturar transferência de patrimônio com liquidez.",
        delivery: "Diagnóstico sucessório, impacto de ITCMD e diretrizes de blindagem familiar.",
        signal: "Sua família possui diretrizes claras e liquidez estruturada para processos sucessórios.",
        icon: <Building2 className="text-[#2B6E76] shrink-0" size={24} />,
        fields: [
            { name: "regimeBens", label: "Regime de Bens do Casamento ou União Estável", type: "select", options: ["Comunhão Parcial de Bens", "Comunhão Universal de Bens", "Separação Total de Bens", "Participação Final nos Aquestos", "Solteiro / Não se aplica"], required: true, helpText: "Define a meação patrimonial e os direitos concorrentes do cônjuge na herança." },
            { name: "pactoAntenupcial", label: "Possui Pacto Antenupcial ou Escritura de União Estável?", type: "radio", options: ["Sim", "Não", "Não se aplica"], required: false },
            { name: "filhosMenores", label: "Possui Filhos ou Dependentes Menores de Idade?", type: "radio", options: ["Sim, possuo", "Não possuo"], required: true, helpText: "A presença de herdeiros menores exige inventário judicial e tutela patrimonial." },
            { name: "empresaFamiliar", label: "Possui Participação em Empresa Familiar ou Sociedade Fechada?", type: "radio", options: ["Sim, possuo", "Não possuo"], required: true, helpText: "Exige alinhamento com contrato social e acordo de sócios." },
            { name: "possuiAcordoSocios", label: "Possui Acordo de Sócios ou Cláusula Sucessória na Empresa?", type: "radio", options: ["Sim", "Não", "Não se aplica"], required: false, conditional: (d) => d.empresaFamiliar === "Sim, possuo" },
            { name: "possuiTestamento", label: "Possui Testamento Formal ou Diretivas de Vontade?", type: "radio", options: ["Sim", "Não"], required: true, helpText: "Permite dispor livremente de até 50% da parte disponível da herança." },
            { name: "possuiDossieFamiliar", label: "Possui Dossiê Financeiro Familiar organizado?", type: "radio", options: ["Sim", "Não"], required: false, helpText: "Documento reunindo instituições, apólices, contatos e orientações para a família." },
            { name: "imoveisValorTotal", label: "Valor Estimado dos Imóveis (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, helpText: "Valor de mercado somado dos imóveis para estimativa de patrimônio inventariável." },
            { name: "imoveisDividaTotal", label: "Saldo Devedor de Financiamento dos Imóveis (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, helpText: "Abatido para apuração do patrimônio líquido imobiliário." },
            { name: "vgblForaInventario", label: "Saldo em VGBL (fora do inventário) (Opcional)", type: "currency", placeholder: "R$ 0,00", required: false, helpText: "Recursos em VGBL são transmitidos diretamente aos beneficiários sem passar por inventário." },
            { name: "aliquotaItcmd", label: "Alíquota de ITCMD Estimada (%) (Opcional)", type: "number", placeholder: "8", required: false, min: 0, max: 16, helpText: "Padrão de 8% (teto constitucional atual). O planejador pode ajustar conforme a UF." }
        ],
        analysis: [
            "Mapeamento de Meação vs. Herança por Classe de Ativo",
            "Estimativa de Liquidez para ITCMD (2% a 8%) e Custas de Inventário",
            "Uso Estratégico de Previdência VGBL (Transmissão fora de inventário)",
            "Checklist de Governança e Dossiê Financeiro Familiar"
        ]
    }
]

const SUITABILITY_INFO = {
    title: "Suitability & Tolerância ao Risco",
    short: "Seu Perfil de Investidor",
    status: "Diagnóstico Complementar",
    desc: "Avaliação técnica das 4 dimensões de suitability da CVM e ANBIMA para calibrar a tolerância a risco e definir sua carteira ideal na Bússola ARVO.",
    question: "Qual é a sua real tolerância à volatilidade e o perfil da sua carteira?",
    analysis: [
        "Score Dimensional de Tolerância Emocional ao Risco",
        "Classificação do Perfil Oficial ARVO (Abrigo, Ritmo, Visão ou Oceano)",
        "Calibração de Tolerância a Volatilidade na Bússola",
        "Alinhamento com as Normas de Suitability da CVM"
    ],
    howArvoDoes: [
        "Avaliação das 4 dimensões oficiais de perfil da CVM e ANBIMA",
        "Calibração de tolerância a oscilações e drawdown aceito",
        "Definição do modelo oficial de alocação (Abrigo, Ritmo, Visão ou Oceano)",
        "Parâmetros objetivos de rebalanceamento e bandas de risco"
    ]
}

const ROUTE_PROGRESS_DESCRIPTIONS = [
    "Marco 1: Mapeie suas entradas e gastos essenciais. É o ponto de partida onde todo o plano financeiro se apoia.",
    "Marco 2: Identifique vulnerabilidades pessoais e familiares para isolar riscos de perda de renda ou despesas graves.",
    "Marco 3: Estruture suas metas patrimoniais e alinhe o valor e o prazo com a sua capacidade de aporte mensal.",
    "Marco 4: Calcule o patrimônio necessário para a aposentadoria sustentável e descubra se há gap na projeção.",
    "Marco 5: Avalie sua eficiência no Imposto de Renda e analise a oportunidade de diferimento fiscal via PGBL.",
    "Marco 6: Organize a estrutura patrimonial e familiar para mitigar custos de ITCMD e burocracias de inventário."
]

const MARCO_THEME_COLORS = [
    "#123044", // Marco 1 - Raio-X Financeiro
    "#2F8466", // Marco 2 - Riscos Pessoais
    "#5687AF", // Marco 3 - Patrimônio & Metas
    "#C08A34", // Marco 4 - Futuro & Aposentadoria
    "#B34A3C", // Marco 5 - Inteligência Fiscal
    "#8B7355", // Marco 6 - Legado & Sucessão
]

const MARCO_QUESTIONS = [
    "Para onde vai o dinheiro, e quanto sobra para construir o futuro?",
    "O que acontece com o plano se algo der errado na saúde ou na renda?",
    "Cada real investido está no lugar certo para o objetivo e prazo certo?",
    "Quanto preciso acumular para ter a renda que quero e em quanto tempo?",
    "Quanto do retorno e da renda realmente fica com você após impostos?",
    "Como o patrimônio chega a quem você quer, com menor custo e atrito?"
]

const MARCO_HOW_ARVO_DOES = [
    [
        "Diagnóstico do fluxo mensal real e identificação de desperdícios",
        "Reserva de emergência dimensionada tecnicamente (6 a 12 meses)",
        "Meta de poupança mensal vinculada à sua capacidade financeira",
        "Cálculo da taxa de comprometimento e inflação pessoal"
    ],
    [
        "Mapeamento de vulnerabilidades biológicas e perda temporária de renda",
        "Dimensionamento de capital segurado estritamente necessário",
        "Orientação isenta e fee-only (sem comissões de corretoras)",
        "Revisão de apólices existentes para cortar custos duplicados"
    ],
    [
        "Conexão direta entre objetivos de vida e prazos de maturação",
        "Viabilidade matemática de compra de imóveis, educação ou transições",
        "Estratégia de aportes mensais com alocação diversificada",
        "Definição de metas de curto (2a), médio (2-5a) e longo prazo (5a+)"
    ],
    [
        "Cálculo do capital de independência pela Regra dos 4% (300x gastos)",
        "Simulação de renda passiva mensal na aposentadoria com juro real",
        "Projeção composta com as carteiras calibradas da Bússola ARVO",
        "Cálculo do gap temporal e ajuste do aporte necessário até a data-alvo"
    ],
    [
        "Análise comparativa de declaração Completa vs. Simplificada",
        "Uso eficiente do diferimento fiscal via previdência PGBL (até 12%)",
        "Seleção de ativos isentos de IRPF (LCI/LCA, CRI/CRA e Debêntures)",
        "Planejamento de retiradas e tributação societária (lucro vs. pró-labore)"
    ],
    [
        "Diagnóstico de custos e prazos de inventário por estado (ITCMD de 2% a 8%)",
        "Planejamento sucessório com uso de previdência VGBL fora de inventário",
        "Alinhamento do regime de bens, pacto antenupcial e meação familiar",
        "Estruturação de governança familiar e checklist de continuidade patrimonial"
    ]
]

// ─── VALIDATION ENGINE ────────────────────────────────────────────────────────
function validateStepFields(
    stepIndex: number, 
    formData: Record<string, string>
): { isValid: boolean; errors: Record<string, string>; missingFields: string[] } {
    const errors: Record<string, string> = {}
    const missingFields: string[] = []

    if (stepIndex === 0) {
        // Marco 1: Raio-X Financeiro & Fluxo de Caixa
        const parseDigits = (v?: string) => parseInt((v || "").replace(/\D/g, "") || "0", 10)
        
        const hasIncome = 
            parseDigits(formData.salarioLiquido) > 0 ||
            parseDigits(formData.rendaClt) > 0 ||
            parseDigits(formData.rendaProLabore) > 0 ||
            parseDigits(formData.rendaLucrosDividendos) > 0 ||
            parseDigits(formData.rendaAlugueis) > 0 ||
            parseDigits(formData.rendaInvestimentos) > 0 ||
            parseDigits(formData.rendaPensaoAposentadoria) > 0 ||
            parseDigits(formData.rendaExtraFreelance) > 0

        if (!hasIncome) {
            errors.salarioLiquido = "Informe ao menos uma fonte de renda mensal líquida."
            missingFields.push("salarioLiquido")
        }

        if (!formData.tipoVinculo?.trim()) {
            errors.tipoVinculo = "Selecione o vínculo profissional principal."
            missingFields.push("tipoVinculo")
        }

        const hasBasketExpenses = Object.keys(formData).some(k => k.startsWith("gasto_") && parseDigits(formData[k]) > 0)
        const hasLegacyExpenses = 
            parseDigits(formData.gastoMoradia) > 0 ||
            parseDigits(formData.gastoAlimentacao) > 0 ||
            parseDigits(formData.gastoTransporte) > 0 ||
            parseDigits(formData.gastoSaude) > 0

        let hasCustomExpenses = false
        if (formData.customExpensesJson) {
            try {
                const parsed = JSON.parse(formData.customExpensesJson)
                if (Array.isArray(parsed) && parsed.some((p: any) => parseDigits(p.value) > 0)) {
                    hasCustomExpenses = true
                }
            } catch (e) {}
        }

        if (!hasBasketExpenses && !hasLegacyExpenses && !hasCustomExpenses) {
            errors.gastos = "Preencha seus gastos habituais ou importe uma fatura de cartão."
            missingFields.push("gastos")
        }

        return { isValid: missingFields.length === 0, errors, missingFields }
    }

    const step = PLAN_DATA[stepIndex]
    if (!step) return { isValid: true, errors, missingFields }

    step.fields.forEach(field => {
        // Check conditional visibility
        if (field.conditional && !field.conditional(formData)) {
            return
        }

        const fieldLabel = getFieldLabel(field, formData)
        const value = formData[field.name]?.trim() ?? ""

        if (field.required && !value) {
            errors[field.name] = `O campo "${fieldLabel}" é obrigatório.`
            missingFields.push(field.name)
            return
        }

        if (value && field.type === "number") {
            const num = Number(value)
            if (isNaN(num)) {
                errors[field.name] = "Informe um número válido."
                missingFields.push(field.name)
            } else if (field.min !== undefined && num < field.min) {
                errors[field.name] = `O valor mínimo é ${field.min}.`
                missingFields.push(field.name)
            } else if (field.max !== undefined && num > field.max) {
                errors[field.name] = `O valor máximo é ${field.max}.`
                missingFields.push(field.name)
            }
        }

        if (field.type === "currency") {
            const cleanDigits = value.replace(/\D/g, "")
            const num = parseInt(cleanDigits || "0", 10)
            if (field.required && (!cleanDigits || num === 0)) {
                errors[field.name] = `Informe o valor para "${fieldLabel}".`
                missingFields.push(field.name)
            }
        }
    })

    // Additional cross-field checks
    if (stepIndex === 3) {
        const idadeAtual = parseInt(formData.idade || "35", 10)
        const idadeIf = parseInt(formData.idadeIf || "0", 10)
        if (idadeIf > 0 && idadeIf <= idadeAtual) {
            errors.idadeIf = `A idade de aposentadoria (${idadeIf}) deve ser superior à sua idade atual (${idadeAtual}).`
            if (!missingFields.includes("idadeIf")) missingFields.push("idadeIf")
        }
    }

    return {
        isValid: Object.keys(errors).length === 0,
        errors,
        missingFields
    }
}

function isSuitabilityCompletedCheck(formData: Record<string, string>): boolean {
    return SUITABILITY_QUESTIONS.every(q => Boolean(formData[q.name]?.trim()))
}

function computeStepStatus(
    stepIndex: number,
    formData: Record<string, string>,
    attemptedSteps: Set<number>
): StepStatus {
    if (!formData || Object.keys(formData).length === 0) {
        return "not_started"
    }

    if (stepIndex === 0) {
        const validation = validateStepFields(0, formData)
        if (validation.isValid) return "completed"
        const parseDigits = (v?: string) => parseInt((v || "").replace(/\D/g, "") || "0", 10)
        const hasAny = parseDigits(formData.salarioLiquido) > 0 || 
            parseDigits(formData.rendaClt) > 0 || 
            parseDigits(formData.rendaProLabore) > 0 || 
            Boolean(formData.tipoVinculo?.trim()) ||
            Object.keys(formData).some(k => k.startsWith("gasto_") && parseDigits(formData[k]) > 0)
        if (hasAny) return "in_progress"
        return "not_started"
    }

    const step = PLAN_DATA[stepIndex]
    if (!step || !step.fields || step.fields.length === 0) return "not_started"

    const validation = validateStepFields(stepIndex, formData)
    
    const activeFields = step.fields.filter(f => !f.conditional || f.conditional(formData))
    const filledFields = activeFields.filter(f => {
        const val = formData[f.name]?.trim()
        return val !== undefined && val !== "" && val !== "R$ 0,00" && val !== "R$ 0"
    })

    if (filledFields.length === 0) return "not_started"

    // Only mark completed if ALL active required fields are valid and fully filled
    if (validation.isValid) {
        return "completed"
    }

    return "in_progress"
}

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function PlanejamentoJornadaPage() {
    const router = useRouter()
    const [current, setCurrent] = useState(0)
    const [formData, setFormData] = useState<Record<string, string>>({})
    const [customExpenses, setCustomExpenses] = useState<CustomExpense[]>([])
    const [showDashboard, setShowDashboard] = useState(false)
    const [isHydrated, setIsHydrated] = useState(false)
    const [quizQuestionIndex, setQuizQuestionIndex] = useState(0)
    const [showQuizResult, setShowQuizResult] = useState(false)
    const [isSuitabilityOpen, setIsSuitabilityOpen] = useState(false)
    
    // Validation & Error States
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [attemptedSteps, setAttemptedSteps] = useState<Set<number>>(new Set())

    // Auto-Save States
    const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "pending" | "error">("saved")
    const [lastSavedTime, setLastSavedTime] = useState<string | null>(null)
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const containerRef = useRef<HTMLDivElement | null>(null)

    // Format currency for inputs
    const formatCurrencyInput = (val: string) => {
        const clean = val.replace(/\D/g, "")
        if (!clean) return ""
        const num = parseInt(clean, 10) / 100
        return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(num)
    }

    // ─── PERSISTENCE (LOAD) ────────────────────────────────────────────────────
    useEffect(() => {
        let isMounted = true

        // 1. Instantly read local draft
        if (typeof window !== "undefined") {
            try {
                const localRaw = localStorage.getItem("arvo_jornada_draft_v2")
                if (localRaw) {
                    const parsed = JSON.parse(localRaw)
                    if (parsed && typeof parsed === "object") {
                        setFormData(parsed)
                        if (parsed.customExpensesJson) {
                            try {
                                const exp = JSON.parse(parsed.customExpensesJson)
                                if (Array.isArray(exp)) setCustomExpenses(exp)
                            } catch (e) {}
                        }
                    }
                }
            } catch (e) {
                console.warn("Could not read local draft:", e)
            }
        }

        // 2. Fetch server progress with timeout race
        async function syncServerProgress() {
            try {
                const serverCall = getJornadaProgress()
                const timeoutCall = new Promise<{ success: false }>((resolve) => 
                    setTimeout(() => resolve({ success: false }), 800)
                )
                const res = await Promise.race([serverCall, timeoutCall])
                
                if (!isMounted) return
                if (res && "success" in res && res.success && (res as any).data) {
                    const serverData = (res as any).data as Record<string, string>
                    // Only populate from server if local form data is empty
                    setFormData(prev => {
                        if (Object.keys(prev).length === 0) {
                            return serverData
                        }
                        return prev
                    })
                    if ((res as any).isCompleted) {
                        setShowDashboard(true)
                    }
                    if (serverData.customExpensesJson) {
                        setCustomExpenses(prev => {
                            if (prev.length === 0) {
                                try {
                                    const parsed = JSON.parse(serverData.customExpensesJson)
                                    if (Array.isArray(parsed)) return parsed
                                } catch (e) {}
                            }
                            return prev
                        })
                    }
                    const isAllSuitabilityAnswered = SUITABILITY_QUESTIONS.every(q => Boolean(serverData[q.name]))
                }
            } catch (e) {
                console.warn("Could not sync server progress:", e)
            } finally {
                if (isMounted) {
                    setIsHydrated(true)
                    setLastSavedTime(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))
                }
            }
        }

        syncServerProgress()

        const handleBeforeUnload = () => {
            if (pendingSaveRef.current) {
                saveJornadaProgress(pendingSaveRef.current.data, pendingSaveRef.current.isCompleted).catch(() => {})
            }
        }
        window.addEventListener("beforeunload", handleBeforeUnload)

        return () => {
            isMounted = false
            window.removeEventListener("beforeunload", handleBeforeUnload)
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current)
                saveTimeoutRef.current = null
            }
            if (pendingSaveRef.current) {
                saveJornadaProgress(pendingSaveRef.current.data, pendingSaveRef.current.isCompleted).catch(() => {})
                pendingSaveRef.current = null
            }
        }
    }, [])

    // ─── PERSISTENCE (DEBOUNCED SAVE) ──────────────────────────────────────────
    const pendingSaveRef = useRef<{ data: Record<string, string>; isCompleted: boolean } | null>(null)

    const triggerSave = useCallback((dataToSave: Record<string, string>, isCompletedFlag: boolean = false) => {
        setSaveStatus("saving")
        pendingSaveRef.current = { data: dataToSave, isCompleted: isCompletedFlag }
        
        // Instant local draft save
        if (typeof window !== "undefined") {
            try {
                localStorage.setItem("arvo_jornada_draft_v2", JSON.stringify(dataToSave))
            } catch (e) {}
        }

        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
        }

        saveTimeoutRef.current = setTimeout(async () => {
            try {
                const res = await saveJornadaProgress(dataToSave, isCompletedFlag)
                if (res?.success) {
                    setSaveStatus("saved")
                    setLastSavedTime(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))
                    if (pendingSaveRef.current?.data === dataToSave) {
                        pendingSaveRef.current = null
                    }
                } else {
                    setSaveStatus("error")
                }
            } catch (error) {
                setSaveStatus("error")
            }
        }, 400)
    }, [])

    // Handle single input update
    const handleInputChange = useCallback((name: string, value: string) => {
        setFormData((prev) => {
            if (prev[name] === value) return prev
            const nextData = { ...prev, [name]: value }
            setSaveStatus("pending")
            triggerSave(nextData, false)
            return nextData
        })

        if (name === "customExpensesJson") {
            try {
                const exp = JSON.parse(value)
                if (Array.isArray(exp)) setCustomExpenses(exp)
            } catch (e) {}
        }

        // Clear error on change if field becomes valid
        setFieldErrors((prev) => {
            if (prev[name]) {
                const nextErrors = { ...prev }
                delete nextErrors[name]
                return nextErrors
            }
            return prev
        })
    }, [triggerSave])

    // Handle batch updates (e.g. from credit card invoice reconciliation)
    const handleBulkChange = useCallback((updates: Record<string, string>) => {
        setFormData((prev) => {
            let hasChanged = false
            for (const [key, value] of Object.entries(updates)) {
                if (prev[key] !== value) {
                    hasChanged = true
                    break
                }
            }
            if (!hasChanged) {
                return prev
            }
            const nextData = { ...prev, ...updates }
            setTimeout(() => {
                setSaveStatus("pending")
                triggerSave(nextData, false)
            }, 0)
            return nextData
        })
    }, [triggerSave])

    // Handle Custom Expenses (Etapa 1)
    const handleAddCustomExpense = () => {
        const newExpense: CustomExpense = {
            id: Date.now().toString(),
            name: "",
            value: "",
            reajuste: ""
        }
        const updated = [...customExpenses, newExpense]
        setCustomExpenses(updated)
        const nextData = {
            ...formData,
            customExpensesJson: JSON.stringify(updated)
        }
        setFormData(nextData)
        triggerSave(nextData, false)
    }

    const handleUpdateCustomExpense = (id: string, key: "name" | "value" | "reajuste", val: string) => {
        const updated = customExpenses.map(item => item.id === id ? { ...item, [key]: val } : item)
        setCustomExpenses(updated)
        const nextData = {
            ...formData,
            customExpensesJson: JSON.stringify(updated)
        }
        setFormData(nextData)
        triggerSave(nextData, false)
    }

    const handleRemoveCustomExpense = (id: string) => {
        const updated = customExpenses.filter(item => item.id !== id)
        setCustomExpenses(updated)
        const nextData = {
            ...formData,
            customExpensesJson: JSON.stringify(updated)
        }
        setFormData(nextData)
        triggerSave(nextData, false)
    }

    // Step Statuses & Progress Computations
    const stepStatuses: StepStatus[] = useMemo(() => {
        return PLAN_DATA.map((_, idx) => computeStepStatus(idx, formData, attemptedSteps))
    }, [formData, attemptedSteps])

    const completedStepsCount = useMemo(() => {
        return PLAN_DATA.filter((_, idx) => validateStepFields(idx, formData).isValid).length
    }, [formData])

    const globalProgressPct = useMemo(() => {
        return Math.round((completedStepsCount / PLAN_DATA.length) * 100)
    }, [completedStepsCount])

    // Total expenses calculation
    const totalExpenses = useMemo(() => {
        const parseValue = (val?: string) => {
            if (!val) return 0
            const clean = val.replace(/\D/g, "")
            if (!clean) return 0
            return parseInt(clean, 10) / 100
        }

        let basketTotal = 0
        let hasBasket = false
        const commitmentKeys = ["financiamento_imobiliario", "financiamento_veicular", "outros_emprestimos"]
        Object.entries(formData).forEach(([k, v]) => {
            if (k.startsWith("gasto_") || commitmentKeys.includes(k)) {
                let val = 0
                if (commitmentKeys.includes(k) && !v.includes(",") && !v.includes("R$")) {
                    const num = parseFloat(v.replace(/[^\d.]/g, ""))
                    val = isFinite(num) ? num : 0
                } else {
                    val = parseValue(v)
                }
                if (val > 0) {
                    basketTotal += val
                    hasBasket = true
                }
            }
        })

        const moradia = parseValue(formData.gastoMoradia)
        const alimentacao = parseValue(formData.gastoAlimentacao)
        const transporte = parseValue(formData.gastoTransporte)
        const saude = parseValue(formData.gastoSaude)
        const dividas = formData.possuiDividas === "Sim, possuo" ? parseValue(formData.parcelasDividas) : 0
        const customTotal = customExpenses.reduce((sum, item) => sum + parseValue(item.value), 0)

        const legacyTotal = moradia + alimentacao + transporte + saude + dividas + customTotal

        return hasBasket ? basketTotal + customTotal : legacyTotal
    }, [formData, customExpenses])

    const totalExpensesFormatted = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalExpenses)

    // Suitability calculations
    const suitabilityDiagnostic = useMemo(() => {
        return getSuitabilityDiagnostic(formData)
    }, [formData])

    const isSuitabilityCompleted = useMemo(() => {
        return isSuitabilityCompletedCheck(formData)
    }, [formData])

    // Suitability Option Selection
    const handleSelectQuizOption = (questionName: string, optionText: string) => {
        const nextData = { ...formData, [questionName]: optionText }
        setFormData(nextData)
        
        if (fieldErrors[questionName]) {
            const nextErrors = { ...fieldErrors }
            delete nextErrors[questionName]
            setFieldErrors(nextErrors)
        }

        triggerSave(nextData, false)

        setTimeout(() => {
            if (quizQuestionIndex < SUITABILITY_QUESTIONS.length - 1) {
                setQuizQuestionIndex(prev => prev + 1)
            } else {
                setShowQuizResult(true)
            }
        }, 180)
    }

    // Advance to next step (non-blocking, saves progress)
    const goNext = async () => {
        setFieldErrors({})

        if (current < PLAN_DATA.length - 1) {
            const nextStep = current + 1
            setCurrent(nextStep)
            window.scrollTo({ top: 0, behavior: "smooth" })
            await saveJornadaProgress(formData, false)
        } else {
            // Final completion — salva e leva para /dashboard/plano (§8.1)
            await saveJornadaProgress(formData, true)
            router.push("/dashboard/plano")
        }
    }

    // Direct step jump from navigation
    const handleStepJump = (idx: number) => {
        // Clear previous step error highlights on switch
        setFieldErrors({})
        setIsSuitabilityOpen(false)
        setCurrent(idx)
        window.scrollTo({ top: 0, behavior: "smooth" })
    }

    if (!isHydrated) {
        return (
            <div className="min-h-[calc(100vh-62px)] flex flex-col items-center justify-center bg-[#F5F6F4] text-[#123044] space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#2B6E76]" />
                <p className="text-xs font-semibold text-[#5B6B75]">Carregando seus dados da Jornada ARVO...</p>
            </div>
        )
    }

    if (showDashboard) {
        return (
            <PlanoArvoDashboard 
                formData={formData} 
                onBack={() => setShowDashboard(false)} 
            />
        )
    }

    const currentStepData = PLAN_DATA[current]
    const currentQuizQ = SUITABILITY_QUESTIONS[quizQuestionIndex]

    return (
        <div ref={containerRef} className="min-h-screen text-[var(--arvo-ink)] font-sans bg-[var(--arvo-bg)]">
            <div className="max-w-[1200px] mx-auto space-y-6 sm:space-y-8">
                
                {/* ─── HEADER & NAUTICAL ROUTE STATUS ────────────────────────────────── */}
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="arvo-eyebrow">Carta Náutica ARVO</span>
                        <div className="inline-flex items-center gap-1.5 text-xs text-[var(--arvo-muted)]">
                            {saveStatus === "saving" && (
                                <>
                                    <Loader2 size={12} className="animate-spin text-[var(--arvo-primary)]" />
                                    <span>Salvando rota...</span>
                                </>
                            )}
                            {saveStatus === "saved" && lastSavedTime && (
                                <>
                                    <Check size={12} className="text-[var(--arvo-positive)]" />
                                    <span>Salvo às {lastSavedTime}</span>
                                </>
                            )}
                            {saveStatus === "pending" && (
                                <span className="text-[var(--arvo-attention)]">Alterações pendentes</span>
                            )}
                            {saveStatus === "error" && (
                                <span className="text-[var(--arvo-negative)] flex items-center gap-1">
                                    <AlertCircle size={12} /> Salvo apenas localmente
                                </span>
                            )}
                        </div>
                    </div>

                    <PageHeader
                        title="Diagnóstico em 6 marcos"
                        description="Organizamos suas finanças com dados reais para identificar vulnerabilidades, projetar sua independência e estruturar o seu patrimônio."
                        actions={
                            <div className="flex items-stretch gap-3 flex-wrap">
                                {/* KPI: Perfil & Suitability */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsSuitabilityOpen(true)
                                        document.getElementById("form-section")?.scrollIntoView({ behavior: "smooth" })
                                    }}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-[16px] border transition-colors cursor-pointer ${
                                        isSuitabilityOpen
                                            ? "bg-[var(--arvo-primary)] text-white border-[var(--arvo-primary)]"
                                            : isSuitabilityCompleted
                                                ? "bg-[var(--arvo-primary-tint)] text-[var(--arvo-ink)] border-[var(--arvo-line)] hover:border-[var(--arvo-primary)]"
                                                : "bg-[var(--arvo-surface)] text-[var(--arvo-ink)] border-[var(--arvo-line)] shadow-[var(--arvo-shadow)] hover:border-[var(--arvo-primary)]"
                                    }`}
                                >
                                    <span className={`w-9 h-9 rounded-[12px] flex items-center justify-center shrink-0 ${
                                        isSuitabilityOpen ? "bg-white/15 text-white" : "bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)]"
                                    }`}>
                                        <Compass size={18} />
                                    </span>
                                    <div className="text-left">
                                        <div className={`text-xs font-semibold uppercase tracking-[0.06em] ${isSuitabilityOpen ? "text-white/80" : "text-[var(--arvo-muted)]"}`}>
                                            Perfil
                                        </div>
                                        <div className="text-sm font-semibold leading-tight">
                                            {isSuitabilityCompleted ? suitabilityDiagnostic.label : "Preencher suitability"}
                                        </div>
                                    </div>
                                    {isSuitabilityCompleted && !isSuitabilityOpen && (
                                        <Check size={14} className="text-[var(--arvo-positive)] ml-0.5" strokeWidth={2.5} />
                                    )}
                                </button>

                                {/* KPI: Progresso da rota */}
                                <div className="flex items-center gap-3 bg-[var(--arvo-surface)] border border-[var(--arvo-line)] rounded-[16px] px-4 py-3 shadow-[var(--arvo-shadow)]">
                                    <div className="w-10 h-10 rounded-[12px] bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center font-semibold text-sm num">
                                        {globalProgressPct}%
                                    </div>
                                    <div>
                                        <div className="text-xs font-semibold text-[var(--arvo-muted)] uppercase tracking-[0.06em]">
                                            Progresso da rota
                                        </div>
                                        <div className="text-sm font-semibold text-[var(--arvo-ink)] num">
                                            {completedStepsCount} de {PLAN_DATA.length} marcos
                                        </div>
                                    </div>
                                </div>
                            </div>
                        }
                    />
                </div>

                {/* ─── NAVEGAÇÃO DOS 6 MARCOS: CIRCULAR WHEEL + PILL TABS + EXECUTIVE CARD ─── */}
                <section aria-label="Navegação dos 6 Marcos">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        {/* Circular Donut Wheel (Left, lg:col-span-5) */}
                        <div className="lg:col-span-5 flex flex-col items-center justify-center p-2 sm:p-4">
                            <div className="relative w-[300px] h-[300px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
                                <svg
                                    viewBox="0 0 320 320"
                                    className="w-full h-full drop-shadow-sm select-none"
                                    role="group"
                                    aria-label="Os 6 pilares do planejamento financeiro ARVO"
                                >
                                    {PLAN_DATA.map((item, idx) => {
                                        const isSelected = !isSuitabilityOpen && idx === current
                                        const color = MARCO_THEME_COLORS[idx]

                                        // 6-sector geometry: delta = Math.PI / 3 = 60 degrees
                                        const N = 6
                                        const delta = (2 * Math.PI) / N
                                        const gap = 0.024
                                        const startAngle = -Math.PI / 2 + idx * delta + gap
                                        const endAngle = -Math.PI / 2 + (idx + 1) * delta - gap

                                        // Fixed radii for all 6 sectors (smooth, symmetrical donut)
                                        const R = 148
                                        const r = 76

                                        const x1 = 160 + R * Math.cos(startAngle)
                                        const y1 = 160 + R * Math.sin(startAngle)
                                        const x2 = 160 + R * Math.cos(endAngle)
                                        const y2 = 160 + R * Math.sin(endAngle)
                                        const x3 = 160 + r * Math.cos(endAngle)
                                        const y3 = 160 + r * Math.sin(endAngle)
                                        const x4 = 160 + r * Math.cos(startAngle)
                                        const y4 = 160 + r * Math.sin(startAngle)

                                        const pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${r} ${r} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`

                                        const rMid = (R + r) / 2
                                        const midAngle = (startAngle + endAngle) / 2
                                        const tx = 160 + rMid * Math.cos(midAngle)
                                        const ty = 160 + rMid * Math.sin(midAngle) + 7

                                        return (
                                            <g
                                                key={idx}
                                                onClick={() => {
                                                    setIsSuitabilityOpen(false)
                                                    handleStepJump(idx)
                                                }}
                                                className="cursor-pointer group focus:outline-none"
                                                tabIndex={0}
                                                role="button"
                                                aria-label={`Marco ${idx + 1}: ${item.title}`}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter" || e.key === " ") {
                                                        e.preventDefault()
                                                        setIsSuitabilityOpen(false)
                                                        handleStepJump(idx)
                                                    }
                                                }}
                                            >
                                                <path
                                                    d={pathD}
                                                    fill={color}
                                                    stroke="#ffffff"
                                                    strokeWidth={isSelected ? 3.5 : 1.5}
                                                    opacity={isSelected ? 1 : 0.85}
                                                    className="transition-all duration-200 group-hover:opacity-100"
                                                    style={{
                                                        filter: isSelected ? "drop-shadow(0 4px 10px rgba(18, 48, 68, 0.28))" : undefined
                                                    }}
                                                />
                                                <text
                                                    x={tx.toFixed(2)}
                                                    y={ty.toFixed(2)}
                                                    textAnchor="middle"
                                                    fill="#ffffff"
                                                    pointerEvents="none"
                                                    style={{ textShadow: "0 1px 2px rgba(18, 48, 68, 0.45)" }}
                                                    className="font-semibold select-none text-[22px] font-display num"
                                                >
                                                    {idx + 1}
                                                </text>
                                            </g>
                                        )
                                    })}

                                    {/* Donut center */}
                                    <circle cx="160" cy="160" r="72" fill="#ffffff" stroke="#DDE1E3" strokeWidth={1} />
                                    <text
                                        x="160"
                                        y="146"
                                        textAnchor="middle"
                                        className="text-[13px] font-medium fill-[#5B6B75] select-none"
                                    >
                                        seu
                                    </text>
                                    <text
                                        x="160"
                                        y="170"
                                        textAnchor="middle"
                                        className="text-[21px] font-display font-semibold fill-[#123044] select-none tracking-tight"
                                    >
                                        plano
                                    </text>
                                    <text
                                        x="160"
                                        y="190"
                                        textAnchor="middle"
                                        className="text-[12px] font-semibold fill-[#2B6E76] select-none num"
                                    >
                                        {completedStepsCount} de 6 concluídos
                                    </text>
                                </svg>
                            </div>
                            <div className="text-xs text-[var(--arvo-muted)] mt-2 text-center">
                                Clique em qualquer marco do círculo para navegar
                            </div>
                        </div>

                        {/* Right Column: Pill Tabs + Executive Card (lg:col-span-7) */}
                        <div className="lg:col-span-7 flex flex-col justify-between">
                            {/* Pill Tabs directly above the Executive Card */}
                            <div className="flex flex-wrap items-center gap-2 mb-3" role="tablist" aria-label="Marcos da Jornada">
                                {PLAN_DATA.map((item, idx) => {
                                    const isCurrent = !isSuitabilityOpen && idx === current
                                    const status = stepStatuses[idx]
                                    const isCompleted = status === "completed"
                                    const color = MARCO_THEME_COLORS[idx]

                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            role="tab"
                                            aria-selected={isCurrent}
                                            onClick={() => {
                                                setIsSuitabilityOpen(false)
                                                handleStepJump(idx)
                                            }}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all cursor-pointer border ${
                                                isCurrent
                                                    ? "bg-[#123044] text-white border-[#123044] shadow-sm font-bold"
                                                    : "bg-white hover:bg-[#F5F6F4] text-[#123044] border-[#DDE1E3] font-medium"
                                            }`}
                                        >
                                            <span
                                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                                style={{ backgroundColor: isCurrent ? "#ffffff" : color }}
                                            />
                                            <span>{idx + 1}. {item.title.split("&")[0].trim()}</span>
                                            {isCompleted && !isCurrent && (
                                                <Check size={11} className="text-[#2B6E76]" strokeWidth={3} />
                                            )}
                                        </button>
                                    )
                                })}

                                {/* Dedicated Suitability Pill */}
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={isSuitabilityOpen}
                                    onClick={() => {
                                        setIsSuitabilityOpen(true)
                                        document.getElementById("form-section")?.scrollIntoView({ behavior: "smooth" })
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all cursor-pointer border ${
                                        isSuitabilityOpen
                                            ? "bg-[#2B6E76] text-white border-[#2B6E76] shadow-sm font-bold"
                                            : isSuitabilityCompleted
                                                ? "bg-[#E3EEEF] text-[#2B6E76] border-[#a3beae] font-semibold"
                                                : "bg-[#F5F6F4] text-[#2B6E76] border-[#cfd9d5] hover:bg-[#EEF0F1] font-semibold"
                                    }`}
                                >
                                    <Compass size={12} className={isSuitabilityOpen ? "text-white" : "text-[#2B6E76]"} />
                                    <span>Suitability</span>
                                    {isSuitabilityCompleted && (
                                        <span className="text-xs font-bold px-1.5 py-0.2 bg-white/70 rounded-md">
                                            {suitabilityDiagnostic.label}
                                        </span>
                                    )}
                                </button>
                            </div>

                            {/* Executive Summary Card (Presentation Slide Style) */}
                            <div className="bg-white border border-[#DDE1E3] rounded-[16px] p-6 sm:p-8 shadow-xs flex flex-col justify-between min-h-[380px]">
                                {isSuitabilityOpen ? (
                                    <div>
                                        {/* Header with pill tag */}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#EEF0F1]">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2.5 h-2.5 rounded-full bg-[#2B6E76]" />
                                                <span className="text-xs font-bold uppercase tracking-wider text-[#2B6E76]">
                                                    Diagnóstico Complementar · Perfil de Investidor CVM
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {isSuitabilityCompleted ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        <Check size={12} strokeWidth={3} /> {suitabilityDiagnostic.label}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F5F6F4] text-[#5B6B75] border border-[#DDE1E3]">
                                                        Opcional
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Title & Key Question */}
                                        <h2 className="text-2xl sm:text-3xl font-display text-[#123044] tracking-tight mb-2">
                                            Suitability & Tolerância ao Risco
                                        </h2>
                                        <p className="text-sm italic text-[#2B6E76] font-display mb-6 leading-relaxed">
                                            "{SUITABILITY_INFO.question}"
                                        </p>

                                        {/* Two Columns: O QUE OLHAMOS vs COMO A ARVO FAZ */}
                                        <div className="grid sm:grid-cols-2 gap-6 pt-1">
                                            <div>
                                                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#123044] mb-3">
                                                    O que olhamos
                                                </h4>
                                                <ul className="space-y-2">
                                                    {SUITABILITY_INFO.analysis.map((item, idx) => (
                                                        <li key={idx} className="flex items-start gap-2 text-xs text-[#4A5568] leading-relaxed">
                                                            <span className="text-[#123044] font-bold mt-0.5">•</span>
                                                            <span>{item}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>

                                            <div>
                                                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#2B6E76] mb-3">
                                                    Como a ARVO faz & entregáveis
                                                </h4>
                                                <ul className="space-y-2">
                                                    {SUITABILITY_INFO.howArvoDoes.map((item, idx) => (
                                                        <li key={idx} className="flex items-start gap-2 text-xs text-[#4A5568] leading-relaxed">
                                                            <span className="text-[#2B6E76] font-bold mt-0.5">•</span>
                                                            <span>{item}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        {/* Header with pill tag */}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#EEF0F1]">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className="w-2.5 h-2.5 rounded-full"
                                                    style={{ backgroundColor: MARCO_THEME_COLORS[current] }}
                                                />
                                                <span
                                                    className="text-xs font-bold uppercase tracking-wider"
                                                    style={{ color: MARCO_THEME_COLORS[current] }}
                                                >
                                                    Marco {current + 1} de 6 · {currentStepData.title.split("&")[0].trim()}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {stepStatuses[current] === "completed" ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        <Check size={12} strokeWidth={3} /> Preenchido
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F5F6F4] text-[#5B6B75] border border-[#DDE1E3]">
                                                        Pendente
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Title & Key Question */}
                                        <h2 className="text-2xl sm:text-3xl font-display text-[#123044] tracking-tight mb-2">
                                            {currentStepData.title}
                                        </h2>
                                        <p className="text-sm italic text-[#2B6E76] font-display mb-6 leading-relaxed">
                                            "{MARCO_QUESTIONS[current]}"
                                        </p>

                                        {/* Two Columns: O QUE OLHAMOS vs COMO A ARVO FAZ */}
                                        <div className="grid sm:grid-cols-2 gap-6 pt-1">
                                            <div>
                                                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#123044] mb-3">
                                                    O que olhamos
                                                </h4>
                                                <ul className="space-y-2">
                                                    {currentStepData.analysis.map((item, idx) => (
                                                        <li key={idx} className="flex items-start gap-2 text-xs text-[#4A5568] leading-relaxed">
                                                            <span className="text-[#123044] font-bold mt-0.5">•</span>
                                                            <span>{item}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>

                                            <div>
                                                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#2B6E76] mb-3">
                                                    Como a ARVO faz & entregáveis
                                                </h4>
                                                <ul className="space-y-2">
                                                    {MARCO_HOW_ARVO_DOES[current].map((item, idx) => (
                                                        <li key={idx} className="flex items-start gap-2 text-xs text-[#4A5568] leading-relaxed">
                                                            <span className="text-[#2B6E76] font-bold mt-0.5">•</span>
                                                            <span>{item}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Action Bar */}
                                <div className="mt-8 pt-5 border-t border-[#EEF0F1] flex flex-col sm:flex-row items-center justify-between gap-3">
                                    {isSuitabilityOpen ? (
                                        <>
                                            <a
                                                href="#form-section"
                                                onClick={(e) => {
                                                    e.preventDefault()
                                                    document.getElementById("form-section")?.scrollIntoView({ behavior: "smooth" })
                                                }}
                                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2B6E76] hover:bg-[#245E65] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
                                            >
                                                <span>Responder Perguntas de Suitability</span>
                                                <ArrowRight size={14} />
                                            </a>

                                            <button
                                                type="button"
                                                onClick={() => setIsSuitabilityOpen(false)}
                                                className="px-3 py-2 text-xs font-semibold text-[#5B6B75] hover:text-[#123044] transition-colors cursor-pointer"
                                            >
                                                ← Voltar para Marco {current + 1}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <a
                                                href="#form-section"
                                                onClick={(e) => {
                                                    e.preventDefault()
                                                    document.getElementById("form-section")?.scrollIntoView({ behavior: "smooth" })
                                                }}
                                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2B6E76] hover:bg-[#245E65] text-white text-sm font-medium rounded-full transition-colors cursor-pointer"
                                            >
                                                <span>Preencher dados deste Marco</span>
                                                <ArrowRight size={14} />
                                            </a>

                                            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                                                {current > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStepJump(current - 1)}
                                                        className="px-3 py-2 text-xs font-semibold text-[#5B6B75] hover:text-[#123044] transition-colors cursor-pointer"
                                                    >
                                                        ← Anterior
                                                    </button>
                                                )}
                                                {current < 5 ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleStepJump(current + 1)}
                                                        className="px-3 py-2 text-xs font-semibold text-[#2B6E76] hover:text-[#123044] transition-colors cursor-pointer"
                                                    >
                                                        Próximo Marco →
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            await saveJornadaProgress(formData, true)
                                                            router.push("/dashboard/plano")
                                                        }}
                                                        className="px-3 py-2 text-xs font-bold text-[#2B6E76] hover:text-[#123044] transition-colors cursor-pointer"
                                                    >
                                                        Ver Meu Plano ARVO →
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ─── MAIN PANEL CONTENT (DIAGNÓSTICO E FORMULÁRIO) ────────────────── */}
                <div id="form-section" className="scroll-mt-6">
                <main className="bg-white border border-[#DDE1E3] rounded-[16px] p-5 sm:p-8 md:p-10 shadow-sm flex flex-col w-full min-h-[520px]">
                    <AnimatePresence mode="wait">
                        <motion.div 
                            key={current}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.25 }}
                            className="flex-1 flex flex-col"
                        >
                            {/* Step Header */}
                            {isSuitabilityOpen ? (
                                <div className="pb-5 border-b border-[#DDE1E3] mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <div className="text-xs font-bold text-[#2B6E76] uppercase tracking-wider mb-1 flex items-center gap-2">
                                            <Compass size={18} className="text-[#2B6E76]" />
                                            <span>Diagnóstico Complementar · Perfil de Investidor CVM</span>
                                        </div>
                                        <h2 className="text-2xl sm:text-3xl font-normal tracking-tight text-[#123044]">
                                            Suitability & Tolerância ao Risco
                                        </h2>
                                        <p className="text-sm text-[#5B6B75] mt-1.5 max-w-2xl leading-relaxed">
                                            Avaliação técnica das 4 dimensões de suitability da CVM e ANBIMA para calibrar sua tolerância a risco e definir sua carteira ideal na Bússola ARVO.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsSuitabilityOpen(false)}
                                        className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#123044] bg-[#EEF0F1] hover:bg-[#DDE1E3] rounded-xl transition-colors cursor-pointer shrink-0"
                                    >
                                        <ArrowLeft size={14} /> Voltar para os 6 Passos
                                    </button>
                                </div>
                            ) : (
                                <div className="pb-5 border-b border-[#DDE1E3] mb-6">
                                    <div className="text-xs font-bold text-[#2B6E76] uppercase tracking-wider mb-1 flex items-center gap-2">
                                        {currentStepData.icon}
                                        <span>{currentStepData.status}</span>
                                    </div>
                                    <h2 className="text-2xl sm:text-3xl font-normal tracking-tight text-[#123044]">
                                        {currentStepData.title}
                                    </h2>
                                    <p className="text-sm text-[#5B6B75] mt-1.5 max-w-2xl leading-relaxed">
                                        {currentStepData.desc}
                                    </p>
                                </div>
                            )}

                            {/* Global Step Validation Banner (if attempted with errors) */}
                            {Object.keys(fieldErrors).length > 0 && !isSuitabilityOpen && (
                                <div className="mb-6 p-4 rounded-[16px] bg-red-50 border border-red-200 text-red-900 flex items-start gap-3">
                                    <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
                                    <div className="text-xs leading-relaxed">
                                        <strong className="font-bold block mb-0.5">Campos obrigatórios pendentes:</strong>
                                        Por favor, preencha os campos destacados em vermelho abaixo para avançar com precisão no seu plano.
                                    </div>
                                </div>
                            )}

                            {/* ─── AVALIAÇÃO DE SUITABILITY (QUANDO ATIVADO) OU MARCOS DA ROTA ─── */}
                            {isSuitabilityOpen ? (
                                <div className="my-2 flex-1 flex flex-col">
                                    {!showQuizResult ? (
                                        <div className="bg-[#F5F6F4] border border-[#DDE1E3] rounded-[16px] p-5 sm:p-7 flex-1 flex flex-col justify-between">
                                            <div>
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#DDE1E3]">
                                                    <div>
                                                        <span className="text-xs font-bold text-[#2B6E76] uppercase tracking-wider block">
                                                            Avaliação de Suitability & Tolerância ao Risco
                                                        </span>
                                                        <span className="text-xs text-[#5B6B75]">
                                                            Pergunta {quizQuestionIndex + 1} de {SUITABILITY_QUESTIONS.length}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-3">
                                                        {SUITABILITY_QUESTIONS.every(q => Boolean(formData[q.name]?.trim())) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowQuizResult(true)}
                                                                className="text-xs font-semibold text-[#2B6E76] hover:text-[#123044] bg-[#E3EEEF] hover:bg-[#d6e5de] px-2.5 py-1 rounded-lg border border-[#2B6E76]/20 transition-colors cursor-pointer"
                                                            >
                                                                Ver Diagnóstico ({suitabilityDiagnostic.label}) →
                                                            </button>
                                                        )}

                                                        {/* Dots de Navegação Rápida entre Perguntas */}
                                                        <div className="flex items-center gap-1.5" role="tablist" aria-label="Perguntas de suitability">
                                                            {SUITABILITY_QUESTIONS.map((q, qIdx) => {
                                                                const isQCurrent = qIdx === quizQuestionIndex
                                                                const isQAnswered = Boolean(formData[q.name])
                                                                return (
                                                                    <button
                                                                        key={qIdx}
                                                                        type="button"
                                                                        onClick={() => setQuizQuestionIndex(qIdx)}
                                                                        aria-label={`Ir para pergunta ${qIdx + 1}`}
                                                                        className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                                                                            isQCurrent 
                                                                                ? "w-8 bg-[#475569]" 
                                                                                : isQAnswered 
                                                                                    ? "w-2.5 bg-[#2B6E76]" 
                                                                                    : "w-2.5 bg-[#DDE1E3]"
                                                                        }`}
                                                                    />
                                                                )
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="my-6">
                                                    <h3 className="text-lg sm:text-xl font-bold text-[#123044] leading-snug">
                                                        {currentQuizQ.title}
                                                    </h3>
                                                    <p className="text-xs text-[#5B6B75] mt-1">
                                                        {currentQuizQ.subtitle}
                                                    </p>
                                                </div>

                                                <div className="grid gap-2.5 my-4">
                                                    {currentQuizQ.options.map((opt) => {
                                                        const isSelected = formData[currentQuizQ.name] === opt.text
                                                        return (
                                                            <button
                                                                key={opt.letter}
                                                                type="button"
                                                                onClick={() => handleSelectQuizOption(currentQuizQ.name, opt.text)}
                                                                className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3.5 transition-all duration-150 cursor-pointer ${
                                                                    isSelected
                                                                        ? "bg-[#e8e4da] text-[#123044] border-2 border-[#475569] shadow-sm"
                                                                        : "bg-white hover:bg-[#F5F6F4] text-[#123044] border-[#DDE1E3] hover:border-[#b8b2a5]"
                                                                }`}
                                                            >
                                                                <div className="flex items-center gap-3">
                                                                    <span 
                                                                        className={`w-7 h-7 rounded-lg text-xs flex items-center justify-center shrink-0 font-semibold ${
                                                                            isSelected 
                                                                                ? "bg-[#475569] text-white shadow-xs" 
                                                                                : "bg-[#EEF0F1] text-[#5B6B75]"
                                                                        }`}
                                                                    >
                                                                        {opt.letter}
                                                                    </span>
                                                                    <span 
                                                                        className={`text-sm leading-relaxed text-[#123044] ${
                                                                            isSelected ? "font-bold" : "font-medium"
                                                                        }`}
                                                                    >
                                                                        {opt.text}
                                                                    </span>
                                                                </div>
                                                                {isSelected && (
                                                                    <span className="w-6 h-6 rounded-full bg-[#475569] text-white flex items-center justify-center shrink-0 shadow-xs">
                                                                        <Check size={14} className="text-white" strokeWidth={3} />
                                                                    </span>
                                                                )}
                                                            </button>
                                                        )
                                                    })}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between pt-4 border-t border-[#DDE1E3] mt-4">
                                                <button
                                                    type="button"
                                                    onClick={() => setQuizQuestionIndex(prev => Math.max(0, prev - 1))}
                                                    disabled={quizQuestionIndex === 0}
                                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#5B6B75] hover:text-[#123044] disabled:opacity-20 disabled:pointer-events-none transition-colors cursor-pointer"
                                                >
                                                    <ArrowLeft size={14} /> Pergunta Anterior
                                                </button>

                                                {quizQuestionIndex < SUITABILITY_QUESTIONS.length - 1 ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => setQuizQuestionIndex(prev => prev + 1)}
                                                        disabled={!formData[currentQuizQ.name]}
                                                        className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#2B6E76] hover:bg-[#18533f] disabled:opacity-30 disabled:pointer-events-none text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer"
                                                    >
                                                        Próxima Pergunta <ArrowRight size={14} />
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowQuizResult(true)}
                                                        disabled={!formData[currentQuizQ.name]}
                                                        className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-[#123044] hover:bg-[#1e4866] disabled:opacity-30 disabled:pointer-events-none text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer"
                                                    >
                                                        Ver Diagnóstico do Perfil <ArrowRight size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="bg-[#F5F6F4] border border-[#DDE1E3] rounded-[16px] p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                                            <div>
                                                <div className="flex justify-between items-center bg-white border border-[#DDE1E3] rounded-xl px-4 py-2.5 mb-6">
                                                    <div className="flex items-center gap-2 text-xs font-bold text-[#2B6E76]">
                                                        <CheckCircle2 size={16} />
                                                        Perfil Diagnosticado com Sucesso
                                                    </div>
                                                    <button 
                                                        type="button" 
                                                        onClick={() => { setShowQuizResult(false); setQuizQuestionIndex(0); }}
                                                        className="text-xs font-bold text-[#123044] hover:text-[#2B6E76] flex items-center gap-1 px-3 py-1 rounded-lg border border-[#DDE1E3] hover:bg-[#F5F6F4] transition-colors cursor-pointer"
                                                    >
                                                        <RotateCcw size={12} /> Refazer Perguntas
                                                    </button>
                                                </div>

                                                <div className="text-center max-w-xl mx-auto mb-8">
                                                    <span className="text-xs font-bold text-[#2B6E76] uppercase tracking-wider block mb-1">
                                                        Resultado Oficial de Suitability
                                                    </span>
                                                    <h3 className="text-3xl sm:text-4xl font-semibold text-[#123044]">
                                                        {suitabilityDiagnostic.label}
                                                    </h3>
                                                    <p className="text-sm text-[#5B6B75] mt-2 leading-relaxed">
                                                        {suitabilityDiagnostic.description}
                                                    </p>
                                                </div>

                                                {/* Dimensões Avaliadas */}
                                                <div className="grid sm:grid-cols-2 gap-3 mb-6">
                                                    {Object.values(suitabilityDiagnostic.dimensions).map((dim, i) => (
                                                        <div key={i} className="p-4 bg-white rounded-xl border border-[#DDE1E3] space-y-1.5">
                                                            <div className="flex justify-between items-center text-xs">
                                                                <span className="font-bold text-[#123044]">{dim.name}</span>
                                                                <span className="font-semibold text-[#2B6E76]">{dim.score}%</span>
                                                            </div>
                                                            <div className="h-1.5 bg-[#DDE1E3] rounded-full overflow-hidden">
                                                                <div className="h-full bg-[#2B6E76] rounded-full" style={{ width: `${dim.score}%` }} />
                                                            </div>
                                                            <p className="text-xs text-[#5B6B75] leading-tight pt-1">
                                                                {dim.description}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Resumo das 6 Respostas */}
                                                <div className="bg-white border border-[#DDE1E3] rounded-xl p-4">
                                                    <span className="text-xs font-bold text-[#123044] block mb-2">
                                                        Suas Respostas Registradas:
                                                    </span>
                                                    <div className="grid sm:grid-cols-2 gap-2 text-xs">
                                                        {SUITABILITY_QUESTIONS.map((q, idx) => (
                                                            <div key={q.id} className="p-2 bg-[#F5F6F4] rounded-lg border border-[#DDE1E3]/70 truncate">
                                                                <span className="text-xs font-bold text-[#5B6B75] block truncate">{idx + 1}. {q.title}</span>
                                                                <span className="font-semibold text-[#123044] truncate block mt-0.5">{formData[q.name] || "Não respondido"}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="pt-6 border-t border-[#DDE1E3] flex flex-col sm:flex-row items-center justify-between gap-4">
                                                <button
                                                    type="button"
                                                    onClick={() => { setShowQuizResult(false); setQuizQuestionIndex(0); }}
                                                    className="px-4 py-2 text-xs font-bold text-[#5B6B75] hover:text-[#123044] transition-colors flex items-center gap-1.5 cursor-pointer"
                                                >
                                                    <RotateCcw size={13} /> Revisar Perguntas
                                                </button>

                                                <div className="flex flex-col sm:flex-row items-center gap-2.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsSuitabilityOpen(false)}
                                                        className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-[#123044] bg-[#EEF0F1] hover:bg-[#DDE1E3] rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                                    >
                                                        <ArrowLeft size={13} /> Voltar para os 6 Passos
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            await saveJornadaProgress(formData, false)
                                                            router.push("/dashboard/plano")
                                                        }}
                                                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[#123044] hover:bg-[#1e4866] text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer"
                                                    >
                                                        Ver Meu Plano ARVO
                                                        <ArrowRightCircle size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : current === 0 ? (
                                /* ─── MARCO 1: RAIO-X FINANCEIRO & FLUXO DE CAIXA COMPLETO ─── */
                                <div className="space-y-6 my-2">
                                    <RaioXFluxoCaixa
                                        formData={formData}
                                        onChange={handleInputChange}
                                        onBulkChange={handleBulkChange}
                                    />

                                    {/* ─── DELIVERABLES LIST DO MARCO 1 ─── */}
                                    <div className="mt-8 pt-6 border-t border-[#DDE1E3]">
                                        <span className="text-xs font-bold text-[#5B6B75] uppercase tracking-wider block mb-3">
                                            Entregáveis do Marco 1
                                        </span>
                                        <div className="grid sm:grid-cols-2 gap-2.5">
                                            {currentStepData.analysis.map((an, i) => (
                                                <div key={i} className="flex items-center gap-2 text-xs font-medium text-[#123044] bg-[#F5F6F4]/80 p-2.5 rounded-xl border border-[#DDE1E3]/70">
                                                    <Check size={13} className="text-[#2B6E76] shrink-0" />
                                                    <span>{an}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                /* ─── ETAPAS 2 A 6: FORMULÁRIO DE MARCOS ────────────────────────── */
                                <>
                                    <div className="grid md:grid-cols-2 gap-5 sm:gap-6 my-4">
                                        {currentStepData.fields.map((field) => {
                                            if (field.conditional && !field.conditional(formData)) {
                                                return null
                                            }

                                            const val = formData[field.name] || ""
                                            const hasFieldError = Boolean(fieldErrors[field.name])
                                            const fieldId = `field-${field.name}`
                                            const fieldLabel = getFieldLabel(field, formData)
                                            const fieldHelpText = getFieldHelpText(field, formData)
                                            const fieldPlaceholder = getFieldPlaceholder(field, formData)

                                            return (
                                                <Fragment key={field.name}>
                                                    <div 
                                                        className={`space-y-1.5 ${field.type === "radio" ? "md:col-span-2" : ""}`}
                                                    >
                                                        <div className="flex justify-between items-baseline">
                                                            <label 
                                                                htmlFor={fieldId} 
                                                                className="text-sm font-semibold text-[#123044] flex items-center gap-1"
                                                            >
                                                                {fieldLabel}
                                                                {field.required && <span className="text-red-500 font-bold" title="Campo obrigatório">*</span>}
                                                                {!field.required && <span className="text-[#5B6B75] font-normal text-xs">(Opcional)</span>}
                                                            </label>
                                                        </div>

                                                        {/* CURRENCY INPUT */}
                                                        {field.type === "currency" && (
                                                            <div className="relative">
                                                                <input 
                                                                    id={fieldId}
                                                                    name={field.name}
                                                                    type="text" 
                                                                    inputMode="numeric"
                                                                    placeholder={fieldPlaceholder || "R$ 0,00"}
                                                                    value={val}
                                                                    aria-required={field.required}
                                                                    aria-invalid={hasFieldError}
                                                                    aria-describedby={hasFieldError ? `err-${field.name}` : undefined}
                                                                    onChange={(e) => handleInputChange(field.name, formatCurrencyInput(e.target.value))}
                                                                    className={`w-full bg-white rounded-[12px] px-4 py-3 text-base text-[#123044] font-medium placeholder:text-[#5B6B75]/70 focus:outline-none transition-all border ${
                                                                        hasFieldError 
                                                                            ? "border-red-400 focus:border-red-600 focus:ring-1 focus:ring-red-600 bg-red-50/20" 
                                                                            : "border-[#DDE1E3] focus:border-[#2B6E76] focus:ring-1 focus:ring-[#2B6E76]"
                                                                        }`}
                                                                />
                                                            </div>
                                                        )}

                                                        {/* NUMBER INPUT */}
                                                        {field.type === "number" && (
                                                            <input 
                                                                id={fieldId}
                                                                name={field.name}
                                                                type="number" 
                                                                inputMode="numeric"
                                                                placeholder={fieldPlaceholder}
                                                                value={val}
                                                                min={field.min}
                                                                max={field.max}
                                                                aria-required={field.required}
                                                                aria-invalid={hasFieldError}
                                                                aria-describedby={hasFieldError ? `err-${field.name}` : undefined}
                                                                onChange={(e) => handleInputChange(field.name, e.target.value)}
                                                                className={`w-full bg-white rounded-[12px] px-4 py-3 text-base text-[#123044] font-medium placeholder:text-[#5B6B75]/70 focus:outline-none transition-all border ${
                                                                    hasFieldError 
                                                                        ? "border-red-400 focus:border-red-600 focus:ring-1 focus:ring-red-600 bg-red-50/20" 
                                                                        : "border-[#DDE1E3] focus:border-[#2B6E76] focus:ring-1 focus:ring-[#2B6E76]"
                                                                    }`}
                                                            />
                                                        )}

                                                        {/* TEXT INPUT */}
                                                        {field.type === "text" && (
                                                            <input 
                                                                id={fieldId}
                                                                name={field.name}
                                                                type="text" 
                                                                placeholder={fieldPlaceholder}
                                                                value={val}
                                                                aria-required={field.required}
                                                                aria-invalid={hasFieldError}
                                                                aria-describedby={hasFieldError ? `err-${field.name}` : undefined}
                                                                onChange={(e) => handleInputChange(field.name, e.target.value)}
                                                                className={`w-full bg-white rounded-[12px] px-4 py-3 text-base text-[#123044] font-medium placeholder:text-[#5B6B75]/70 focus:outline-none transition-all border ${
                                                                    hasFieldError 
                                                                        ? "border-red-400 focus:border-red-600 focus:ring-1 focus:ring-red-600 bg-red-50/20" 
                                                                        : "border-[#DDE1E3] focus:border-[#2B6E76] focus:ring-1 focus:ring-[#2B6E76]"
                                                                    }`}
                                                            />
                                                        )}

                                                        {/* SELECT INPUT */}
                                                        {field.type === "select" && (
                                                            <select 
                                                                id={fieldId}
                                                                name={field.name}
                                                                value={val}
                                                                aria-required={field.required}
                                                                aria-invalid={hasFieldError}
                                                                aria-describedby={hasFieldError ? `err-${field.name}` : undefined}
                                                                onChange={(e) => handleInputChange(field.name, e.target.value)}
                                                                className={`w-full bg-white rounded-[12px] px-4 py-3 text-base text-[#123044] font-medium focus:outline-none transition-all border cursor-pointer ${
                                                                    hasFieldError 
                                                                        ? "border-red-400 focus:border-red-600 focus:ring-1 focus:ring-red-600 bg-red-50/20" 
                                                                        : "border-[#DDE1E3] focus:border-[#2B6E76] focus:ring-1 focus:ring-[#2B6E76]"
                                                                    }`}
                                                            >
                                                                <option value="">Selecione uma opção...</option>
                                                                {field.options?.map(opt => (
                                                                    <option key={opt} value={opt}>{opt}</option>
                                                                ))}
                                                            </select>
                                                        )}

                                                        {/* RADIO BUTTON GROUP */}
                                                        {field.type === "radio" && (
                                                            <div 
                                                                id={fieldId} 
                                                                role="radiogroup" 
                                                                aria-label={fieldLabel}
                                                                className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1"
                                                            >
                                                                {field.options?.map(opt => (
                                                                    <button
                                                                        type="button"
                                                                        key={opt}
                                                                        role="radio"
                                                                        aria-checked={val === opt}
                                                                        onClick={() => handleInputChange(field.name, opt)}
                                                                        className={`px-4 py-3 text-xs font-semibold rounded-xl border text-left transition-all cursor-pointer ${
                                                                            val === opt 
                                                                                ? "bg-[#123044] text-white !text-white border-[#123044] shadow-sm" 
                                                                                : hasFieldError
                                                                                    ? "bg-red-50/40 text-[#123044] border-red-200 hover:bg-[#DDE1E3]/60"
                                                                                    : "bg-[#F5F6F4] text-[#123044] border-[#DDE1E3] hover:bg-[#DDE1E3]/60"
                                                                        }`}
                                                                        style={val === opt ? { color: "#ffffff" } : undefined}
                                                                    >
                                                                        {opt}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {/* Help text or Inline Error */}
                                                        {hasFieldError ? (
                                                            <p id={`err-${field.name}`} className="text-xs text-red-600 font-semibold flex items-center gap-1 mt-1">
                                                                <AlertCircle size={12} /> {fieldErrors[field.name]}
                                                            </p>
                                                        ) : fieldHelpText ? (
                                                            <p className="text-xs text-[#5B6B75] leading-normal">
                                                                {fieldHelpText}
                                                            </p>
                                                        ) : null}
                                                    </div>
                                                </Fragment>
                                            )
                                        })}
                                    </div>

                                    {/* ─── DELIVERABLES LIST ────────────────────────────────────── */}
                                    <div className="mt-8 pt-6 border-t border-[#DDE1E3]">
                                        <span className="text-xs font-bold text-[#5B6B75] uppercase tracking-wider block mb-3">
                                            Entregáveis do Marco {current + 1}
                                        </span>
                                        <div className="grid sm:grid-cols-2 gap-2.5">
                                            {currentStepData.analysis.map((an, i) => (
                                                <div key={i} className="flex items-center gap-2 text-xs font-medium text-[#123044] bg-[#F5F6F4]/80 p-2.5 rounded-xl border border-[#DDE1E3]/70">
                                                    <Check size={13} className="text-[#2B6E76] shrink-0" />
                                                    <span>{an}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}
                        </motion.div>
                    </AnimatePresence>

                    {/* ─── BOTTOM NAVIGATION BUTTONS ────────────────────────────────── */}
                    {isSuitabilityOpen ? (
                        <div className="flex items-center justify-between mt-auto pt-8 border-t border-[#DDE1E3]">
                            <button
                                type="button"
                                onClick={() => setIsSuitabilityOpen(false)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-[#5B6B75] hover:text-[#123044] transition-colors cursor-pointer"
                            >
                                <ArrowLeft size={14} /> Voltar para Marco {current + 1}
                            </button>

                            <button
                                type="button"
                                onClick={async () => {
                                    await saveJornadaProgress(formData, false)
                                    router.push("/dashboard/plano")
                                }}
                                className="inline-flex items-center gap-2 px-7 py-3 bg-[#123044] hover:bg-[#1e4866] text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer"
                            >
                                Ver Meu Plano ARVO
                                <ArrowRight size={16} />
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-auto pt-8 border-t border-[#DDE1E3]">
                            <button
                                type="button"
                                onClick={() => handleStepJump(Math.max(0, current - 1))}
                                disabled={current === 0}
                                className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-[#5B6B75] hover:text-[#123044] disabled:opacity-20 disabled:pointer-events-none transition-colors cursor-pointer"
                            >
                                Voltar para Marco {current}
                            </button>

                            <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto justify-end">
                                {current === 5 ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsSuitabilityOpen(true)
                                                window.scrollTo({ top: 0, behavior: "smooth" })
                                            }}
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#E3EEEF] hover:bg-[#D3E4E6] text-[#2B6E76] text-xs font-bold rounded-xl transition-all cursor-pointer border border-[#2B6E76]/20"
                                        >
                                            <Compass size={15} />
                                            Preencher Suitability (Opcional)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={goNext}
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#123044] hover:bg-[#1e4866] text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer"
                                        >
                                            Concluir Rota & Ver Plano ARVO
                                            <ArrowRight size={16} />
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={goNext}
                                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#2B6E76] hover:bg-[#245E65] text-white text-sm font-medium rounded-full transition-colors cursor-pointer"
                                    >
                                        Avançar para Marco {current + 2}
                                        <ArrowRight size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </main>
                </div>
            </div>
        </div>
    )
}

