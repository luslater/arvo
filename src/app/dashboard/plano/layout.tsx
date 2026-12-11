import type { Metadata } from "next"

export const metadata: Metadata = {
    title: "Meu plano",
}

export default function MeuPlanoLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>
}
