import fs from "node:fs/promises"
import path from "node:path"
import { ChurchSchema } from "../src/lib/schemas/church"

const DATA_ROOT = path.join(process.cwd(), "data")

async function collectJsonFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    const files: string[] = []

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
            files.push(...(await collectJsonFiles(fullPath)))
        } else if (entry.isFile() && entry.name.endsWith(".json")) {
            files.push(fullPath)
        }
    }

    return files.sort()
}

async function main(): Promise<void> {
    const jsonFiles = await collectJsonFiles(DATA_ROOT)

    if (jsonFiles.length === 0) {
        console.error(`❌ No JSON files found in ${DATA_ROOT}`)
        process.exit(1)
    }

    const errors: string[] = []
    const seenIds = new Map<string, string>()
    const cities = new Set<string>()
    let availableCount = 0
    let unverifiedCount = 0
    let noneCount = 0

    for (const filePath of jsonFiles) {
        const relPath = path.relative(process.cwd(), filePath)
        const expectedId = path.basename(filePath, ".json")

        let parsedJson: unknown
        try {
            const content = await fs.readFile(filePath, "utf-8")
            parsedJson = JSON.parse(content)
        } catch (err) {
            errors.push(`${relPath}: Invalid JSON (${String(err)})`)
            continue
        }

        const result = ChurchSchema.safeParse(parsedJson)
        if (!result.success) {
            const issues = result.error.issues
                .map(
                    (issue) =>
                        `${issue.path.join(".") || "<root>"}: ${issue.message}`,
                )
                .join("; ")
            errors.push(`${relPath}: ${issues}`)
            continue
        }

        const church = result.data
        if (church.id !== expectedId) {
            errors.push(
                `${relPath}: 'id' ('${church.id}') does not match filename ('${expectedId}.json')`,
            )
            continue
        }

        const existingPath = seenIds.get(church.id)
        if (existingPath) {
            errors.push(
                `${relPath}: Duplicate id '${church.id}' (already defined in ${existingPath})`,
            )
            continue
        }
        seenIds.set(church.id, relPath)
        cities.add(church.city)

        if (church.schedule_status === "available") availableCount += 1
        else if (church.schedule_status === "unverified") unverifiedCount += 1
        else noneCount += 1
    }

    if (errors.length > 0) {
        console.error(`❌ Validation failed with ${errors.length} error(s):\n`)
        for (const error of errors) {
            console.error(`  • ${error}`)
        }
        process.exit(1)
    }

    console.log(
        `✅ Validated ${jsonFiles.length} church files across ${cities.size} cities (${Array.from(cities).sort().join(", ")})`,
    )
    console.log(
        `   • available: ${availableCount} | unverified: ${unverifiedCount} | none: ${noneCount}`,
    )
}

main().catch((err) => {
    console.error("❌ Unexpected error during validation:", err)
    process.exit(1)
})
