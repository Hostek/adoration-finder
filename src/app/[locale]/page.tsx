import { getTranslations } from "next-intl/server"
import { HomeExplorer } from "@/components/home/HomeExplorer"
import { getAllChurchesIndex, getCities } from "@/lib/data/churches"

export default async function HomePage({
    params,
}: {
    params: Promise<{ locale: string }>
}) {
    await params
    const t = await getTranslations("home")
    const [cities, churches] = await Promise.all([
        getCities(),
        getAllChurchesIndex(),
    ])

    return (
        <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
            <section className="text-center">
                <h1 className="text-3xl font-semibold tracking-tight text-zinc-100 sm:text-5xl">
                    {t("heroTitle")}
                </h1>
                <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-zinc-400 sm:text-base">
                    {t("heroSubtitle")}
                </p>
            </section>

            <HomeExplorer cities={cities} churches={churches} />
        </main>
    )
}
