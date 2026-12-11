import type { Metadata } from "next"
import { CalculadoraAposentadoriaUnificada } from "@/components/calculators/aposentadoria-unificada"

export const metadata: Metadata = {
    title: "Aposentadoria",
    description:
        "Calculadora unificada de aposentadoria base (mínimo garantido) e plano patrimonial ARVO em poder de compra de hoje.",
}

export default function AposentadoriaPage() {
    return (
        <div className="w-full pb-12">
            <CalculadoraAposentadoriaUnificada />
        </div>
    )
}
