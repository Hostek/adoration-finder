"use client"

import { Clock, Sparkles } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import type { AppLocale } from "@/i18n/routing"
import { getLocalizedText } from "@/lib/domain/format"
import {
    getSessionsForWeekday,
    getZonedDateParts,
    isPerpetualAdoration,
} from "@/lib/domain/schedule"
import { useNowMinute } from "@/lib/hooks/useNowMinute"
import { DAYS_OF_WEEK, type Church } from "@/lib/schemas/church"

interface ChurchScheduleSectionProps {
    church: Church
}

export function ChurchScheduleSection({ church }: ChurchScheduleSectionProps) {
    const t = useTranslations("church")
    const daysT = useTranslations("days")
    const locale = useLocale() as AppLocale

    const now = useNowMinute()
    const todayWeekday = now
        ? getZonedDateParts(now, church.timezone).weekday
        : null

    const perpetual = isPerpetualAdoration(church)

    if (church.schedule_status !== "available") {
        return (
            <div className="rounded-2xl border border-white/[0.07] bg-[#13161d] p-5 text-sm text-zinc-400">
                {t("unverifiedBanner")}
            </div>
        )
    }

    return (
        <section className="space-y-4">
            {perpetual && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
                    <Sparkles
                        className="mt-0.5 h-5 w-5 shrink-0 text-amber-300"
                        aria-hidden="true"
                    />
                    <div>
                        <p className="text-sm font-semibold text-amber-200">
                            {t("perpetualTitle")}
                        </p>
                        <p className="mt-0.5 text-xs text-amber-100/80">
                            {t("perpetualDescription")}
                        </p>
                    </div>
                </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#13161d]">
                <div className="border-b border-white/[0.06] px-4 py-3.5 sm:px-5">
                    <h2 className="text-base font-semibold text-zinc-100">
                        {t("scheduleTitle")}
                    </h2>
                </div>

                <ul className="divide-y divide-white/[0.06]">
                    {DAYS_OF_WEEK.map((day) => {
                        const sessions = getSessionsForWeekday(church, day)
                        const isToday = todayWeekday === day

                        return (
                            <li
                                key={day}
                                className={`px-4 py-3.5 sm:px-5 ${
                                    isToday ? "bg-amber-400/[0.05]" : ""
                                }`}
                            >
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`text-sm font-medium ${
                                                isToday
                                                    ? "text-amber-200"
                                                    : "text-zinc-200"
                                            }`}
                                        >
                                            {daysT(day)}
                                        </span>
                                        {isToday && (
                                            <span className="rounded-md border border-amber-400/30 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                                                {t("todayBadge")}
                                            </span>
                                        )}
                                    </div>

                                    {sessions.length === 0 ? (
                                        <p className="text-xs italic text-zinc-500">
                                            {t("noAdorationDay")}
                                        </p>
                                    ) : (
                                        <ul className="space-y-2 sm:text-right">
                                            {sessions.map((session, idx) => {
                                                const locationNote =
                                                    getLocalizedText(
                                                        session.location_note,
                                                        locale,
                                                    )
                                                return (
                                                    <li
                                                        key={`${session.start}-${session.end}-${idx}`}
                                                        className="space-y-1"
                                                    >
                                                        <div className="inline-flex items-center gap-1.5 text-sm font-medium tabular-nums text-zinc-100">
                                                            <Clock
                                                                className="h-3.5 w-3.5 text-zinc-500 sm:hidden"
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                {session.start}{" "}
                                                                – {session.end}
                                                            </span>
                                                        </div>

                                                        {(session.recurrence !==
                                                            "weekly" ||
                                                            session.conditions
                                                                .length > 0 ||
                                                            locationNote) && (
                                                            <div className="flex flex-wrap gap-1.5 sm:justify-end">
                                                                {session.recurrence !==
                                                                    "weekly" && (
                                                                    <span className="rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                                                                        {t(
                                                                            `recurrence.${session.recurrence}`,
                                                                        )}
                                                                    </span>
                                                                )}
                                                                {session.conditions.map(
                                                                    (cond) => (
                                                                        <span
                                                                            key={
                                                                                cond
                                                                            }
                                                                            className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-300"
                                                                        >
                                                                            {t(
                                                                                `conditions.${cond}`,
                                                                            )}
                                                                        </span>
                                                                    ),
                                                                )}
                                                                {locationNote && (
                                                                    <span className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-400">
                                                                        {
                                                                            locationNote
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </li>
                                                )
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            </div>
        </section>
    )
}
