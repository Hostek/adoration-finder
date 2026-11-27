<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project Overview: Adoration Finder (Znajdź Adorację)

Web application for finding Eucharistic Adoration schedules in churches (currently focused on Poland: Lublin, Płock, Nowy Sącz, designed to scale to more cities and countries).

## Tech Stack & Config

- **Framework:** Next.js `16.4.6` (App Router)
  - `cacheComponents: true`
  - `partialPrefetching: true`
  - `reactCompiler: true`
- **UI:** React `19.3.0`, Tailwind CSS v4 (`@tailwindcss/turbopack`), TypeScript (`strict: true`)
- **Planned / Preferred Libraries:**
  - `zod` — runtime validation and single source of truth for TS types (`ChurchSchema`)
  - `next-intl` — internationalization (`pl`, `en`)
  - `lucide-react` — icons
  - `maplibre-gl` (or `leaflet`) with free dark OSM/Carto tiles — interactive map (must be dynamically imported with `ssr: false`)

## Critical Next.js 16 Rules

1. **Always check `node_modules/next/dist/docs/`** before implementing Next.js APIs (routing, caching, `proxy.ts`, `root-params`, metadata).
2. **`proxy.ts` instead of `middleware.ts`:** Next.js 16 replaces `middleware.ts` with `src/proxy.ts`.
3. **`cacheComponents: true` rules:**
   - Do **NOT** use legacy segment configs (`export const dynamic`, `export const revalidate`, `export const dynamicParams`).
   - Mark filesystem/data-reading functions with `"use cache"` and `cacheLife(...)` where appropriate.
   - Use `generateStaticParams` for `[locale]`, `[city]`, and `[id]` routes.
   - Wrap runtime/request-dependent UI in `<Suspense>` boundaries.
4. **React Compiler is enabled:** Do not clutter code with manual `useMemo` / `useCallback` unless solving a specific measured issue.

## Data Architecture (`data/`)

- **Format:** Static JSON files, **1 church = 1 file** at `data/<country>/<city-slug>/<church_id>.json`.
- **Current datasets:** `data/poland/{lublin,nowy-sacz,plock}/*.json` (93 churches total).
- **No generated manifests or Python build scripts:** Do NOT add `manifest.json` or TS barrel `index.ts` generators. Server-side loaders in `src/lib/data/churches.ts` read `data/` directly using Node `fs` (cached via `"use cache"`).
- **Schema invariants:**
  - Filename stem MUST match `"id"` inside the JSON.
  - `schedule_status`: `"available"` | `"unverified"` | `"none"`. Empty `schedule: []` from unverified parishes must be treated as `"unverified"`, not `"none"`.
  - `availability`: `{ status: "active" | "suspended" | "limited", reason, note, until }` for temporary disruptions (e.g., church renovation).
  - `last_verified_at`: `"YYYY-MM-DD" | null`.
  - `schedule`: array of `{ day, sessions: [{ start, end, recurrence, conditions, location_note? }] }`.
    - `recurrence`: `"weekly" | "first_of_month" | "second_of_month" | "third_of_month" | "fourth_of_month"`.
    - `conditions`: array of `"only_lent" | "exclude_lent" | "exclude_holidays"`.
    - `location_note`: optional `{ pl?: string, en?: string }`.
- Note: `migrate_to_json.py` in the project root is a one-off legacy migration script; do not wire Python into `package.json` build/dev scripts.

## Target Directory Structure

```text
data/<country>/<city-slug>/<church_id>.json
messages/{pl,en}.json
scripts/validate-data.ts        # Validates all JSONs against Zod schema
src/
  proxy.ts                      # Locale detection & redirect (/ -> /pl or /en)
  i18n/                         # next-intl routing & request config
  lib/
    schemas/church.ts           # Zod schema & inferred TS types
    data/churches.ts            # Cached fs data loaders ("use cache")
    domain/schedule.ts          # Timezone-aware evaluation (now/today, recurrence, Lent)
    domain/geo.ts               # Haversine distance & sorting
    domain/slugs.ts             # Slug helpers & external map URLs
  app/[locale]/
    layout.tsx                  # Root locale layout (<html lang={locale}>, Geist, dark theme)
    page.tsx                    # Home: city search + city chips + nearest CTA
    city/[city]/page.tsx        # City view: filters + list/map + unverified section
    c/[id]/page.tsx             # Church detail: availability alert, actions, weekly schedule, report CTA
  components/                   # Grouped by domain (layout/, city/, church/, map/, ui/)
```

## Internationalization (i18n)

- Supported locales: `pl`, `en` (`pl` default for Polish browser locale / Polish cities fallback, `en` otherwise).
- Keep ALL UI strings in `messages/pl.json` and `messages/en.json`. Never hardcode user-facing copy in TSX components.
- Never pollute `messages/*.json` with church-specific chapel names — those live in `location_note` inside each church's JSON.
- Universal recurrence and condition enums (`first_of_month`, `only_lent`, etc.) are translated via `messages/*.json`.

## Domain Logic Rules (`src/lib/domain/`)

- **Timezone correctness:** Always evaluate "now" and "today" in the church's `timezone` (e.g. `Europe/Warsaw`) using `Intl.DateTimeFormat`, never raw server UTC or naive browser timezone assumptions.
- **Calendar accuracy:**
  - Monthly recurrences (`first_of_month`..`fourth_of_month`) must be checked against the actual date (`Math.ceil(dayOfMonth / 7)`).
  - `only_lent` / `exclude_lent` must be computed dynamically via Easter computus (Ash Wednesday = Easter − 46 days, Holy Thursday = Easter − 3 days).
- **Suspended churches:** If `availability.status === "suspended"`, surface the `availability.note` prominently and exclude the church from "Active now" results.
- **24/7 & overnight sessions:** `00:00`–`24:00` across all 7 days should be highlighted as perpetual adoration.

## UI & UX Guidelines

- **Mobile-first & Dark theme by default:**
  - Design for 375px+ screens first (one-handed thumb navigation, compact header, horizontally scrollable filter pills).
  - Palette: deep warm graphite background (`#0B0D11`), elevated cards (`#13161D`), subtle `border-white/[0.07]`, warm amber/gold primary accent, emerald dot/badge for "Active now", coral/red only for suspended/unavailable alerts.
  - Use `tabular-nums` for all time ranges (`08:00 – 18:00`).
- **City page behavior:**
  - Show results immediately on load (default to **Today**, highlighting active-now sessions and dimming ended ones) — never show an empty state waiting for a dropdown selection.
  - Toggle `List | Map` on mobile; split view (`lg:`) on desktop.
  - Keep filter state shareable via URL `searchParams` where practical.
  - One-tap GPS sorting ("Near me") without a bulky manual lat/lng form on screen.
  - Group `unverified` churches in a separate collapsible section at the bottom with a prompt to contribute hours.
- **Church detail page:**
  - Quick mobile actions: **Navigate** (Google/Apple Maps link) and **Parish Website** (when `website !== null`).
  - Highlight today's row in the weekly schedule.
  - Include verification timestamp (`last_verified_at`) and a clear **Report change / renovation** CTA (pre-filled GitHub Issue link initially; `/api/report` route later).

## Code Style & Verification

- Keep Server Components as the default; mark `'use client'` only on leaf interactive components.
- Avoid `any` and type assertions (`as`) where Zod inference or proper narrowing can be used.
- Run `npm run lint` and `npm run build` (plus data validation once `scripts/validate-data.ts` exists) after structural changes.
