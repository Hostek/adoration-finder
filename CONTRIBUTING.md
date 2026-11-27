# Contributing / Jak pomóc w rozwoju bazy

[🇵🇱 Wersja polska](#-jak-dodać-lub-zaktualizować-kościół-pl) · [🇬🇧 English version](#-how-to-add-or-update-a-church-en)

---

## 🇵🇱 Jak dodać lub zaktualizować kościół (PL)

Masz dwie drogi — wybierz wygodniejszą:

### Opcja A: Bez kodu (przez formularz)
Jeśli chcesz tylko zgłosić zmianę godzin, remont lub nowy kościół, po prostu **[utwórz zgłoszenie (Issue)](https://github.com/Hostek/adoration-finder/issues/new/choose)** i wpisz godziny własnymi słowami.

### Opcja B: Dodanie pliku JSON przez Pull Request (nawet w przeglądarce)

Każdy kościół to jeden plik `.json` w folderze:
```text
data/<kraj>/<miasto-slug>/<id_kosciola>.json
```
Przykład: `data/poland/lublin/archikatedra_lublin.json` lub nowe miasto `data/poland/krakow/mariacki_krakow.json`.

#### Krok 1: Jak zdobyć współrzędne (`lat`, `lng`)
1. Wejdź na [Google Maps](https://www.google.com/maps) i znajdź kościół.
2. Kliknij na budynek **prawym przyciskiem myszy**.
3. Kliknij pierwszy wiersz ze współrzędnymi (np. `51.24701, 22.56870`) — skopiują się do schowka.

#### Krok 2: Nazwa pliku i pole `id`
* Nazwa pliku bez `.json` **musi być identyczna** jak pole `"id"` w środku.
* Dozwolone są tylko małe litery `a-z`, cyfry `0-9` oraz podkreślnik `_` (bez polskich znaków i spacji), np. `fara_poznan.json` -> `"id": "fara_poznan"`.
* Folder miasta (`<miasto-slug>`) piszemy małymi literami bez polskich znaków, z myślnikami zamiast spacji (np. `nowy-sacz`, `zielona-gora`). Pole `"city"` w środku zawiera pełną polską nazwę (np. `"Nowy Sącz"`).

#### Krok 3: Szablon pliku JSON

Skopiuj poniższy szablon i uzupełnij dane:

```json
{
    "id": "przyklad_miasto",
    "name": "Parafia św. Przykładu w Mieście",
    "city": "Miasto",
    "country": "PL",
    "address": "ul. Przykładowa 1, 00-001 Miasto",
    "website": "https://parafia.pl/",
    "coordinates": {
        "lat": 51.24701,
        "lng": 22.5687
    },
    "timezone": "Europe/Warsaw",
    "schedule_status": "available",
    "availability": {
        "status": "active",
        "reason": null,
        "note": null,
        "until": null
    },
    "last_verified_at": "2026-11-27",
    "schedule": [
        {
            "day": "thursday",
            "sessions": [
                {
                    "start": "08:00",
                    "end": "18:00",
                    "recurrence": "weekly",
                    "conditions": []
                },
                {
                    "start": "18:30",
                    "end": "20:00",
                    "recurrence": "first_of_month",
                    "conditions": [],
                    "location_note": {
                        "pl": "Adoracja w kaplicy bocznej",
                        "en": "Adoration in the side chapel"
                    }
                }
            ]
        }
    ]
}
```

#### Najważniejsze zasady pól
* **`website`**: pełny adres z `https://` albo `http://`, lub `null` jeśli brak strony.
* **`schedule_status`**:
  * `"available"` — znamy godziny (`schedule` musi mieć co najmniej 1 dzień).
  * `"unverified"` — jeszcze nie znamy godzin (`schedule` musi być puste `[]`).
  * `"none"` — potwierdzono, że w tym kościele nie ma regularnej adoracji (`schedule` musi być puste `[]`).
* **`availability`** (tymczasowe przerwy, np. remont):
  * Normalnie `"status": "active"`, reszta `null`.
  * Przy remoncie: `"status": "suspended"`, `"reason": "renovation"`, `"note": { "pl": "Adoracja odwołana z powodu remontu" }`, `"until": "2026-12-20"` (lub `null` jeśli do odwołania).
* **`day`**: `"monday"`, `"tuesday"`, `"wednesday"`, `"thursday"`, `"friday"`, `"saturday"`, `"sunday"` (każdy dzień może wystąpić w `schedule` tylko raz).
* **`start` / `end`**: format `"HH:mm"`. Dla całodobowej lub kończącej się o północy użyj `"24:00"` jako `end` (np. `"00:00"` – `"24:00"`).
* **`recurrence`**: `"weekly"` (co tydzień) lub `"first_of_month"`, `"second_of_month"`, `"third_of_month"`, `"fourth_of_month"`.
* **`conditions`**: tablica (zazwyczaj `[]`), dozwolone wartości: `"only_lent"`, `"exclude_lent"`, `"exclude_holidays"`.

#### Krok 4: Wysłanie zmian
* **Przez przeglądarkę GitHub:** wejdź w odpowiedni folder `data/poland/...`, kliknij **Add file → Create new file**, wklej JSON i zatwierdź jako Pull Request. Automat na GitHubie od razu sprawdzi poprawność pliku.
* **Lokalnie:** uruchom `npm run validate:data`, aby upewnić się, że plik przechodzi walidację schematu Zod.

---

## 🇬🇧 How to add or update a church (EN)

You can contribute in two ways:

### Option A: No-code (via Issue)
**[Open an Issue](https://github.com/Hostek/adoration-finder/issues/new/choose)** to report schedule changes, temporary closures (renovations), or suggest a new parish.

### Option B: Pull Request with JSON

Each church is stored as a single `.json` file under:
```text
data/<country>/<city-slug>/<church_id>.json
```
Example: `data/poland/lublin/archikatedra_lublin.json`.

#### Rules & Conventions
1. **ID & filename:** Filename stem must exactly match `"id"` inside the JSON (`[a-z0-9_]+` only).
2. **City slug:** Lowercase ASCII with hyphens for spaces (e.g. `nowy-sacz`). Keep the properly accented display name in `"city"` (e.g. `"Nowy Sącz"`).
3. **Coordinates:** Right-click the church building on Google Maps to copy `lat` and `lng`.
4. **Schedule statuses:**
   - `"available"` — non-empty `schedule`
   - `"unverified"` — hours not yet checked (`schedule: []`)
   - `"none"` — confirmed no regular adoration (`schedule: []`)
5. **Temporary disruptions:** Set `availability.status` to `"suspended"` (or `"limited"`) and provide a `note` and optional `until` (`YYYY-MM-DD`).
6. **Time format:** `"HH:mm"` (`"00:00"`–`"23:59"` for `start`, `"00:01"`–`"24:00"` for `end`, `end > start`). Every weekday may appear at most once in `schedule`.
7. **Recurrence & conditions:**
   - `recurrence`: `"weekly" | "first_of_month" | "second_of_month" | "third_of_month" | "fourth_of_month"`
   - `conditions`: subset of `["only_lent", "exclude_lent", "exclude_holidays"]`

Before opening a PR locally, run:
```bash
npm run validate:data
npm test
npm run lint
npm run build
```