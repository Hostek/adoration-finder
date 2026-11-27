import type { Metadata } from "next"
import { notFound } from "next/navigation"
import {
    AlertTriangle,
    ArrowLeft,
    ExternalLink,
    Flag,
    MapPin,
    Navigation,
    ShieldCheck,
} from "lucide-react"
import { hasLocale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { ChurchScheduleSection } from "@/components/church/ChurchScheduleSection"
import { Link } from "@/i18n/navigation"
import { routing, type AppLocale } from "@/i18n/routing"
import { getAllChurchesIndex, getChurchById } from "@/lib/data/churches"
import {
    getGithubEditUrl,
    getGithubReportIssueUrl,
    getLocalizedText,
} from "@/lib/domain/format"
import { getDirectionsUrl } from "@/lib/domain/geo"
import { GithubIcon } from "@/components/icons/GithubIcon"

export async function generateStaticParams() {
    const churches = await getAllChurchesIndex()
    return routing.locales.flatMap((locale) =>
        churches.map((church) => ({
            locale,
            id: church.id,
        })),
    )
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string; id: string }>
}): Promise<Metadata> {
    const { locale, id } = await params
    if (!hasLocale(routing.locales, locale)) return {}

    const entry = await getChurchById(id)
    if (!entry) return {}

    const common = await getTranslations({ locale, namespace: "common" })
    const { church } = entry

    const title = `${church.name} – ${church.city} | ${common("appName")}`
    const description = `${church.name}, ${church.address}`
    const ogImage = `/api/og?${new URLSearchParams({
        title: church.name,
        subtitle: church.address,
        badge: `${common("appName")} · ${church.city}`,
    }).toString()}`

    return {
        title,
        description,
        alternates: {
            canonical: `/${locale}/c/${id}`,
            languages: {
                pl: `/pl/c/${id}`,
                en: `/en/c/${id}`,
            },
        },
        openGraph: {
            type: "website",
            title,
            description,
            url: `/${locale}/c/${id}`,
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

export default async function ChurchDetailPage({
    params,
}: {
    params: Promise<{ locale: string; id: string }>
}) {
    const { locale, id } = await params
    if (!hasLocale(routing.locales, locale)) {
        notFound()
    }

    const entry = await getChurchById(id)
    if (!entry) {
        notFound()
    }

    const { church, countrySlug, citySlug } = entry
    const appLocale = locale as AppLocale
    const t = await getTranslations("church")

    const availabilityNote = getLocalizedText(
        church.availability.note,
        appLocale,
    )
    const directionsUrl = getDirectionsUrl(
        church.coordinates.lat,
        church.coordinates.lng,
    )
    const reportUrl = getGithubReportIssueUrl(church, countrySlug, citySlug)
    const githubEditUrl = getGithubEditUrl(countrySlug, citySlug, church.id)

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "Church",
        name: church.name,
        address: {
            "@type": "PostalAddress",
            streetAddress: church.address,
            addressLocality: church.city,
            addressCountry: church.country,
        },
        geo: {
            "@type": "GeoCoordinates",
            latitude: church.coordinates.lat,
            longitude: church.coordinates.lng,
        },
        ...(church.website ? { url: church.website } : {}),
    }

    return (
        <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10 space-y-6">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
                }}
            />
            {/* Powrót do miasta */}
            <div>
                <Link
                    href={`/city/${citySlug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-amber-300"
                >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("backToCity", { city: church.city })}
                </Link>
            </div>

            {/* Banner tymczasowej niedostępności (remont / zawieszenie) */}
            {church.availability.status !== "active" && (
                <div
                    role="alert"
                    className={`flex items-start gap-3 rounded-2xl border p-4 ${
                        church.availability.status === "suspended"
                            ? "border-rose-500/35 bg-rose-500/10 text-rose-100"
                            : "border-amber-400/35 bg-amber-400/10 text-amber-100"
                    }`}
                >
                    <AlertTriangle
                        className="mt-0.5 h-5 w-5 shrink-0"
                        aria-hidden="true"
                    />
                    <div className="space-y-1 text-sm">
                        <p className="font-semibold">
                            {church.availability.status === "suspended"
                                ? t("availability.suspendedTitle")
                                : t("availability.limitedTitle")}
                        </p>
                        {availabilityNote && (
                            <p className="text-xs opacity-90">
                                {availabilityNote}
                            </p>
                        )}
                        {church.availability.until && (
                            <p className="text-xs opacity-80">
                                {t("availability.until", {
                                    date: church.availability.until,
                                })}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Nagłówek i szybkie akcje */}
            <header className="rounded-2xl border border-white/[0.07] bg-[#13161d] p-5 space-y-4">
                <div>
                    <h1 className="text-xl font-semibold leading-snug tracking-tight text-zinc-100 sm:text-2xl">
                        {church.name}
                    </h1>
                    <p className="mt-2 flex items-start gap-2 text-sm text-zinc-400">
                        <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
                            aria-hidden="true"
                        />
                        <span>{church.address}</span>
                    </p>
                </div>

                <div
                    className={`grid gap-2.5 ${
                        church.website ? "grid-cols-2" : "grid-cols-1"
                    }`}
                >
                    <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/15 px-4 text-sm font-medium text-amber-200 transition-colors hover:bg-amber-400/25"
                    >
                        <Navigation className="h-4 w-4" aria-hidden="true" />
                        <span>{t("navigate")}</span>
                    </a>

                    {church.website && (
                        <a
                            href={church.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.08]"
                        >
                            <ExternalLink
                                className="h-4 w-4 text-zinc-400"
                                aria-hidden="true"
                            />
                            <span>{t("website")}</span>
                        </a>
                    )}
                </div>
            </header>

            {/* Plan tygodniowy */}
            <ChurchScheduleSection church={church} />

            {/* Weryfikacja i zgłoszenia społeczności */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#13161d] p-5 space-y-4">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <ShieldCheck
                        className="h-4 w-4 shrink-0 text-zinc-500"
                        aria-hidden="true"
                    />
                    <span>
                        {church.last_verified_at
                            ? t("lastVerified", {
                                  date: church.last_verified_at,
                              })
                            : t("notVerifiedYet")}
                    </span>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <a
                        href={reportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-zinc-200 transition-colors hover:border-amber-400/35 hover:text-amber-200 sm:text-sm"
                    >
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("reportChange")}</span>
                    </a>

                    <a
                        href={githubEditUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs text-zinc-400 transition-colors hover:text-zinc-200"
                    >
                        <GithubIcon
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                        <span>{t("editOnGithub")}</span>
                    </a>
                </div>
            </section>
        </main>
    )
}
