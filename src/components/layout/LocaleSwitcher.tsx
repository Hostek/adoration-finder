"use client"

import { useLocale, useTranslations } from "next-intl"
import { usePathname, useRouter } from "@/i18n/navigation"
import { routing, type AppLocale } from "@/i18n/routing"

export function LocaleSwitcher() {
    const t = useTranslations("common")
    const currentLocale = useLocale()
    const pathname = usePathname()
    const router = useRouter()

    function switchLocale(nextLocale: AppLocale) {
        if (nextLocale === currentLocale) return
        router.replace(pathname, { locale: nextLocale })
    }

    return (
        <div
            role="group"
            aria-label={t("languageLabel")}
            className="inline-flex items-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5"
        >
            {routing.locales.map((loc) => {
                const isActive = loc === currentLocale
                return (
                    <button
                        key={loc}
                        type="button"
                        onClick={() => switchLocale(loc)}
                        aria-pressed={isActive}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium uppercase tracking-wide transition-colors cursor-pointer ${
                            isActive
                                ? "bg-amber-400/15 text-amber-300"
                                : "text-zinc-400 hover:text-zinc-200"
                        }`}
                    >
                        {loc}
                    </button>
                )
            })}
        </div>
    )
}
