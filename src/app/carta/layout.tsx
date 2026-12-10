import type { ReactNode } from "react"

export default function CartaLayout({ children }: { children: ReactNode }) {
    return (
        <>
            <link
                href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"
                rel="stylesheet"
            />
            {children}
        </>
    )
}
