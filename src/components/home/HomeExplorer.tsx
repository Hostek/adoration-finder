"use client"

import { useState, type KeyboardEvent } from "react"
import {
    ArrowRight,
    LocateFixed,
    MapPin,
    Navigation,
    Search,
    X,
} from "lucide-react"
import { useTranslations } from "next-intl"
import { Link, useRouter } from "@/i18n/navigation"
import type { ChurchIndexItem, CitySummary } from "@/lib/data/churches"
import { haversineDistanceKm, normalizeSearchText } from "@/lib/domain/geo"

interface HomeExplorerProps {
    cities: CitySummary[]
    churches: ChurchIndexItem[]
}

interface NearestResult {
    church: ChurchIndexItem
    distanceKm: number
}

export function HomeExplorer({ cities, churches }: HomeExplorerProps) {
    const t = useTranslations("home")
    const common = useTranslations("common")
    const router = useRouter()

    const [query, setQuery] = useState("")
    const [isDropdownOpen, setIsDropdownOpen] = useState(false)
    const [activeIndex, setActiveIndex] = useState(-1)

    const [geoLoading, setGeoLoading] = useState(false)
    const [geoError, setGeoError] = useState<string | null>(null)
    const [nearestChurches, setNearestChurches] = useState<NearestResult[]>([])

    const normalizedQuery = normalizeSearchText(query)
    const filteredCities = normalizedQuery
        ? cities.filter((city) =>
              normalizeSearchText(city.name).includes(normalizedQuery),
          )
        : cities

    function navigateToCity(citySlug: string) {
        setIsDropdownOpen(false)
        router.push(`/city/${citySlug}`)
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (!isDropdownOpen || filteredCities.length === 0) return

        if (event.key === "ArrowDown") {
            event.preventDefault()
            setActiveIndex((prev) => (prev + 1) % filteredCities.length)
        } else if (event.key === "ArrowUp") {
            event.preventDefault()
            setActiveIndex(
                (prev) =>
                    (prev - 1 + filteredCities.length) % filteredCities.length,
            )
        } else if (event.key === "Enter") {
            event.preventDefault()
            const target =
                activeIndex >= 0
                    ? filteredCities[activeIndex]
                    : filteredCities[0]
            if (target) {
                navigateToCity(target.slug)
            }
        } else if (event.key === "Escape") {
            setIsDropdownOpen(false)
        }
    }

    function handleFindNearMe() {
        if (!navigator.geolocation) {
            setGeoError(t("nearMeUnsupported"))
            return
        }

        setGeoLoading(true)
        setGeoError(null)

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords
                const sorted = churches
                    .map((church) => ({
                        church,
                        distanceKm: haversineDistanceKm(
                            latitude,
                            longitude,
                            church.coordinates.lat,
                            church.coordinates.lng,
                        ),
                    }))
                    .sort((a, b) => a.distanceKm - b.distanceKm)
                    .slice(0, 5)

                setNearestChurches(sorted)
                setGeoLoading(false)
            },
            (err) => {
                setGeoLoading(false)
                if (err.code === err.PERMISSION_DENIED) {
                    setGeoError(t("nearMeDenied"))
                } else {
                    setGeoError(t("nearMeUnavailable"))
                }
            },
            { enableHighAccuracy: false, timeout: 10_000 },
        )
    }

    function formatDist(km: number): string {
        if (km < 1) {
            return common("mAway", {
                distance: Math.round(km * 1000),
            })
        }
        return common("kmAway", { distance: km.toFixed(1) })
    }

    return (
        <div className="mt-8 space-y-10 sm:mt-10">
            {/* Główny panel wyszukiwania + przycisk GPS */}
            <div className="mx-auto max-w-xl space-y-3">
                <div className="relative">
                    <label htmlFor="city-search" className="sr-only">
                        {t("searchLabel")}
                    </label>
                    <Search
                        className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                        aria-hidden="true"
                    />
                    <input
                        id="city-search"
                        type="text"
                        value={query}
                        autoComplete="off"
                        placeholder={t("searchPlaceholder")}
                        onChange={(e) => {
                            setQuery(e.target.value)
                            setIsDropdownOpen(true)
                            setActiveIndex(-1)
                        }}
                        onFocus={() => setIsDropdownOpen(true)}
                        onBlur={() =>
                            setTimeout(() => setIsDropdownOpen(false), 150)
                        }
                        onKeyDown={handleKeyDown}
                        className="h-12 w-full rounded-2xl border border-white/[0.09] bg-[#13161d] pl-11 pr-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-amber-400/20 sm:text-base"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery("")
                                setActiveIndex(-1)
                            }}
                            aria-label="Clear"
                            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-white/5 hover:text-zinc-200 cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}

                    {isDropdownOpen && normalizedQuery.length > 0 && (
                        <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-[#13161d] shadow-2xl">
                            {filteredCities.length > 0 ? (
                                <ul>
                                    {filteredCities.map((city, idx) => (
                                        <li key={city.slug}>
                                            <button
                                                type="button"
                                                onMouseDown={(e) => {
                                                    e.preventDefault()
                                                    navigateToCity(city.slug)
                                                }}
                                                className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                                                    idx === activeIndex
                                                        ? "bg-amber-400/15 text-amber-200"
                                                        : "text-zinc-200 hover:bg-white/[0.04]"
                                                }`}
                                            >
                                                <span className="font-medium">
                                                    {city.name}
                                                </span>
                                                <span className="text-xs text-zinc-400">
                                                    {common("churchesCount", {
                                                        count: city.totalChurches,
                                                    })}
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="px-4 py-3 text-sm text-zinc-400">
                                    {t("noCitiesFound")}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex justify-center">
                    <button
                        type="button"
                        onClick={handleFindNearMe}
                        disabled={geoLoading}
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-2 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-400/20 disabled:opacity-60 cursor-pointer sm:text-sm"
                    >
                        <LocateFixed className="h-4 w-4" aria-hidden="true" />
                        <span>
                            {geoLoading ? t("nearMeLocating") : t("nearMeCta")}
                        </span>
                    </button>
                </div>

                {geoError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-center text-xs text-rose-200 sm:text-sm"
                    >
                        {geoError}
                    </p>
                )}
            </div>

            {/* Wyniki GPS "Najbliżej mnie" */}
            {nearestChurches.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xs font-medium uppercase tracking-wider text-amber-300/90">
                            {t("nearMeTitle")}
                        </h2>
                    </div>
                    <div className="space-y-2.5">
                        {nearestChurches.map(({ church, distanceKm }) => (
                            <Link
                                key={church.id}
                                href={`/c/${church.id}`}
                                className="group flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#13161d] p-4 transition-colors hover:border-amber-400/30 hover:bg-[#191d26]"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="truncate font-medium text-zinc-100 group-hover:text-amber-200">
                                            {church.name}
                                        </p>
                                        <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-zinc-400">
                                            {church.city}
                                        </span>
                                    </div>
                                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                                        {church.address}
                                    </p>
                                    {church.scheduleStatus === "unverified" && (
                                        <p className="mt-1 text-[11px] text-zinc-500">
                                            {t("unverifiedShort")}
                                        </p>
                                    )}
                                </div>
                                <div className="flex shrink-0 items-center gap-2 text-xs font-medium tabular-nums text-amber-300">
                                    <Navigation
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                    />
                                    <span>{formatDist(distanceKm)}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            {/* Lista miast pod kciuk */}
            <section>
                <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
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
                                <p className="mt-0.5 text-[11px] text-zinc-500">
                                    {t("confirmedCount", {
                                        count: city.availableChurches,
                                    })}
                                </p>
                            </div>
                            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.03] text-zinc-500 transition-colors group-hover:bg-amber-400/10 group-hover:text-amber-300">
                                <MapPin className="h-4 w-4 group-hover:hidden" />
                                <ArrowRight className="hidden h-4 w-4 group-hover:block" />
                            </div>
                        </Link>
                    ))}
                </div>
            </section>
        </div>
    )
}
