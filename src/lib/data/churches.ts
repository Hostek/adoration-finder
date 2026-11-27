import fs from "node:fs/promises"
import path from "node:path"
import { cacheLife } from "next/cache"
import { ChurchSchema, type Church } from "@/lib/schemas/church"

const DATA_ROOT = path.join(process.cwd(), "data")

export interface ChurchEntry {
    church: Church
    countrySlug: string
    citySlug: string
}

export interface CitySummary {
    countrySlug: string
    slug: string
    name: string
    totalChurches: number
    availableChurches: number
    unverifiedChurches: number
}

export interface ChurchIndexItem {
    id: string
    name: string
    city: string
    citySlug: string
    countrySlug: string
    address: string
    coordinates: Church["coordinates"]
    scheduleStatus: Church["schedule_status"]
    availabilityStatus: Church["availability"]["status"]
}

async function listSubdirectories(dirPath: string): Promise<string[]> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })
    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort((a, b) => a.localeCompare(b))
}

export async function getAllChurches(): Promise<ChurchEntry[]> {
    "use cache"
    cacheLife("max")

    const entries: ChurchEntry[] = []
    const countrySlugs = await listSubdirectories(DATA_ROOT)

    for (const countrySlug of countrySlugs) {
        const countryDir = path.join(DATA_ROOT, countrySlug)
        const citySlugs = await listSubdirectories(countryDir)

        for (const citySlug of citySlugs) {
            const cityDir = path.join(countryDir, citySlug)
            const files = await fs.readdir(cityDir, { withFileTypes: true })
            const jsonFiles = files
                .filter((f) => f.isFile() && f.name.endsWith(".json"))
                .sort((a, b) => a.name.localeCompare(b.name))

            for (const file of jsonFiles) {
                const filePath = path.join(cityDir, file.name)
                const raw = await fs.readFile(filePath, "utf-8")
                const parsed = ChurchSchema.parse(JSON.parse(raw))

                const expectedId = file.name.replace(/\.json$/, "")
                if (parsed.id !== expectedId) {
                    throw new Error(
                        `Church ID mismatch in ${filePath}: expected '${expectedId}', got '${parsed.id}'`,
                    )
                }

                entries.push({
                    church: parsed,
                    countrySlug,
                    citySlug,
                })
            }
        }
    }

    return entries
}

export async function getCities(): Promise<CitySummary[]> {
    "use cache"
    cacheLife("max")

    const all = await getAllChurches()
    const map = new Map<string, CitySummary>()

    for (const { church, countrySlug, citySlug } of all) {
        const key = `${countrySlug}/${citySlug}`
        const existing = map.get(key)

        if (!existing) {
            map.set(key, {
                countrySlug,
                slug: citySlug,
                name: church.city,
                totalChurches: 1,
                availableChurches:
                    church.schedule_status === "available" ? 1 : 0,
                unverifiedChurches:
                    church.schedule_status === "unverified" ? 1 : 0,
            })
        } else {
            existing.totalChurches += 1
            if (church.schedule_status === "available") {
                existing.availableChurches += 1
            } else if (church.schedule_status === "unverified") {
                existing.unverifiedChurches += 1
            }
        }
    }

    return Array.from(map.values()).sort((a, b) =>
        a.name.localeCompare(b.name, "pl"),
    )
}

export async function getChurchesByCity(
    citySlug: string,
    countrySlug = "poland",
): Promise<Church[] | null> {
    "use cache"
    cacheLife("max")

    const all = await getAllChurches()
    const filtered = all
        .filter(
            (entry) =>
                entry.countrySlug === countrySlug &&
                entry.citySlug === citySlug,
        )
        .map((entry) => entry.church)
        .sort((a, b) => a.name.localeCompare(b.name, "pl"))

    return filtered.length > 0 ? filtered : null
}

export async function getChurchById(id: string): Promise<ChurchEntry | null> {
    "use cache"
    cacheLife("max")

    const all = await getAllChurches()
    return all.find((entry) => entry.church.id === id) ?? null
}

export async function getAllChurchesIndex(): Promise<ChurchIndexItem[]> {
    "use cache"
    cacheLife("max")

    const all = await getAllChurches()
    return all.map(({ church, citySlug, countrySlug }) => ({
        id: church.id,
        name: church.name,
        city: church.city,
        citySlug,
        countrySlug,
        address: church.address,
        coordinates: church.coordinates,
        scheduleStatus: church.schedule_status,
        availabilityStatus: church.availability.status,
    }))
}
