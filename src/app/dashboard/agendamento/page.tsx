"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { CalendarDays, Clock, Video, Mail, ExternalLink, ShieldCheck, CheckCircle2, Settings, Link as LinkIcon, Send } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/arvo-primitives"

export default function DashboardAgendamentoPage() {
    const { data: session } = useSession()
    const isAdmin = Boolean(session?.user?.email?.toLowerCase().includes("lucas"))
    const [bookingUrl, setBookingUrl] = useState<string>("")
    const [inputUrl, setInputUrl] = useState<string>("")
    const [showConfig, setShowConfig] = useState<boolean>(false)
    const [requestSent, setRequestSent] = useState<boolean>(false)
    const [formData, setFormData] = useState({
        nome: "",
        email: "",
        data: "",
        turno: "tarde",
        assunto: "Revisão dos 6 Marcos e Diagnóstico Patrimonial",
        mensagem: ""
    })

    useEffect(() => {
        const envUrl = process.env.NEXT_PUBLIC_CALENDAR_BOOKING_URL || ""
        const savedUrl = typeof window !== "undefined" ? localStorage.getItem("arvo_calendar_booking_url") || "" : ""
        const activeUrl = savedUrl || envUrl
        setBookingUrl(activeUrl)
        setInputUrl(activeUrl)
    }, [])

    const handleSaveUrl = (e: React.FormEvent) => {
        e.preventDefault()
        const clean = inputUrl.trim()
        setBookingUrl(clean)
        if (typeof window !== "undefined") {
            if (clean) {
                localStorage.setItem("arvo_calendar_booking_url", clean)
            } else {
                localStorage.removeItem("arvo_calendar_booking_url")
            }
        }
        setShowConfig(false)
    }

    const handleSendRequest = (e: React.FormEvent) => {
        e.preventDefault()
        const subject = encodeURIComponent(`Solicitação de Reunião ARVO - ${formData.nome || "Cliente"}`)
        const body = encodeURIComponent(
            `Olá equipe ARVO,\n\nGostaria de solicitar o agendamento de uma reunião de planejamento financeiro.\n\n` +
            `• Nome: ${formData.nome}\n` +
            `• E-mail: ${formData.email}\n` +
            `• Data sugerida: ${formData.data || "A definir"}\n` +
            `• Turno de preferência: ${formData.turno === "manha" ? "Manhã (09h às 12h)" : "Tarde (14h às 18h)"}\n` +
            `• Pauta: ${formData.assunto}\n` +
            (formData.mensagem ? `• Observações: ${formData.mensagem}\n\n` : "\n") +
            `Aguardo a confirmação do horário disponível na agenda do planejador.\n`
        )
        window.location.href = `mailto:contato@meuarvo.com.br?subject=${subject}&body=${body}`
        setRequestSent(true)
    }

    const mailtoDirect = "mailto:contato@meuarvo.com.br?subject=Agendamento%20de%20Reuni%C3%A3o%20-%20ARVO&body=Ol%C3%A1%20equipe%20ARVO%2C%0A%0AGostaria%20de%20agendar%20uma%20reuni%C3%A3o%20para%20revisar%20meu%20planejamento%20financeiro.%0A%0AMelhores%20dias%20e%20hor%C3%A1rios%20para%20mim%3A%0A-%0A%0AObrigado!"

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow="Atendimento"
                title="Agendamento de reunião"
                description="Marque uma sessão individual com seu planejador CFP® para calibrar sua carteira e os 6 marcos da sua jornada."
                actions={
                    isAdmin ? (
                        <Button
                            type="button"
                            variant="secondary"
                            size="compact"
                            onClick={() => setShowConfig(!showConfig)}
                        >
                            <Settings className="w-4 h-4" />
                            Configurar link da agenda
                        </Button>
                    ) : undefined
                }
            />

            {/* Painel de Configuração (somente administrador) */}
            {isAdmin && showConfig && (
                <Card className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-3">
                        <div>
                            <h2 className="text-sm font-semibold text-[var(--arvo-ink)] flex items-center gap-2">
                                <LinkIcon className="w-4 h-4 text-[var(--arvo-primary)]" />
                                Vincular página de agendamento
                            </h2>
                            <p className="text-sm text-[var(--arvo-muted)] mt-1 leading-relaxed">
                                Cole o link da página de agendamento do Google Agenda ou Calendly para bloquear automaticamente horários já ocupados.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowConfig(false)}
                            className="text-sm font-semibold text-[var(--arvo-muted)] hover:text-[var(--arvo-ink)] cursor-pointer"
                            aria-label="Fechar configuração"
                        >
                            Fechar
                        </button>
                    </div>

                    <form onSubmit={handleSaveUrl} className="flex flex-col sm:flex-row gap-3 mt-4">
                        <input
                            type="url"
                            value={inputUrl}
                            onChange={(e) => setInputUrl(e.target.value)}
                            placeholder="https://calendar.app.google/..."
                            className="flex-1 h-11 bg-[var(--arvo-paper)] rounded-[12px] px-4 text-base text-[var(--arvo-ink)] border border-[var(--arvo-line)] focus:outline-none focus:border-[var(--arvo-primary)]"
                        />
                        <Button type="submit" variant="conclude">
                            Salvar link
                        </Button>
                        {bookingUrl && (
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => {
                                    setInputUrl("")
                                    setBookingUrl("")
                                    if (typeof window !== "undefined") localStorage.removeItem("arvo_calendar_booking_url")
                                    setShowConfig(false)
                                }}
                            >
                                Limpar
                            </Button>
                        )}
                    </form>
                </Card>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Coluna do planejador */}
                <div className="lg:col-span-4 space-y-6">
                    <Card className="p-6 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center gap-3.5 mb-5 pb-5 border-b border-[var(--arvo-line-soft)]">
                                <div className="w-12 h-12 rounded-full bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] flex items-center justify-center font-display font-semibold text-base shrink-0">
                                    LM
                                </div>
                                <div>
                                    <h2 className="text-base font-semibold text-[var(--arvo-ink)]">Lucas Matos, CFP®</h2>
                                    <p className="text-xs text-[var(--arvo-primary)] font-medium">Planejador patrimonial</p>
                                    <div className="flex items-center gap-1.5 mt-1 text-xs text-[var(--arvo-muted)]">
                                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--arvo-positive)]" />
                                        <span>Orientação fee-only independente</span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <Clock className="w-4 h-4 text-[var(--arvo-primary)] mt-0.5 shrink-0" />
                                    <div>
                                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">Duração da sessão</div>
                                        <div className="text-xs text-[var(--arvo-muted)]">45 a 60 minutos</div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <Video className="w-4 h-4 text-[var(--arvo-primary)] mt-0.5 shrink-0" />
                                    <div>
                                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">Formato da reunião</div>
                                        <div className="text-xs text-[var(--arvo-muted)]">Videoconferência via Google Meet</div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <Mail className="w-4 h-4 text-[var(--arvo-primary)] mt-0.5 shrink-0" />
                                    <div>
                                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">Canal institucional</div>
                                        <div className="text-xs text-[var(--arvo-muted)]">contato@meuarvo.com.br</div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <CalendarDays className="w-4 h-4 text-[var(--arvo-primary)] mt-0.5 shrink-0" />
                                    <div>
                                        <div className="text-sm font-semibold text-[var(--arvo-ink)]">Pauta principal</div>
                                        <ul className="text-xs text-[var(--arvo-muted)] space-y-1.5 mt-1.5">
                                            <li className="flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--arvo-primary)] shrink-0" />
                                                <span>Revisão do diagnóstico dos 6 marcos</span>
                                            </li>
                                            <li className="flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--arvo-primary)] shrink-0" />
                                                <span>Ajuste da alocação de ativos e Bússola</span>
                                            </li>
                                            <li className="flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--arvo-primary)] shrink-0" />
                                                <span>Planejamento fiscal, sucessório e aposentadoria</span>
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 pt-5 border-t border-[var(--arvo-line-soft)] space-y-2.5">
                            {bookingUrl && (
                                <Button asChild variant="primary" className="w-full">
                                    <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
                                        <CalendarDays className="w-4 h-4" />
                                        Abrir página de agendamento
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                </Button>
                            )}
                            <Button asChild variant="secondary" className="w-full">
                                <a href={mailtoDirect}>
                                    <Mail className="w-4 h-4" />
                                    Sugerir horário por e-mail
                                </a>
                            </Button>
                        </div>
                    </Card>
                </div>

                {/* Área de agendamento / formulário */}
                <div className="lg:col-span-8">
                    <Card className="p-5 sm:p-6 flex flex-col min-h-[600px]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-[var(--arvo-line-soft)]">
                            <div>
                                <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                                    {bookingUrl ? "Horários disponíveis" : "Escolha seu horário de reunião"}
                                </h2>
                                <p className="text-sm text-[var(--arvo-muted)] mt-0.5">
                                    {bookingUrl
                                        ? "Selecione o melhor dia e horário. Compromissos existentes são bloqueados automaticamente."
                                        : "Indique sua preferência de dia e turno para receber o convite no seu e-mail."}
                                </p>
                            </div>
                            <Badge variant="positive" className="self-start sm:self-auto shrink-0">
                                Agenda aberta
                            </Badge>
                        </div>

                        {bookingUrl ? (
                            <div className="flex-1 w-full rounded-[12px] overflow-hidden border border-[var(--arvo-line)] bg-[var(--arvo-surface)] relative min-h-[540px]">
                                <iframe
                                    src={bookingUrl}
                                    title="Página de Agendamento Oficial ARVO"
                                    className="w-full h-full min-h-[540px] border-0"
                                    loading="lazy"
                                />
                            </div>
                        ) : (
                            <form onSubmit={handleSendRequest} className="flex-1 flex flex-col justify-between space-y-5">
                                <div className="space-y-4">
                                    {requestSent && (
                                        <div className="p-3.5 bg-[var(--arvo-positive-tint)] border border-[var(--arvo-line)] rounded-[12px] text-[var(--arvo-positive)] text-sm font-medium flex items-center gap-2">
                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                            <span>Sua solicitação foi preparada para envio à equipe de planejamento.</span>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-sm font-medium text-[var(--arvo-ink)] block mb-1.5">
                                                Seu nome
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={formData.nome}
                                                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                                                placeholder="Nome completo"
                                                className="w-full h-11 bg-[var(--arvo-paper)] rounded-[12px] px-3.5 text-base text-[var(--arvo-ink)] border border-[var(--arvo-line)] focus:outline-none focus:border-[var(--arvo-primary)]"
                                            />
                                        </div>

                                        <div>
                                            <label className="text-sm font-medium text-[var(--arvo-ink)] block mb-1.5">
                                                Seu e-mail
                                            </label>
                                            <input
                                                type="email"
                                                required
                                                value={formData.email}
                                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                placeholder="seu@email.com"
                                                className="w-full h-11 bg-[var(--arvo-paper)] rounded-[12px] px-3.5 text-base text-[var(--arvo-ink)] border border-[var(--arvo-line)] focus:outline-none focus:border-[var(--arvo-primary)]"
                                            />
                                        </div>

                                        <div>
                                            <label className="text-sm font-medium text-[var(--arvo-ink)] block mb-1.5">
                                                Data desejada
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={formData.data}
                                                onChange={(e) => setFormData({ ...formData, data: e.target.value })}
                                                className="w-full h-11 bg-[var(--arvo-paper)] rounded-[12px] px-3.5 text-base text-[var(--arvo-ink)] border border-[var(--arvo-line)] focus:outline-none focus:border-[var(--arvo-primary)]"
                                            />
                                        </div>

                                        <div>
                                            <label className="text-sm font-medium text-[var(--arvo-ink)] block mb-1.5">
                                                Turno de preferência
                                            </label>
                                            <select
                                                value={formData.turno}
                                                onChange={(e) => setFormData({ ...formData, turno: e.target.value })}
                                                className="w-full h-11 bg-[var(--arvo-paper)] rounded-[12px] px-3.5 text-base text-[var(--arvo-ink)] border border-[var(--arvo-line)] focus:outline-none focus:border-[var(--arvo-primary)] cursor-pointer"
                                            >
                                                <option value="manha">Manhã (09h às 12h)</option>
                                                <option value="tarde">Tarde (14h às 18h)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-sm font-medium text-[var(--arvo-ink)] block mb-1.5">
                                            Pauta ou dúvidas principais
                                        </label>
                                        <textarea
                                            rows={4}
                                            value={formData.mensagem}
                                            onChange={(e) => setFormData({ ...formData, mensagem: e.target.value })}
                                            placeholder="Ex.: Gostaria de revisar o Marco 3 (Metas) e tirar dúvidas sobre a alocação recomendada."
                                            className="w-full bg-[var(--arvo-paper)] rounded-[12px] p-3.5 text-base text-[var(--arvo-ink)] border border-[var(--arvo-line)] focus:outline-none focus:border-[var(--arvo-primary)]"
                                        />
                                    </div>
                                </div>

                                <div className="pt-2 flex justify-end">
                                    <Button type="submit" variant="primary">
                                        <Send className="w-4 h-4" />
                                        Enviar pedido de agendamento
                                    </Button>
                                </div>
                            </form>
                        )}

                        <div className="mt-5 pt-4 border-t border-[var(--arvo-line-soft)] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--arvo-muted)]">
                            <div>
                                Confirmação e suporte: <strong className="text-[var(--arvo-ink)] font-semibold">contato@meuarvo.com.br</strong>
                            </div>
                            <div>Resposta em até 2 horas úteis</div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    )
}
