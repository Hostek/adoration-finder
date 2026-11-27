import {
    DAYS_OF_WEEK,
    type AdorationSession,
    type Church,
    type DayOfWeek,
    type Recurrence,
} from "../schemas/church"

export interface ZonedDateParts {
    year: number
    month: number // 1..12
    day: number // 1..31
    weekday: DayOfWeek
    minutesFromMidnight: number // 0..1439
}

export type SessionLiveStatus = "active_now" | "upcoming" | "ended"

export interface EvaluatedSession {
    session: AdorationSession
    status: SessionLiveStatus
    minutesUntilStart: number | null
    continuesPastMidnight: boolean
    continuedFromMidnight: boolean
}

export type ChurchDayStatus =
    | "suspended"
    | "active_now"
    | "upcoming"
    | "ended"
    | "none"

export interface EvaluatedChurchDay {
    date: ZonedDateParts
    isSuspended: boolean
    isPerpetual: boolean
    overallStatus: ChurchDayStatus
    sessions: EvaluatedSession[]
}

const WEEKDAY_MAP: Record<string, DayOfWeek> = {
    Monday: "monday",
    Tuesday: "tuesday",
    Wednesday: "wednesday",
    Thursday: "thursday",
    Friday: "friday",
    Saturday: "saturday",
    Sunday: "sunday",
}

const UTC_DAY_TO_WEEKDAY: DayOfWeek[] = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
]

export function timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(":").map(Number)
    return hours * 60 + minutes
}

export function getZonedDateParts(
    date: Date,
    timeZone: string,
): ZonedDateParts {
    const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    })

    const parts = formatter.formatToParts(date)
    const lookup = new Map<string, string>()
    for (const part of parts) {
        if (part.type !== "literal") {
            lookup.set(part.type, part.value)
        }
    }

    const weekdayRaw = lookup.get("weekday") ?? "Monday"
    const weekday = WEEKDAY_MAP[weekdayRaw] ?? "monday"
    const hour = Number(lookup.get("hour") ?? 0)
    const minute = Number(lookup.get("minute") ?? 0)

    return {
        year: Number(lookup.get("year")),
        month: Number(lookup.get("month")),
        day: Number(lookup.get("day")),
        weekday,
        minutesFromMidnight: hour * 60 + minute,
    }
}

export function addCalendarDays(
    parts: Pick<ZonedDateParts, "year" | "month" | "day">,
    deltaDays: number,
): Omit<ZonedDateParts, "minutesFromMidnight"> {
    const utcDate = new Date(
        Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays),
    )
    return {
        year: utcDate.getUTCFullYear(),
        month: utcDate.getUTCMonth() + 1,
        day: utcDate.getUTCDate(),
        weekday: UTC_DAY_TO_WEEKDAY[utcDate.getUTCDay()],
    }
}

/**
 * Anonymous Gregorian Easter algorithm (valid for Gregorian calendar years).
 */
export function getEasterSunday(year: number): {
    year: number
    month: number
    day: number
} {
    const a = year % 19
    const b = Math.floor(year / 100)
    const c = year % 100
    const d = Math.floor(b / 4)
    const e = b % 4
    const f = Math.floor((b + 8) / 25)
    const g = Math.floor((b - f + 1) / 3)
    const h = (19 * a + b - d - g + 15) % 30
    const i = Math.floor(c / 4)
    const k = c % 4
    const l = (32 + 2 * e + 2 * i - h - k) % 7
    const m = Math.floor((a + 11 * h + 22 * l) / 451)
    const month = Math.floor((h + l - 7 * m + 114) / 31)
    const day = ((h + l - 7 * m + 114) % 31) + 1

    return { year, month, day }
}

/**
 * Lent runs from Ash Wednesday (Easter - 46 days) through Holy Thursday (Easter - 3 days).
 */
export function isLentDate(year: number, month: number, day: number): boolean {
    const easter = getEasterSunday(year)
    const easterMs = Date.UTC(easter.year, easter.month - 1, easter.day)
    const dayMs = Date.UTC(year, month - 1, day)
    const oneDayMs = 86_400_000

    const ashWednesdayMs = easterMs - 46 * oneDayMs
    const holyThursdayMs = easterMs - 3 * oneDayMs

    return dayMs >= ashWednesdayMs && dayMs <= holyThursdayMs
}

export function isPolishSummerHoliday(month: number): boolean {
    return month === 7 || month === 8
}

export function matchesRecurrence(
    recurrence: Recurrence,
    dayOfMonth: number,
): boolean {
    if (recurrence === "weekly") return true
    const occurrenceInMonth = Math.ceil(dayOfMonth / 7)
    switch (recurrence) {
        case "first_of_month":
            return occurrenceInMonth === 1
        case "second_of_month":
            return occurrenceInMonth === 2
        case "third_of_month":
            return occurrenceInMonth === 3
        case "fourth_of_month":
            return occurrenceInMonth === 4
    }
}

export function isSessionApplicableOnDate(
    session: AdorationSession,
    context: {
        dayOfMonth: number
        isLent: boolean
        isHolidays: boolean
    },
): boolean {
    if (!matchesRecurrence(session.recurrence, context.dayOfMonth)) {
        return false
    }

    for (const condition of session.conditions) {
        if (condition === "only_lent" && !context.isLent) return false
        if (condition === "exclude_lent" && context.isLent) return false
        if (condition === "exclude_holidays" && context.isHolidays) return false
    }

    return true
}

export function isPerpetualAdoration(church: Church): boolean {
    if (church.schedule.length !== 7) return false
    const byDay = new Map(church.schedule.map((d) => [d.day, d.sessions]))

    return DAYS_OF_WEEK.every((day) => {
        const sessions = byDay.get(day)
        if (!sessions) return false
        return sessions.some(
            (s) =>
                s.start === "00:00" &&
                s.end === "24:00" &&
                s.recurrence === "weekly" &&
                s.conditions.length === 0,
        )
    })
}

export function getSessionsForWeekday(
    church: Church,
    weekday: DayOfWeek,
): AdorationSession[] {
    return church.schedule.find((d) => d.day === weekday)?.sessions ?? []
}

function hasSessionStartingAtMidnight(
    church: Church,
    dayIndex: number,
    context: { dayOfMonth: number; isLent: boolean; isHolidays: boolean },
): boolean {
    const nextWeekday = DAYS_OF_WEEK[(dayIndex + 1) % 7]
    const nextSessions = getSessionsForWeekday(church, nextWeekday)
    return nextSessions.some(
        (s) => s.start === "00:00" && isSessionApplicableOnDate(s, context),
    )
}

function hasSessionEndingAtMidnight(
    church: Church,
    dayIndex: number,
    context: { dayOfMonth: number; isLent: boolean; isHolidays: boolean },
): boolean {
    const prevWeekday = DAYS_OF_WEEK[(dayIndex + 6) % 7]
    const prevSessions = getSessionsForWeekday(church, prevWeekday)
    return prevSessions.some(
        (s) => s.end === "24:00" && isSessionApplicableOnDate(s, context),
    )
}

export function evaluateChurchForDate(
    church: Church,
    referenceDate: Date = new Date(),
    options: { dayOffset?: 0 | 1 } = {},
): EvaluatedChurchDay {
    const dayOffset = options.dayOffset ?? 0
    const nowParts = getZonedDateParts(referenceDate, church.timezone)
    const targetCalendar =
        dayOffset === 0 ? nowParts : addCalendarDays(nowParts, dayOffset)

    const targetParts: ZonedDateParts = {
        ...targetCalendar,
        minutesFromMidnight: dayOffset === 0 ? nowParts.minutesFromMidnight : 0,
    }

    const isLent = isLentDate(
        targetParts.year,
        targetParts.month,
        targetParts.day,
    )
    const isHolidays = isPolishSummerHoliday(targetParts.month)
    const isSuspended = church.availability.status === "suspended"
    const isPerpetual = isPerpetualAdoration(church)

    const dayIndex = DAYS_OF_WEEK.indexOf(targetParts.weekday)
    const rawSessions = getSessionsForWeekday(church, targetParts.weekday)
    const applicableSessions = rawSessions.filter((session) =>
        isSessionApplicableOnDate(session, {
            dayOfMonth: targetParts.day,
            isLent,
            isHolidays,
        }),
    )

    const nextCal = addCalendarDays(targetParts, 1)
    const prevCal = addCalendarDays(targetParts, -1)
    const nextContext = {
        dayOfMonth: nextCal.day,
        isLent: isLentDate(nextCal.year, nextCal.month, nextCal.day),
        isHolidays: isPolishSummerHoliday(nextCal.month),
    }
    const prevContext = {
        dayOfMonth: prevCal.day,
        isLent: isLentDate(prevCal.year, prevCal.month, prevCal.day),
        isHolidays: isPolishSummerHoliday(prevCal.month),
    }

    const evaluatedSessions: EvaluatedSession[] = applicableSessions.map(
        (session) => {
            const startMin = timeToMinutes(session.start)
            const endMin = timeToMinutes(session.end)
            const continuesPastMidnight =
                !isPerpetual &&
                session.end === "24:00" &&
                hasSessionStartingAtMidnight(church, dayIndex, nextContext)
            const continuedFromMidnight =
                !isPerpetual &&
                session.start === "00:00" &&
                hasSessionEndingAtMidnight(church, dayIndex, prevContext)

            if (dayOffset > 0) {
                return {
                    session,
                    status: "upcoming",
                    minutesUntilStart: null,
                    continuesPastMidnight,
                    continuedFromMidnight,
                }
            }

            const nowMin = targetParts.minutesFromMidnight
            if (nowMin >= startMin && nowMin < endMin) {
                return {
                    session,
                    status: "active_now",
                    minutesUntilStart: null,
                    continuesPastMidnight,
                    continuedFromMidnight,
                }
            }
            if (nowMin < startMin) {
                return {
                    session,
                    status: "upcoming",
                    minutesUntilStart: startMin - nowMin,
                    continuesPastMidnight,
                    continuedFromMidnight,
                }
            }
            return {
                session,
                status: "ended",
                minutesUntilStart: null,
                continuesPastMidnight,
                continuedFromMidnight,
            }
        },
    )

    let overallStatus: ChurchDayStatus = "none"
    if (isSuspended) {
        overallStatus = "suspended"
    } else if (evaluatedSessions.some((s) => s.status === "active_now")) {
        overallStatus = "active_now"
    } else if (evaluatedSessions.some((s) => s.status === "upcoming")) {
        overallStatus = "upcoming"
    } else if (evaluatedSessions.length > 0) {
        overallStatus = "ended"
    }

    return {
        date: targetParts,
        isSuspended,
        isPerpetual,
        overallStatus,
        sessions: evaluatedSessions,
    }
}
