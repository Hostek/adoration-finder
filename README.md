# Adoration Finder (Znajdź Adorację)

A fast, mobile-first web application for finding Eucharistic Adoration schedules — showing where adoration is happening **right now**, **today**, or on any selected day of the week.

🌐 **Languages:** Polish (`pl`) and English (`en`)

## Features

- **Live schedule evaluation** in the parish timezone (`Europe/Warsaw`): *Active now*, *Upcoming*, *Ended*, and *Perpetual 24/7*.
- **Smart calendar rules:** supports monthly recurrences (1st–4th Friday/Thursday/etc.), Lent-only or Lent-excluded schedules (automatic Easter/Lent calculation), and summer holiday exclusions.
- **Temporary disruptions:** highlights renovations or temporary suspensions directly on city and church pages.
- **Mobile-first & GPS:** search cities without diacritics, filter by church/street, and sort by distance with one tap.
- **Git-based community data:** 1 church = 1 validated JSON file (`data/<country>/<city>/<id>.json`) — no external database required.

## Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents`, `reactCompiler`)
- **UI:** React 19, Tailwind CSS v4, Lucide Icons
- **i18n:** `next-intl` (`pl`, `en`)
- **Validation:** Zod

## Local Development

```bash
# Install dependencies
npm install

# Run dev server
npm run dev

# Validate all church JSON files
npm run validate:data

# Run domain logic tests (calendar, Lent, recurrence, overnight sessions)
npm test

# Run linter and production build
npm run lint
npm run build
```

## Contributing

Want to add a missing parish, a new city, or report a schedule update / renovation?

👉 See **[CONTRIBUTING.md](./CONTRIBUTING.md)** (available in **Polski** & **English**) or open an issue directly on GitHub.

## License

MIT