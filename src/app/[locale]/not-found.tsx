import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"

export default function NotFoundPage() {
    const t = useTranslations("notFound")
    const common = useTranslations("common")

    return (
        <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
            <p className="mb-2 font-mono text-sm text-amber-300/80">404</p>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
                {t("title")}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">{t("description")}</p>
            <Link
                href="/"
                className="mt-6 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-2.5 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-400/20"
            >
                {common("backHome")}
            </Link>
        </main>
    )
}
