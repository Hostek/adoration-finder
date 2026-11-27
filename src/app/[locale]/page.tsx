import { MapPin } from "lucide-react"
import { getTranslations } from "next-intl/server"
import { Link } from "@/i18n/navigation"
import { getCities } from "@/lib/schemas/churches"

export default async function HomePage({
    params,
}: {
    params: Promise<{ locale: string }>
}) {
    await params
    const t = await getTranslations("home")
    const common = await getTranslations("common")
    const cities = await getCities()

    return (
        <main className="mx-auto max-w-3xl px-4 py-12 sm:py-20">
            <section className="text-center">
                <h1 className="text-3xl font-semibold tracking-tight text-zinc-100 sm:text-5xl">
                    {t("heroTitle")}
                </h1>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                    {t("heroSubtitle")}
                </p>
            </section>

            <section className="mt-10">
                <h2 className="mb-4 text-xs font-medium uppercase tracking-wider text-zinc-500">
                    {t("availableCities")}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {cities.map((city) => (
                        <Link
                            key={`${city.countrySlug}-${city.slug}`}
                            href={`/city/${city.slug}`}
                            className="group flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#13161d] p-4 transition-colors hover:border-amber-400/30 hover:bg-[#191d26]"
                        >
                            <div>
                                <p className="font-medium text-zinc-100 group-hover:text-amber-200">
                                    {city.name}
                                </p>
                                <p className="mt-0.5 text-xs text-zinc-400">
                                    {common("churchesCount", {
                                        count: city.totalChurches,
                                    })}
                                </p>
                            </div>
                            <MapPin className="h-4 w-4 text-zinc-500 transition-colors group-hover:text-amber-300" />
                        </Link>
                    ))}
                </div>
            </section>
        </main>
    )
}
