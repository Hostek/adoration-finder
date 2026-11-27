import { Suspense } from "react"
import { Flame } from "lucide-react"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/navigation"
import { LocaleSwitcher } from "./LocaleSwitcher"

export async function Header() {
    const t = await getTranslations("common")

    return (
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0d11]/85 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
                <Link
                    href="/"
                    className="flex items-center gap-2.5 text-zinc-100 transition-opacity hover:opacity-90"
                >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/25 bg-amber-400/10 text-amber-300">
                        <Flame className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold tracking-tight sm:text-base">
                        {t("appName")}
                    </span>
                </Link>

                <Suspense
                    fallback={
                        <div className="h-7 w-16 rounded-lg bg-white/[0.04]" />
                    }
                >
                    <LocaleSwitcher />
                </Suspense>
            </div>
        </header>
    )
}
