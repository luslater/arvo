import fs from "node:fs"
import path from "node:path"
import type { Metadata } from "next"
import "./carta.css"
import { CartaView } from "./carta-view"

const TITLE = "Carta mensal · Dezembro 2026"
const DESCRIPTION =
    "Trabuco, a Super Quarta de 9/dez, o que gestoras e bancos estão dizendo, a retrospectiva de 2026 e as hipóteses de trabalho para 2027."

export const metadata: Metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/carta/dezembro-2026" },
    openGraph: {
        type: "article",
        locale: "pt_BR",
        url: "/carta/dezembro-2026",
        title: `${TITLE} | ARVO`,
        description: DESCRIPTION,
    },
    twitter: { card: "summary_large_image", title: `${TITLE} | ARVO`, description: DESCRIPTION },
}

export const dynamic = "force-static"

export default function CartaDezembro2026Page() {
    const html = fs.readFileSync(path.join(process.cwd(), "src/app/carta/dezembro-2026/content.html"), "utf8")
    return <CartaView html={html} />
}
