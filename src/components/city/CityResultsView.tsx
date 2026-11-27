"use client"

import { useState } from "react"
import { ArrowLeft, ChevronDown, LocateFixed, Search, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { Link, usePathname, useRouter } from "@/i18n/navigation"
import { useSearchParams } from "next/navigation"
import { DAYS_OF_WEEK, type Church, type DayOfWeek } from "@/lib/schemas/church"
import { haversineDistanceKm, normalizeSearchText } from "@/lib/domain/geo"
import {
    evaluateChurchForDate,
    getSessionsForWeekday,
    isPerpetualAdoration,
    timeToMinutes,
    type EvaluatedChurchDay,
} from "@/lib/domain/schedule"
import { useNowMinute } from "@/lib/hooks/useNowMinute"
import { ChurchCard } from "./ChurchCard"
import { formatShortAddress } from "@/lib/domain/format"

type FilterMode = "now" | "today" | "tomorrow" | "weekday"

interface CityResultsViewProps {
    cityName: string
    churches: Church[]
}

const VALID_MODES = new Set<FilterMode>(["now", "today", "tomorrow", "weekday"])

function parseMode(raw: string | null): FilterMode {
    if (raw && VALID_MODES.has(raw as FilterMode)) {
        return raw as FilterMode
    }
    return "today"
}

function parseWeekday(raw: string | null): DayOfWeek {
    if (raw && (DAYS_OF_WEEK as readonly string[]).includes(raw)) {
        return raw as DayOfWeek
    }
    return "sunday"
}

function getStatusRank(status: EvaluatedChurchDay["overallStatus"]): number {
    switch (status) {
        case "active_now":
            return 0
        case "upcoming":
            return 1
        case "ended":
            return 2
        case "suspended":
            return 3
        case "none":
            return 4
    }
}

export function CityResultsView({ cityName, churches }: CityResultsViewProps) {
    const t = useTranslations("city")
    const daysT = useTranslations("days")
    const common = useTranslations("common")

    const searchParams = useSearchParams()
    const pathname = usePathname()
    const router = useRouter()

    const mode = parseMode(searchParams.get("mode"))
    const selectedWeekday = parseWeekday(searchParams.get("day"))

    const [searchQuery, setSearchQuery] = useState(searchParams.get("q") ?? "")
    const [userCoords, setUserCoords] = useState<{
        lat: number
        lng: number
    } | null>(null)
    const [geoLoading, setGeoLoading] = useState(false)
    const [geoError, setGeoError] = useState<string | null>(null)

    const now = useNowMinute()

    const verifiedChurches = churches.filter(
        (c) => c.schedule_status === "available",
    )
    const unverifiedChurches = churches.filter(
        (c) => c.schedule_status === "unverified",
    )

    function updateUrlParams(nextMode: FilterMode, nextDay?: DayOfWeek) {
        const params = new URLSearchParams(searchParams.toString())
        params.set("mode", nextMode)
        if (nextMode === "weekday") {
            params.set("day", nextDay ?? selectedWeekday)
        } else {
            params.delete("day")
        }
        const qs = params.toString()
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }

    function handleToggleGps() {
        if (userCoords) {
            setUserCoords(null)
            setGeoError(null)
            return
        }

        if (!navigator.geolocation) {
            setGeoError(t("filters.geoErrorUnavailable"))
            return
        }

        setGeoLoading(true)
        setGeoError(null)
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setUserCoords({
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                })
                setGeoLoading(false)
            },
            (err) => {
                setGeoLoading(false)
                setGeoError(
                    err.code === err.PERMISSION_DENIED
                        ? t("filters.geoErrorDenied")
                        : t("filters.geoErrorUnavailable"),
                )
            },
            { enableHighAccuracy: false, timeout: 10_000 },
        )
    }

    const normalizedSearch = normalizeSearchText(searchQuery)

    function matchesSearch(church: Church): boolean {
        if (!normalizedSearch) return true
        return (
            normalizeSearchText(church.name).includes(normalizedSearch) ||
            normalizeSearchText(church.address).includes(normalizedSearch)
        )
    }

    function computeDistance(church: Church): number | null {
        if (!userCoords) return null
        return haversineDistanceKm(
            userCoords.lat,
            userCoords.lng,
            church.coordinates.lat,
            church.coordinates.lng,
        )
    }

    const filteredUnverified = unverifiedChurches.filter(matchesSearch)

    const displayItems = (() => {
        const matchingSearch = verifiedChurches.filter(matchesSearch)

        if (mode === "weekday") {
            const items = matchingSearch
                .map((church) => ({
                    church,
                    evaluation: null as EvaluatedChurchDay | null,
                    weekdaySessions: getSessionsForWeekday(
                        church,
                        selectedWeekday,
                    ),
                    isPerpetual: isPerpetualAdoration(church),
                    distanceKm: computeDistance(church),
                }))
                .filter((item) => item.weekdaySessions.length > 0)

            items.sort((a, b) => {
                if (a.distanceKm !== null && b.distanceKm !== null) {
                    return a.distanceKm - b.distanceKm
                }
                if (a.isPerpetual !== b.isPerpetual) {
                    return a.isPerpetual ? -1 : 1
                }
                const aStart = timeToMinutes(a.weekdaySessions[0].start)
                const bStart = timeToMinutes(b.weekdaySessions[0].start)
                return aStart - bStart
            })
            return items
        }

        if (!now) {
            return null
        }

        const dayOffset: 0 | 1 = mode === "tomorrow" ? 1 : 0
        const items = matchingSearch
            .map((church) => {
                const evaluation = evaluateChurchForDate(church, now, {
                    dayOffset,
                })
                return {
                    church,
                    evaluation,
                    weekdaySessions: undefined,
                    isPerpetual: evaluation.isPerpetual,
                    distanceKm: computeDistance(church),
                }
            })
            .filter((item) => {
                if (mode === "now") {
                    return item.evaluation.overallStatus === "active_now"
                }
                return (
                    item.evaluation.sessions.length > 0 ||
                    item.evaluation.isSuspended
                )
            })

        items.sort((a, b) => {
            const aRank = getStatusRank(a.evaluation.overallStatus)
            const bRank = getStatusRank(b.evaluation.overallStatus)

            if (a.distanceKm !== null && b.distanceKm !== null) {
                const aFinished = aRank >= 2 ? 1 : 0
                const bFinished = bRank >= 2 ? 1 : 0
                if (aFinished !== bFinished) return aFinished - bFinished
                return a.distanceKm - b.distanceKm
            }

            if (aRank !== bRank) return aRank - bRank

            if (a.evaluation.overallStatus === "upcoming") {
                const aNext = a.evaluation.sessions.find(
                    (s) => s.status === "upcoming",
                )
                const bNext = b.evaluation.sessions.find(
                    (s) => s.status === "upcoming",
                )
                if (aNext && bNext) {
                    return (
                        timeToMinutes(aNext.session.start) -
                        timeToMinutes(bNext.session.start)
                    )
                }
            }

            if (a.isPerpetual !== b.isPerpetual) {
                return a.isPerpetual ? -1 : 1
            }

            return a.church.name.localeCompare(b.church.name, "pl")
        })

        return items
    })()

    return (
        <div className="space-y-6">
            {/* Nagłówek miasta */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-amber-300"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("changeCity")}
                    </Link>
                    <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100 sm:text-3xl">
                        {cityName}
                    </h1>
                </div>

                <p className="text-xs text-zinc-400">
                    {common("churchesCount", { count: churches.length })}
                </p>
            </div>

            {/* Pasek filtrów pod kciuk */}
            <div className="space-y-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {(
                        [
                            { id: "now", label: t("filters.now") },
                            { id: "today", label: t("filters.today") },
                            { id: "tomorrow", label: t("filters.tomorrow") },
                            { id: "weekday", label: t("filters.pickDay") },
                        ] as const
                    ).map((tab) => {
                        const active = mode === tab.id
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => updateUrlParams(tab.id)}
                                aria-pressed={active}
                                className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer sm:text-sm ${
                                    active
                                        ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
                                        : "border-white/[0.08] bg-[#13161d] text-zinc-300 hover:border-white/[0.15] hover:text-zinc-100"
                                }`}
                            >
                                {tab.label}
                            </button>
                        )
                    })}

                    <button
                        type="button"
                        onClick={handleToggleGps}
                        disabled={geoLoading}
                        aria-pressed={Boolean(userCoords)}
                        className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer sm:text-sm ${
                            userCoords
                                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                                : "border-white/[0.08] bg-[#13161d] text-zinc-300 hover:border-white/[0.15] hover:text-zinc-100"
                        }`}
                    >
                        <LocateFixed
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                        />
                        <span>
                            {geoLoading
                                ? t("filters.locating")
                                : userCoords
                                  ? t("filters.nearMeActive")
                                  : t("filters.nearMe")}
                        </span>
                    </button>
                </div>

                {/* Wybór konkretnego dnia tygodnia */}
                {mode === "weekday" && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {DAYS_OF_WEEK.map((day) => {
                            const active = selectedWeekday === day
                            return (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() =>
                                        updateUrlParams("weekday", day)
                                    }
                                    aria-pressed={active}
                                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                        active
                                            ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40"
                                            : "bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200"
                                    }`}
                                >
                                    {daysT(`short.${day}`)}
                                </button>
                            )
                        })}
                    </div>
                )}

                {/* Szukajka kościoła / ulicy */}
                <div className="relative">
                    <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                        aria-hidden="true"
                    />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t("filters.searchPlaceholder")}
                        className="h-11 w-full rounded-xl border border-white/[0.08] bg-[#13161d] pl-10 pr-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400/40 focus:outline-none focus:ring-2 focus:ring-amber-400/15"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-white/5 hover:text-zinc-200 cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                {geoError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
                    >
                        {geoError}
                    </p>
                )}
            </div>

            {/* Lista wyników */}
            {displayItems === null ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                        <div
                            key={n}
                            className="h-28 animate-pulse rounded-2xl border border-white/[0.05] bg-[#13161d]"
                        />
                    ))}
                </div>
            ) : displayItems.length > 0 ? (
                <div className="space-y-3">
                    <p className="text-xs text-zinc-500">
                        {t("resultsCount", { count: displayItems.length })}
                    </p>
                    {displayItems.map((item) => (
                        <ChurchCard
                            key={item.church.id}
                            church={item.church}
                            evaluation={item.evaluation}
                            weekdaySessions={item.weekdaySessions}
                            isPerpetual={item.isPerpetual}
                            distanceKm={item.distanceKm}
                        />
                    ))}
                </div>
            ) : (
                <div className="rounded-2xl border border-white/[0.07] bg-[#13161d] p-6 text-center">
                    <p className="text-sm text-zinc-300">{t("emptyResults")}</p>
                    {(mode !== "today" || searchQuery) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("")
                                updateUrlParams("today")
                            }}
                            className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-400/20 cursor-pointer"
                        >
                            {t("clearFilters")}
                        </button>
                    )}
                </div>
            )}

            {/* Sekcja niezweryfikowanych kościołów */}
            {filteredUnverified.length > 0 && (
                <details className="group rounded-2xl border border-white/[0.07] bg-[#13161d]/70">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-medium text-zinc-300 transition-colors hover:text-zinc-100">
                        <span>
                            {t("unverifiedTitle", {
                                count: filteredUnverified.length,
                            })}
                        </span>
                        <ChevronDown
                            className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180"
                            aria-hidden="true"
                        />
                    </summary>
                    <div className="border-t border-white/[0.06] px-4 py-3 space-y-3">
                        <p className="text-xs text-zinc-400">
                            {t("unverifiedHint")}
                        </p>
                        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {filteredUnverified.map((church) => (
                                <li key={church.id}>
                                    <Link
                                        href={`/c/${church.id}`}
                                        className="block rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 transition-colors hover:border-amber-400/25 hover:bg-white/[0.05]"
                                    >
                                        <p className="text-sm font-medium text-zinc-200">
                                            {church.name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-zinc-500">
                                            {formatShortAddress(
                                                church.address,
                                                church.city,
                                            )}
                                        </p>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </details>
            )}
        </div>
    )
}
