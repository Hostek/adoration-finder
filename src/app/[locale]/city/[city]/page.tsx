import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { hasLocale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { CityResultsView } from "@/components/city/CityResultsView"
import { routing } from "@/i18n/routing"
import { getChurchesByCity, getCities } from "@/lib/data/churches"

export async function generateStaticParams() {
    const cities = await getCities()
    return routing.locales.flatMap((locale) =>
        cities.map((city) => ({
            locale,
            city: city.slug,
        })),
    )
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string; city: string }>
}): Promise<Metadata> {
    const { locale, city } = await params
    if (!hasLocale(routing.locales, locale)) return {}

    const churches = await getChurchesByCity(city)
    if (!churches) return {}

    const cityName = churches[0].city
    const t = await getTranslations({ locale, namespace: "city" })
    const common = await getTranslations({ locale, namespace: "common" })

    const title = t("metaTitle", { city: cityName })
    const description = t("metaDescription", { city: cityName })
    const ogImage = `/api/og?${new URLSearchParams({
        title: cityName,
        subtitle: `${common("churchesCount", { count: churches.length })} · ${description}`,
        badge: common("appName"),
    }).toString()}`

    return {
        title,
        description,
        alternates: {
            canonical: `/${locale}/city/${city}`,
            languages: {
                pl: `/pl/city/${city}`,
                en: `/en/city/${city}`,
            },
        },
        openGraph: {
            type: "website",
            title,
            description,
            url: `/${locale}/city/${city}`,
            images: [{ url: ogImage, width: 1200, height: 630 }],
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [ogImage],
        },
    }
}

export default async function CityPage({
    params,
}: {
    params: Promise<{ locale: string; city: string }>
}) {
    const { locale, city } = await params
    if (!hasLocale(routing.locales, locale)) {
        notFound()
    }

    const churches = await getChurchesByCity(city)
    if (!churches) {
        notFound()
    }

    const cityName = churches[0].city

    return (
        <main className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
            <Suspense
                fallback={
                    <div className="space-y-4">
                        <div className="h-10 w-48 animate-pulse rounded-xl bg-[#13161d]" />
                        <div className="h-28 animate-pulse rounded-2xl bg-[#13161d]" />
                        <div className="h-28 animate-pulse rounded-2xl bg-[#13161d]" />
                    </div>
                }
            >
                <CityResultsView cityName={cityName} churches={churches} />
            </Suspense>
        </main>
    )
}
