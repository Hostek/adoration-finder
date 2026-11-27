import { getTranslations } from "next-intl/server"

export async function Footer() {
    const t = await getTranslations("footer")

    return (
        <footer className="mt-auto border-t border-white/[0.07] py-6">
            <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-zinc-500 sm:flex-row sm:text-left">
                <p>{t("communityNote")}</p>
                <a
                    href="https://github.com/Hostek/adoration-finder"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-zinc-400 transition-colors hover:text-amber-300"
                >
                    {t("contribute")} →
                </a>
            </div>
        </footer>
    )
}
