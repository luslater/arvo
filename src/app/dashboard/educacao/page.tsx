"use client"

import { PiggyBank, BarChart3, TrendingUp, Globe2, Home, FileText, Lock, Video } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageHeader, EmptyState } from "@/components/ui/arvo-primitives"

const TRACKS = [
    {
        title: "Como montar sua reserva de emergência",
        subtitle: "Módulo Fundação",
        meta: "8 aulas · 42 min",
        status: "Concluído",
        statusVariant: "positive" as const,
        icon: PiggyBank,
        locked: false,
    },
    {
        title: "Renda fixa sem mistério: Tesouro, CDB e LCI",
        subtitle: "Em andamento",
        meta: "10 aulas · 58 min",
        progress: 60,
        icon: BarChart3,
        locked: false,
    },
    {
        title: "Renda variável: ações e ETFs para iniciantes",
        subtitle: "Recomendado",
        meta: "12 aulas · 74 min",
        status: "Não iniciado",
        statusVariant: "neutral" as const,
        icon: TrendingUp,
        locked: false,
    },
    {
        title: "Diversificação global: S&P 500 e dolarização",
        subtitle: "Módulo Avançado",
        meta: "9 aulas · 55 min",
        icon: Globe2,
        locked: true,
    },
    {
        title: "FIIs: como investir em imóveis sem comprar um",
        subtitle: "Alinhado com objetivo",
        meta: "7 aulas · 38 min",
        status: "Não iniciado",
        statusVariant: "neutral" as const,
        icon: Home,
        locked: false,
    },
    {
        title: "IR e declaração: o que todo investidor precisa saber",
        subtitle: "Planejamento e rotina",
        meta: "6 aulas · 32 min",
        status: "Não iniciado",
        statusVariant: "neutral" as const,
        icon: FileText,
        locked: false,
    },
]

export default function EducacaoPage() {
    return (
        <div className="space-y-8">
            <PageHeader
                eyebrow="Aprendizado"
                title="Trilhas de aprendizado"
                description="Conteúdos curados para o seu perfil e materiais preparados pela equipe ARVO."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {TRACKS.map((track) => {
                    const Icon = track.icon
                    return (
                        <Card
                            key={track.title}
                            className={`p-6 flex flex-col justify-between transition-colors ${
                                track.locked
                                    ? "opacity-60"
                                    : "hover:border-[var(--arvo-primary)] cursor-pointer"
                            }`}
                        >
                            <div>
                                <div className="w-10 h-10 rounded-[12px] flex items-center justify-center bg-[var(--arvo-primary-tint)] text-[var(--arvo-primary)] mb-4">
                                    <Icon className="w-5 h-5" />
                                </div>
                                <h2 className="font-display text-base font-semibold text-[var(--arvo-ink)] mb-1 leading-snug">
                                    {track.title}
                                </h2>
                                <p className="text-xs text-[var(--arvo-muted)] mb-5">{track.subtitle}</p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--arvo-line-soft)]">
                                <span className="text-xs text-[var(--arvo-muted)] num">{track.meta}</span>
                                {track.locked ? (
                                    <Lock className="w-4 h-4 text-[var(--arvo-muted)]" />
                                ) : track.progress !== undefined ? (
                                    <div className="flex items-center gap-2">
                                        <div className="w-12 h-1.5 bg-[var(--arvo-paper)] rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-[var(--arvo-primary)] rounded-full"
                                                style={{ width: `${track.progress}%` }}
                                            />
                                        </div>
                                        <span className="text-xs font-semibold text-[var(--arvo-primary)] num">
                                            {track.progress}%
                                        </span>
                                    </div>
                                ) : (
                                    <Badge variant={track.statusVariant}>{track.status}</Badge>
                                )}
                            </div>
                        </Card>
                    )
                })}
            </div>

            <Card className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-5">
                    <h2 className="font-display text-lg font-semibold text-[var(--arvo-ink)]">
                        Vídeos da Equipe ARVO
                    </h2>
                    <span className="text-xs text-[var(--arvo-muted)]">
                        Equipe ARVO · Lucas Matos, CFP®
                    </span>
                </div>

                <EmptyState
                    icon={<Video className="w-5 h-5" />}
                    title="Os vídeos da equipe aparecem aqui"
                    description="Assim que novos vídeos exclusivos forem publicados pela equipe ARVO para o seu plano, eles ficarão disponíveis nesta área."
                />
            </Card>
        </div>
    )
}
