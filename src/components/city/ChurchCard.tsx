"use client"

import {
    AlertTriangle,
    ChevronRight,
    Clock,
    MapPin,
    Navigation,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import type { AppLocale } from "@/i18n/routing"
import { formatShortAddress, getLocalizedText } from "@/lib/domain/format"
import type {
    EvaluatedChurchDay,
    EvaluatedSession,
} from "@/lib/domain/schedule"
import type { AdorationSession, Church } from "@/lib/schemas/church"

interface ChurchCardProps {
    church: Church
    evaluation: EvaluatedChurchDay | null
    weekdaySessions?: AdorationSession[]
    isPerpetual: boolean
    distanceKm?: number | null
}

function SessionTags({
    session,
    continuesPastMidnight,
    continuedFromMidnight,
}: {
    session: AdorationSession
    continuesPastMidnight?: boolean
    continuedFromMidnight?: boolean
}) {
    const t = useTranslations("church")
    const locale = useLocale() as AppLocale
    const locationNote = getLocalizedText(session.location_note, locale)

    const hasTags =
        session.recurrence !== "weekly" ||
        session.conditions.length > 0 ||
        Boolean(locationNote) ||
        continuesPastMidnight ||
        continuedFromMidnight

    if (!hasTags) return null

    return (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
            {session.recurrence !== "weekly" && (
                <span className="rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                    {t(`recurrence.${session.recurrence}`)}
                </span>
            )}
            {session.conditions.map((cond) => (
                <span
                    key={cond}
                    className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-300"
                >
                    {t(`conditions.${cond}`)}
                </span>
            ))}
            {continuesPastMidnight && (
                <span className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-400">
                    ↳ {t("continuesPastMidnight")}
                </span>
            )}
            {continuedFromMidnight && (
                <span className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-400">
                    ↳ {t("continuedFromMidnight")}
                </span>
            )}
            {locationNote && (
                <span className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-400">
                    {locationNote}
                </span>
            )}
        </div>
    )
}

export function ChurchCard({
    church,
    evaluation,
    weekdaySessions,
    isPerpetual,
    distanceKm,
}: ChurchCardProps) {
    const t = useTranslations("city")
    const common = useTranslations("common")
    const locale = useLocale() as AppLocale

    const isSuspended = church.availability.status === "suspended"
    const suspensionNote = getLocalizedText(church.availability.note, locale)
    const shortAddress = formatShortAddress(church.address, church.city)

    const isDimmed =
        !isSuspended &&
        evaluation !== null &&
        evaluation.overallStatus === "ended"

    const activeSession = evaluation?.sessions.find(
        (s) => s.status === "active_now",
    )
    const nextUpcoming = evaluation?.sessions.find(
        (s) => s.status === "upcoming",
    )

    function formatDistance(km: number): string {
        if (km < 1) {
            return common("mAway", { distance: Math.round(km * 1000) })
        }
        return common("kmAway", { distance: km.toFixed(1) })
    }

    const sessionsToRender: Array<{
        session: AdorationSession
        live?: EvaluatedSession
    }> = evaluation
        ? evaluation.sessions.map((s) => ({ session: s.session, live: s }))
        : (weekdaySessions ?? []).map((s) => ({ session: s }))

    return (
        <Link
            href={`/c/${church.id}`}
            className={`group block rounded-2xl border p-4 transition-colors ${
                isSuspended
                    ? "border-rose-500/25 bg-rose-500/[0.04] hover:border-rose-500/40"
                    : activeSession
                      ? "border-emerald-500/30 bg-[#13161d] hover:border-emerald-400/50 hover:bg-[#171b24]"
                      : isDimmed
                        ? "border-white/[0.05] bg-[#111319] opacity-75 hover:border-white/[0.12] hover:opacity-100"
                        : "border-white/[0.07] bg-[#13161d] hover:border-amber-400/30 hover:bg-[#191d26]"
            }`}
        >
            {/* Górny wiersz: nazwa + badge statusu / dystans */}
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-base font-medium leading-snug text-zinc-100 transition-colors group-hover:text-amber-200">
                        {church.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                        <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                            aria-hidden="true"
                        />
                        <span className="truncate">{shortAddress}</span>
                    </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                    {distanceKm !== undefined && distanceKm !== null && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-200">
                            <Navigation
                                className="h-3 w-3 text-amber-300"
                                aria-hidden="true"
                            />
                            {formatDistance(distanceKm)}
                        </span>
                    )}

                    {isSuspended ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-200">
                            <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                            />
                            {t("status.suspended")}
                        </span>
                    ) : activeSession ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {isPerpetual
                                ? t("status.perpetual")
                                : `${t("status.activeNow")} · ${t("status.until", { time: activeSession.session.end })}`}
                        </span>
                    ) : nextUpcoming ? (
                        <span className="inline-flex items-center rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-amber-200">
                            {nextUpcoming.minutesUntilStart !== null &&
                            nextUpcoming.minutesUntilStart <= 90
                                ? t("status.startsIn", {
                                      minutes: nextUpcoming.minutesUntilStart,
                                  })
                                : t("status.startsAt", {
                                      time: nextUpcoming.session.start,
                                  })}
                        </span>
                    ) : isPerpetual ? (
                        <span className="inline-flex items-center rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                            {t("status.perpetual")}
                        </span>
                    ) : evaluation?.overallStatus === "ended" ? (
                        <span className="inline-flex items-center rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-400">
                            {t("status.endedToday")}
                        </span>
                    ) : null}
                </div>
            </div>

            {/* Alert tymczasowej niedostępności */}
            {isSuspended && suspensionNote && (
                <p className="mt-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {suspensionNote}
                </p>
            )}

            {/* Godziny sesji */}
            {sessionsToRender.length > 0 && (
                <div className="mt-3.5 border-t border-white/[0.06] pt-3">
                    <div className="flex items-end justify-between gap-2">
                        <ul className="space-y-2">
                            {sessionsToRender.map(({ session, live }, idx) => (
                                <li
                                    key={`${session.start}-${session.end}-${idx}`}
                                >
                                    <div
                                        className={`flex items-center gap-2 text-sm font-medium tabular-nums ${
                                            live?.status === "ended"
                                                ? "text-zinc-500 line-through decoration-zinc-600/60"
                                                : live?.status === "active_now"
                                                  ? "text-emerald-200"
                                                  : "text-zinc-100"
                                        }`}
                                    >
                                        <Clock
                                            className="h-3.5 w-3.5 shrink-0 text-zinc-500"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            {session.start} – {session.end}
                                        </span>
                                    </div>
                                    <SessionTags
                                        session={session}
                                        continuesPastMidnight={
                                            live?.continuesPastMidnight
                                        }
                                        continuedFromMidnight={
                                            live?.continuedFromMidnight
                                        }
                                    />
                                </li>
                            ))}
                        </ul>
                        <ChevronRight
                            className="h-4 w-4 shrink-0 text-zinc-600 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-300"
                            aria-hidden="true"
                        />
                    </div>
                </div>
            )}
        </Link>
    )
}
