import type { MetadataRoute } from "next"
import { routing } from "@/i18n/routing"
import { getAllChurches, getCities } from "@/lib/data/churches"
import { getSiteUrl } from "@/lib/site"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const baseUrl = getSiteUrl()
    const [cities, churches] = await Promise.all([
        getCities(),
        getAllChurches(),
    ])

    const entries: MetadataRoute.Sitemap = []

    // Strony główne (/pl, /en)
    for (const locale of routing.locales) {
        entries.push({
            url: `${baseUrl}/${locale}`,
            changeFrequency: "weekly",
            priority: 1,
            alternates: {
                languages: {
                    pl: `${baseUrl}/pl`,
                    en: `${baseUrl}/en`,
                },
            },
        })
    }

    // Strony miast
    for (const city of cities) {
        for (const locale of routing.locales) {
            entries.push({
                url: `${baseUrl}/${locale}/city/${city.slug}`,
                changeFrequency: "weekly",
                priority: 0.85,
                alternates: {
                    languages: {
                        pl: `${baseUrl}/pl/city/${city.slug}`,
                        en: `${baseUrl}/en/city/${city.slug}`,
                    },
                },
            })
        }
    }

    // Strony kościołów
    for (const { church } of churches) {
        const lastModified = church.last_verified_at
            ? new Date(`${church.last_verified_at}T00:00:00Z`)
            : undefined

        for (const locale of routing.locales) {
            entries.push({
                url: `${baseUrl}/${locale}/c/${church.id}`,
                lastModified,
                changeFrequency: "monthly",
                priority: 0.7,
                alternates: {
                    languages: {
                        pl: `${baseUrl}/pl/c/${church.id}`,
                        en: `${baseUrl}/en/c/${church.id}`,
                    },
                },
            })
        }
    }

    return entries
}
