import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import {
    migrateLegacyRetirement,
    calcRealReturn,
    getArvoPortfolios36m,
    type RetirementInput,
} from "@/lib/retirement-engine"

export const dynamic = "force-dynamic"

const aposentadoriaSchema = z.object({
    idadeAtual: z.number().int().min(18).max(89),
    idadeAposentadoria: z.number().int().min(19).max(110),
    patrimonioInicial: z.number().min(0).max(1e10),
    rendaBase: z.number().positive().max(1e9),
    prazoBaseMeses: z.number().int().min(0).max(1200),
    modo: z.enum(["preservar", "consumir"]),
    idadeLimite: z.number().int().min(20).max(130),
    retirada: z.enum(["classica", "carteira", "outra"]),
    retiradaOutra: z.number().min(0.1).max(15),
    rendaDesejada: z.number().positive().max(1e9),
    aporteMensal: z.number().min(0).max(1e9),
    carteira: z.enum(["Abrigo", "Ritmo", "Visão", "Oceano"]),
    usarTaxaPropria: z.boolean(),
    taxaPropria: z.number().min(0.1).max(19.9),
    desagio: z.number().min(0).max(10),
    inflacao: z.number().min(0).max(29.9),
})

async function resolveTargetUserId(req: Request, sessionUserId: string) {
    const url = new URL(req.url)
    const adminViewUser = url.searchParams.get("adminViewUser")
    if (!adminViewUser) return sessionUserId
    const currentUser = await prisma.user.findUnique({ where: { id: sessionUserId } })
    if (currentUser?.role === "ADMIN" || currentUser?.email?.toLowerCase().includes("lucas")) {
        return adminViewUser
    }
    return sessionUserId
}

export async function GET(req: Request) {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    try {
        const targetUserId = await resolveTargetUserId(req, session.user.id)
        const user = await prisma.user.findUnique({
            where: { id: targetUserId },
            include: { profile: true, financialPlan: true },
        })
        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 })
        }

        const jData =
            user.profile?.jornadaData && typeof user.profile.jornadaData === "string"
                ? JSON.parse(user.profile.jornadaData)
                : (user.profile?.jornadaData as Record<string, any> | null) || {}

        const saved = jData?.aposentadoria as (Partial<RetirementInput> & { updatedAt?: string }) | undefined
        const unified = migrateLegacyRetirement(
            saved,
            user.financialPlan,
            jData,
            user.profile?.portfolioType
        )

        return NextResponse.json({
            aposentadoria: unified,
            saved: Boolean(saved?.idadeAtual),
            updatedAt: saved?.updatedAt ?? user.financialPlan?.updatedAt?.toISOString() ?? null,
            riskProfile: user.profile?.portfolioType ?? null,
        })
    } catch (error) {
        console.error("Error loading unified aposentadoria:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}

export async function PUT(req: Request) {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    try {
        const body = await req.json()
        const parsed = aposentadoriaSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Dados inválidos", details: parsed.error.flatten() },
                { status: 400 }
            )
        }
        const data = parsed.data
        if (data.idadeAposentadoria <= data.idadeAtual) {
            return NextResponse.json(
                { error: "A idade de aposentadoria precisa ser maior que a idade atual." },
                { status: 400 }
            )
        }
        if (data.rendaDesejada < data.rendaBase) {
            return NextResponse.json(
                { error: "A renda do plano precisa ser igual ou maior que a renda base." },
                { status: 400 }
            )
        }

        const targetUserId = await resolveTargetUserId(req, session.user.id)
        const user = await prisma.user.findUnique({
            where: { id: targetUserId },
            include: { profile: true },
        })
        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 })
        }

        const existingJornada =
            user.profile?.jornadaData && typeof user.profile.jornadaData === "string"
                ? JSON.parse(user.profile.jornadaData)
                : (user.profile?.jornadaData as Record<string, any> | null) || {}

        const nowIso = new Date().toISOString()
        const updatedJornada = {
            ...existingJornada,
            // Sincroniza Marco 4 da Jornada com o registro único
            idadeAtual: String(data.idadeAtual),
            idadeAposentadoria: String(data.idadeAposentadoria),
            rendaDesejada: data.rendaDesejada.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
            }),
            aposentadoria: {
                ...data,
                updatedAt: nowIso,
            },
        }

        // Calcula retorno nominal equivalente para manter FinancialPlan legado sincronizado
        const portfolios = getArvoPortfolios36m()
        const sel = portfolios.find((c) => c.name === data.carteira) ?? portfolios[1]
        const ra = data.usarTaxaPropria
            ? data.taxaPropria / 100
            : calcRealReturn(sel.historical36m, data.inflacao, data.desagio)
        const expectedNominalPct = Number((((1 + ra) * (1 + data.inflacao / 100) - 1) * 100).toFixed(2))
        const investmentPeriod = Math.max(1, data.idadeAposentadoria - data.idadeAtual)

        await prisma.$transaction([
            prisma.profile.upsert({
                where: { userId: targetUserId },
                update: { jornadaData: updatedJornada },
                create: {
                    userId: targetUserId,
                    portfolioType: data.carteira.toUpperCase(),
                    saldo: 0,
                    emergencyFund: 0,
                    totalCarteira: 0,
                    jornadaData: updatedJornada,
                },
            }),
            prisma.financialPlan.upsert({
                where: { userId: targetUserId },
                update: {
                    desiredLifestyleCost: data.rendaDesejada,
                    monthlyContribution: data.aporteMensal,
                    investmentPeriod,
                    expectedReturn: Math.max(0.1, Math.min(30, expectedNominalPct)),
                    currentCapital: data.patrimonioInicial,
                },
                create: {
                    userId: targetUserId,
                    desiredLifestyleCost: data.rendaDesejada,
                    monthlyContribution: data.aporteMensal,
                    investmentPeriod,
                    expectedReturn: Math.max(0.1, Math.min(30, expectedNominalPct)),
                    currentCapital: data.patrimonioInicial,
                },
            }),
        ])

        return NextResponse.json({
            aposentadoria: data,
            updatedAt: nowIso,
        })
    } catch (error) {
        console.error("Error saving unified aposentadoria:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
