import { z } from "zod"

export const DAYS_OF_WEEK = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
] as const

export const RECURRENCES = [
    "weekly",
    "first_of_month",
    "second_of_month",
    "third_of_month",
    "fourth_of_month",
] as const

export const CONDITIONS = [
    "only_lent",
    "exclude_lent",
    "exclude_holidays",
] as const

export const SCHEDULE_STATUSES = ["available", "unverified", "none"] as const

export const AVAILABILITY_STATUSES = ["active", "suspended", "limited"] as const

const START_TIME_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const END_TIME_REGEX = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

function toMinutes(time: string): number {
    const [hours, minutes] = time.split(":").map(Number)
    return hours * 60 + minutes
}

function isValidTimeZone(tz: string): boolean {
    try {
        Intl.DateTimeFormat(undefined, { timeZone: tz })
        return true
    } catch {
        return false
    }
}

export const LocalizedTextSchema = z
    .object({
        pl: z.string().trim().min(1).optional(),
        en: z.string().trim().min(1).optional(),
    })
    .refine((obj) => Boolean(obj.pl || obj.en), {
        error: "Localized text must define at least 'pl' or 'en'",
    })

export const SessionSchema = z
    .object({
        start: z
            .string()
            .regex(START_TIME_REGEX, { error: "Expected HH:mm (00:00–23:59)" }),
        end: z
            .string()
            .regex(END_TIME_REGEX, { error: "Expected HH:mm (00:01–24:00)" }),
        recurrence: z.enum(RECURRENCES),
        conditions: z.array(z.enum(CONDITIONS)),
        location_note: LocalizedTextSchema.optional(),
    })
    .refine((session) => toMinutes(session.end) > toMinutes(session.start), {
        error: "Session 'end' must be later than 'start'",
        path: ["end"],
    })

export const DayScheduleSchema = z.object({
    day: z.enum(DAYS_OF_WEEK),
    sessions: z.array(SessionSchema).min(1),
})

export const AvailabilitySchema = z.object({
    status: z.enum(AVAILABILITY_STATUSES),
    reason: z.string().trim().min(1).nullable(),
    note: LocalizedTextSchema.nullable(),
    until: z
        .string()
        .regex(ISO_DATE_REGEX, { error: "Expected YYYY-MM-DD" })
        .nullable(),
})

export const ChurchSchema = z
    .object({
        id: z
            .string()
            .trim()
            .min(1)
            .regex(/^[a-z0-9_]+$/, {
                error: "id may only contain lowercase letters, digits and underscores",
            }),
        name: z.string().trim().min(1),
        city: z.string().trim().min(1),
        country: z
            .string()
            .trim()
            .regex(/^[A-Z]{2}$/, { error: "Expected ISO 3166-1 alpha-2 code" }),
        address: z.string().trim().min(1),
        website: z.url({ protocol: /^https?$/ }).nullable(),
        coordinates: z.object({
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
        }),
        timezone: z.string().refine(isValidTimeZone, {
            error: "Invalid IANA timezone",
        }),
        schedule_status: z.enum(SCHEDULE_STATUSES),
        availability: AvailabilitySchema,
        last_verified_at: z
            .string()
            .regex(ISO_DATE_REGEX, { error: "Expected YYYY-MM-DD" })
            .nullable(),
        schedule: z.array(DayScheduleSchema),
    })
    .superRefine((church, ctx) => {
        const seenDays = new Set<string>()
        for (const dayEntry of church.schedule) {
            if (seenDays.has(dayEntry.day)) {
                ctx.addIssue({
                    code: "custom",
                    message: `Duplicate day entry in schedule: '${dayEntry.day}'`,
                    path: ["schedule"],
                })
            }
            seenDays.add(dayEntry.day)
        }

        if (
            church.schedule_status === "available" &&
            church.schedule.length === 0
        ) {
            ctx.addIssue({
                code: "custom",
                message:
                    "schedule_status is 'available' but schedule array is empty",
                path: ["schedule"],
            })
        }

        if (
            (church.schedule_status === "unverified" ||
                church.schedule_status === "none") &&
            church.schedule.length > 0
        ) {
            ctx.addIssue({
                code: "custom",
                message: `schedule_status is '${church.schedule_status}' so schedule must be empty`,
                path: ["schedule_status"],
            })
        }
    })

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number]
export type Recurrence = (typeof RECURRENCES)[number]
export type ScheduleCondition = (typeof CONDITIONS)[number]
export type ScheduleStatus = (typeof SCHEDULE_STATUSES)[number]
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number]
export type LocalizedText = z.infer<typeof LocalizedTextSchema>
export type AdorationSession = z.infer<typeof SessionSchema>
export type DaySchedule = z.infer<typeof DayScheduleSchema>
export type Availability = z.infer<typeof AvailabilitySchema>
export type Church = z.infer<typeof ChurchSchema>
