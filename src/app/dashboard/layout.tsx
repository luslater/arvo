import { ReactNode } from "react"
import { DashboardSidebar } from "@/components/dashboard-sidebar"
import { SessionTimeout } from "@/components/session-timeout"

export default function DashboardLayout({ children }: { children: ReactNode }) {
    return (
        <div className="flex min-h-screen bg-[var(--arvo-bg)] font-sans text-[var(--arvo-ink)] text-sm flex-col md:flex-row">
            <SessionTimeout />
            <DashboardSidebar />
            <main className="flex-1 w-full md:ml-[232px] px-4 py-6 md:p-8 pt-20 pb-24 md:pt-8 md:pb-8 max-w-full md:max-w-[1200px] overflow-x-hidden">
                {children}
            </main>
        </div>
    )
}
