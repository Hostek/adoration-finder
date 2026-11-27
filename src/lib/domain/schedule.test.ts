import { describe, it } from "node:test"
import assert from "node:assert/strict"
import type { Church } from "../schemas/church"
import {
    evaluateChurchForDate,
    getEasterSunday,
    isLentDate,
    isPerpetualAdoration,
    matchesRecurrence,
} from "./schedule"

function makeChurch(overrides: Partial<Church> = {}): Church {
    return {
        id: "test_church",
        name: "Kościół Testowy",
        city: "Lublin",
        country: "PL",
        address: "Testowa 1",
        website: null,
        coordinates: { lat: 51.24, lng: 22.56 },
        timezone: "Europe/Warsaw",
        schedule_status: "available",
        availability: {
            status: "active",
            reason: null,
            note: null,
            until: null,
        },
        last_verified_at: null,
        schedule: [],
        ...overrides,
    }
}

describe("Easter & Lent calculations", () => {
    it("computes Easter Sunday accurately for 2025, 2026, 2027", () => {
        assert.deepEqual(getEasterSunday(2025), {
            year: 2025,
            month: 4,
            day: 20,
        })
        assert.deepEqual(getEasterSunday(2026), {
            year: 2026,
            month: 4,
            day: 5,
        })
        assert.deepEqual(getEasterSunday(2027), {
            year: 2027,
            month: 3,
            day: 28,
        })
    })

    it("detects Lent boundaries in 2026 (Ash Wednesday Feb 18 .. Holy Thursday Apr 2)", () => {
        assert.equal(isLentDate(2026, 2, 17), false) // Tuesday before Ash Wed
        assert.equal(isLentDate(2026, 2, 18), true) // Ash Wednesday
        assert.equal(isLentDate(2026, 3, 15), true) // Mid-Lent
        assert.equal(isLentDate(2026, 4, 2), true) // Holy Thursday
        assert.equal(isLentDate(2026, 4, 5), false) // Easter Sunday
    })
})

describe("Monthly recurrence", () => {
    it("matches first..fourth occurrence in month", () => {
        assert.equal(matchesRecurrence("first_of_month", 1), true)
        assert.equal(matchesRecurrence("first_of_month", 7), true)
        assert.equal(matchesRecurrence("first_of_month", 8), false)

        assert.equal(matchesRecurrence("second_of_month", 8), true)
        assert.equal(matchesRecurrence("fourth_of_month", 24), true)
        assert.equal(matchesRecurrence("fourth_of_month", 29), false)
    })

    it("includes first-Friday session only on the 1st Friday of the month", () => {
        const church = makeChurch({
            schedule: [
                {
                    day: "friday",
                    sessions: [
                        {
                            start: "17:00",
                            end: "18:00",
                            recurrence: "first_of_month",
                            conditions: [],
                        },
                    ],
                },
            ],
        })

        // 2026-11-06 is the 1st Friday of November 2026 (16:00 CET = 15:00 UTC)
        const firstFriday = new Date("2026-11-06T15:00:00Z")
        const evalFirst = evaluateChurchForDate(church, firstFriday)
        assert.equal(evalFirst.sessions.length, 1)
        assert.equal(evalFirst.overallStatus, "upcoming")
        assert.equal(evalFirst.sessions[0].minutesUntilStart, 60)

        // 2026-11-13 is the 2nd Friday of November 2026
        const secondFriday = new Date("2026-11-13T15:00:00Z")
        const evalSecond = evaluateChurchForDate(church, secondFriday)
        assert.equal(evalSecond.sessions.length, 0)
        assert.equal(evalSecond.overallStatus, "none")
    })
})

describe("Lent & holiday conditions + timezone status", () => {
    it("respects only_lent and exclude_lent conditions", () => {
        const church = makeChurch({
            schedule: [
                {
                    day: "friday",
                    sessions: [
                        {
                            start: "16:00",
                            end: "17:00",
                            recurrence: "weekly",
                            conditions: ["exclude_lent"],
                        },
                        {
                            start: "18:30",
                            end: "20:00",
                            recurrence: "weekly",
                            conditions: ["only_lent"],
                        },
                    ],
                },
            ],
        })

        // 2026-03-06 is a Friday during Lent (17:45 CET = 16:45 UTC)
        const lentFriday = new Date("2026-03-06T16:45:00Z")
        const evalLent = evaluateChurchForDate(church, lentFriday)
        assert.equal(evalLent.sessions.length, 1)
        assert.equal(evalLent.sessions[0].session.start, "18:30")
        assert.equal(evalLent.overallStatus, "upcoming")

        // 2026-05-08 is a Friday outside Lent (16:30 CEST = 14:30 UTC)
        const ordinaryFriday = new Date("2026-05-08T14:30:00Z")
        const evalOrdinary = evaluateChurchForDate(church, ordinaryFriday)
        assert.equal(evalOrdinary.sessions.length, 1)
        assert.equal(evalOrdinary.sessions[0].session.start, "16:00")
        assert.equal(evalOrdinary.overallStatus, "active_now")
    })

    it("marks suspended churches as suspended even during scheduled hours", () => {
        const church = makeChurch({
            availability: {
                status: "suspended",
                reason: "renovation",
                note: { pl: "Remont kaplicy" },
                until: null,
            },
            schedule: [
                {
                    day: "friday",
                    sessions: [
                        {
                            start: "08:00",
                            end: "18:00",
                            recurrence: "weekly",
                            conditions: [],
                        },
                    ],
                },
            ],
        })

        const fridayNoon = new Date("2026-11-27T11:00:00Z")
        const res = evaluateChurchForDate(church, fridayNoon)
        assert.equal(res.isSuspended, true)
        assert.equal(res.overallStatus, "suspended")
    })
})

describe("Perpetual 24/7 & overnight continuity", () => {
    it("detects 24/7 perpetual adoration", () => {
        const church = makeChurch({
            schedule: [
                "monday",
                "tuesday",
                "wednesday",
                "thursday",
                "friday",
                "saturday",
                "sunday",
            ].map((day) => ({
                day: day as Church["schedule"][number]["day"],
                sessions: [
                    {
                        start: "00:00",
                        end: "24:00",
                        recurrence: "weekly",
                        conditions: [],
                    },
                ],
            })),
        })

        assert.equal(isPerpetualAdoration(church), true)
    })

    it("flags overnight split sessions across Thursday 24:00 -> Friday 00:00", () => {
        const church = makeChurch({
            schedule: [
                {
                    day: "thursday",
                    sessions: [
                        {
                            start: "18:30",
                            end: "24:00",
                            recurrence: "weekly",
                            conditions: [],
                        },
                    ],
                },
                {
                    day: "friday",
                    sessions: [
                        {
                            start: "00:00",
                            end: "07:00",
                            recurrence: "weekly",
                            conditions: [],
                        },
                    ],
                },
            ],
        })

        // Thursday 2026-11-26 22:00 CET = 21:00 UTC
        const thursdayNight = new Date("2026-11-26T21:00:00Z")
        const evalThu = evaluateChurchForDate(church, thursdayNight)
        assert.equal(evalThu.sessions[0].continuesPastMidnight, true)
        assert.equal(evalThu.sessions[0].continuedFromMidnight, false)

        // Friday 2026-11-27 02:00 CET = 01:00 UTC
        const fridayEarly = new Date("2026-11-27T01:00:00Z")
        const evalFri = evaluateChurchForDate(church, fridayEarly)
        assert.equal(evalFri.sessions[0].continuedFromMidnight, true)
        assert.equal(evalFri.sessions[0].continuesPastMidnight, false)
        assert.equal(evalFri.overallStatus, "active_now")
    })
})
