import type { AppLocale } from "@/i18n/routing"
import type { Church, LocalizedText } from "@/lib/schemas/church"

const GITHUB_REPO_URL = "https://github.com/Hostek/adoration-finder"

export function getLocalizedText(
    text: LocalizedText | null | undefined,
    locale: AppLocale,
): string | null {
    if (!text) return null
    return text[locale] ?? text.pl ?? text.en ?? null
}

export function formatShortAddress(address: string, city: string): string {
    const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const suffixPattern = new RegExp(
        `,?\\s*(?:\\d{2}-\\d{3}\\s+)?${escapedCity}$`,
        "i",
    )
    const stripped = address.replace(suffixPattern, "").trim()
    return stripped.length > 0 ? stripped : address
}

export function getGithubEditUrl(
    countrySlug: string,
    citySlug: string,
    churchId: string,
): string {
    return `${GITHUB_REPO_URL}/blob/main/data/${countrySlug}/${citySlug}/${churchId}.json`
}

export function getGithubReportIssueUrl(
    church: Church,
    countrySlug: string,
    citySlug: string,
): string {
    const title = `[Aktualizacja] ${church.name} (${church.city})`
    const filePath = `data/${countrySlug}/${citySlug}/${church.id}.json`
    const body = [
        `**Kościół / Church:** ${church.name}`,
        `**Miasto / City:** ${church.city}`,
        `**ID:** \`${church.id}\``,
        `**Plik / File:** \`${filePath}\``,
        "",
        "**Co należy zmienić? / What needs updating?**",
        "- [ ] Zmiana godzin adoracji / Schedule change",
        "- [ ] Tymczasowe odwołanie (np. remont) / Temporary suspension",
        "- [ ] Dodanie godzin (brak danych) / Add missing hours",
        "- [ ] Błędny adres lub lokalizacja / Wrong address or pin",
        "",
        "**Szczegóły / Details:**",
        "...",
    ].join("\n")

    const params = new URLSearchParams({ title, body })
    return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`
}
