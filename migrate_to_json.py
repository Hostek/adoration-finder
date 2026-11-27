#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

DAY_ORDER = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}

RECURRENCE_NOTES: dict[str, str] = {
    "schedule.notes.firstMonday": "first_of_month",
    "schedule.notes.secondMonday": "second_of_month",
    "schedule.notes.thirdMonday": "third_of_month",
    "schedule.notes.fourthMonday": "fourth_of_month",
    "schedule.notes.firstTuesday": "first_of_month",
    "schedule.notes.secondTuesday": "second_of_month",
    "schedule.notes.thirdTuesday": "third_of_month",
    "schedule.notes.fourthTuesday": "fourth_of_month",
    "schedule.notes.the_fourth_Tuesday_of_the_month": "fourth_of_month",
    "schedule.notes.firstWednesday": "first_of_month",
    "schedule.notes.secondWednesday": "second_of_month",
    "schedule.notes.thirdWednesday": "third_of_month",
    "schedule.notes.fourthWednesday": "fourth_of_month",
    "schedule.notes.firstThursday": "first_of_month",
    "schedule.notes.secondThursday": "second_of_month",
    "schedule.notes.thirdThursday": "third_of_month",
    "schedule.notes.fourthThursday": "fourth_of_month",
    "schedule.notes.firstFriday": "first_of_month",
    "schedule.notes.secondFriday": "second_of_month",
    "schedule.notes.thirdFriday": "third_of_month",
    "schedule.notes.fourthFriday": "fourth_of_month",
    "schedule.notes.firstSaturday": "first_of_month",
    "schedule.notes.secondSaturday": "second_of_month",
    "schedule.notes.thirdSaturday": "third_of_month",
    "schedule.notes.fourthSaturday": "fourth_of_month",
    "schedule.notes.firstSunday": "first_of_month",
    "schedule.notes.secondSunday": "second_of_month",
    "schedule.notes.thirdSunday": "third_of_month",
    "schedule.notes.fourthSunday": "fourth_of_month",
}

CONDITION_NOTES: dict[str, str] = {
    "schedule.notes.Does_not_take_place_during_Lent": "exclude_lent",
    "schedule.notes.only_during_Lent": "only_lent",
    "schedule.notes.holiday": "exclude_holidays",
}

LOCATION_NOTES: dict[str, dict[str, str]] = {
    "schedule.notes.Adoration_in_St_Anthony_s_Chapel": {
        "pl": "Adoracja w kaplicy św. Antoniego",
        "en": "Adoration in St. Anthony's Chapel",
    },
    "schedule.notes.Adoration_in_the_Chapel_of_Divine_Mercy": {
        "pl": "Adoracja w kaplicy Miłosierdzia Bożego",
        "en": "Adoration in the Chapel of Divine Mercy",
    },
    "schedule.notes.Adoration_in_the_Chapel_of_Blessed_Fr_Jerzy_Popieluszko": {
        "pl": "Adoracja w Kaplicy bł. ks. Jerzego Popiełuszki",
        "en": "Adoration in the Chapel of Blessed Fr. Jerzy Popiełuszko",
    },
    "schedule.notes.Adoration_in_St_Stanislaus_Chapel": {
        "pl": "Adoracja w kaplicy św. Stanisława",
        "en": "Adoration in the Chapel of St. Stanislaus",
    },
}


def normalize_slug(value: str) -> str:
    value = value.lower().replace("ł", "l")
    value = unicodedata.normalize("NFD", value)
    value = re.sub(r"[\u0300-\u036f]", "", value)
    value = re.sub(r"[()]", "", value)
    value = re.sub(r"\s+", "-", value)
    value = re.sub(r"[^a-z0-9-]", "", value)
    return value.strip("-")


def ts_object_to_json_dict(ts_content: str) -> dict[str, Any]:
    """Konwertuje eksportowany obiekt TS na słownik Pythona bez zewnętrznych zależności."""
    match = re.search(
        r"export\s+const\s+\w+(?:\s*:\s*[^=]+)?\s*=\s*\{",
        ts_content,
    )
    if not match:
        raise ValueError("Nie znaleziono 'export const ... = {' w pliku.")

    src = ts_content[match.end() - 1 :]
    tokens: list[tuple[str, str]] = []  # (typ, wartość)
    i = 0
    n = len(src)

    while i < n:
        ch = src[i]

        # Białe znaki
        if ch.isspace():
            start = i
            while i < n and src[i].isspace():
                i += 1
            tokens.append(("ws", src[start:i]))
            continue

        # Komentarz jednoliniowy //
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            i += 2
            while i < n and src[i] != "\n":
                i += 1
            continue

        # Komentarz blokowy /* ... */
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            end = src.find("*/", i + 2)
            i = n if end == -1 else end + 2
            continue

        # String w '...' lub "..."
        if ch in ("'", '"'):
            quote = ch
            i += 1
            chars: list[str] = []
            while i < n:
                c = src[i]
                if c == "\\":
                    if i + 1 >= n:
                        raise ValueError("Niedomknięty escape w stringu.")
                    nxt = src[i + 1]
                    escape_map = {
                        "n": "\n",
                        "r": "\r",
                        "t": "\t",
                        "\\": "\\",
                        "'": "'",
                        '"': '"',
                    }
                    chars.append(escape_map.get(nxt, nxt))
                    i += 2
                elif c == quote:
                    i += 1
                    break
                else:
                    chars.append(c)
                    i += 1
            tokens.append(("str", json.dumps("".join(chars), ensure_ascii=False)))
            continue

        # Identyfikator (klucz obiektu lub true/false/null)
        if ch.isalpha() or ch in ("_", "$"):
            start = i
            while i < n and (src[i].isalnum() or src[i] in ("_", "$")):
                i += 1
            ident = src[start:i]

            # Sprawdź, czy po identyfikatorze (ignorując spacje) jest ':'
            j = i
            while j < n and src[j].isspace():
                j += 1
            if j < n and src[j] == ":":
                tokens.append(("key", json.dumps(ident, ensure_ascii=False)))
            else:
                tokens.append(("lit", ident))
            continue

        # Liczby (w tym ujemne)
        if ch.isdigit() or (ch == "-" and i + 1 < n and src[i + 1].isdigit()):
            start = i
            if ch == "-":
                i += 1
            while i < n and (src[i].isdigit() or src[i] in (".", "e", "E", "+", "-")):
                i += 1
            tokens.append(("num", src[start:i]))
            continue

        # Zamknięcie obiektu/tablicy — usuń ewentualny trailing comma
        if ch in ("}", "]"):
            k = len(tokens) - 1
            while k >= 0 and tokens[k][0] == "ws":
                k -= 1
            if k >= 0 and tokens[k] == ("punct", ","):
                tokens.pop(k)
            tokens.append(("punct", ch))
            i += 1
            continue

        # Inne znaki interpunkcyjne ({, [, :, ,)
        if ch in ("{", "[", ":", ","):
            tokens.append(("punct", ch))
            i += 1
            continue

        # Średnik po obiekcie kończy parsowanie
        if ch == ";":
            break

        raise ValueError(f"Nieoczekiwany znak '{ch}' na pozycji {i}")

    json_str = "".join(val for _, val in tokens)
    return json.loads(json_str)


def normalize_website(url: str | None) -> str | None:
    if not url:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    if not cleaned.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"
    return cleaned


def transform_session(raw_session: dict[str, Any], church_id: str) -> dict[str, Any]:
    raw_notes = raw_session.get("notes")
    note_list: list[str]
    if raw_notes is None:
        note_list = []
    elif isinstance(raw_notes, str):
        note_list = [raw_notes]
    else:
        note_list = list(raw_notes)

    recurrence = "weekly"
    conditions: list[str] = []
    location_note: dict[str, str] | None = None

    for note in note_list:
        if note in RECURRENCE_NOTES:
            recurrence = RECURRENCE_NOTES[note]
        elif note in CONDITION_NOTES:
            cond = CONDITION_NOTES[note]
            if cond not in conditions:
                conditions.append(cond)
        elif note in LOCATION_NOTES:
            location_note = LOCATION_NOTES[note]
        else:
            raise ValueError(f"[{church_id}] Nieznany klucz notatki: '{note}'")

    session: dict[str, Any] = {
        "start": raw_session["start_time"],
        "end": raw_session["end_time"],
        "recurrence": recurrence,
        "conditions": conditions,
    }
    if location_note is not None:
        session["location_note"] = location_note

    return session


def transform_schedule(
    raw_schedule: list[dict[str, Any]], church_id: str
) -> list[dict[str, Any]]:
    grouped: dict[str, list[dict[str, Any]]] = {}

    for day_entry in raw_schedule:
        day = day_entry["day"]
        sessions = [
            transform_session(s, church_id) for s in day_entry.get("sessions", [])
        ]
        if not sessions:
            continue
        grouped.setdefault(day, []).extend(sessions)

    result = []
    for day in sorted(grouped.keys(), key=lambda d: DAY_ORDER.get(d, 99)):
        sessions = sorted(grouped[day], key=lambda s: (s["start"], s["end"]))
        result.append({"day": day, "sessions": sessions})

    return result


def transform_church(church_id: str, raw: dict[str, Any]) -> dict[str, Any]:
    schedule = transform_schedule(raw.get("adoration_schedule", []), church_id)

    return {
        "id": church_id,
        "name": raw["name"].strip(),
        "city": raw["location"].strip(),
        "country": raw["country"].strip(),
        "address": raw["address"].strip(),
        "website": normalize_website(raw.get("website")),
        "coordinates": {
            "lat": raw["latitude"],
            "lng": raw["longitude"],
        },
        "timezone": raw["timezone"],
        "schedule_status": "available" if schedule else "unverified",
        "availability": {
            "status": "active",
            "reason": None,
            "note": None,
            "until": None,
        },
        "last_verified_at": None,
        "schedule": schedule,
    }


def migrate(input_dir: Path, output_dir: Path) -> None:
    if not input_dir.is_dir():
        raise SystemExit(f"Katalog źródłowy nie istnieje: {input_dir}")

    ts_files = sorted(p for p in input_dir.rglob("*.ts") if p.name != "index.ts")
    if not ts_files:
        raise SystemExit(f"Nie znaleziono plików .ts w: {input_dir}")

    total = 0
    available_count = 0
    unverified_count = 0
    cities: set[str] = set()

    for ts_file in ts_files:
        # Oczekiwana ścieżka: .../<country>/<city>/<file>.ts
        rel_parts = ts_file.relative_to(input_dir).parts
        if len(rel_parts) < 3:
            print(f"⚠️ Pominięto nietypową ścieżkę: {ts_file}")
            continue

        country_dir = normalize_slug(rel_parts[0])
        city_dir = normalize_slug(rel_parts[1].replace("_", " "))

        content = ts_file.read_text(encoding="utf-8")
        parsed = ts_object_to_json_dict(content)

        if len(parsed) != 1:
            raise ValueError(
                f"Oczekiwano 1 kościoła w {ts_file}, znaleziono: {list(parsed.keys())}"
            )

        church_id, raw_church = next(iter(parsed.items()))
        transformed = transform_church(church_id, raw_church)

        out_path = output_dir / country_dir / city_dir / f"{church_id}.json"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(
            json.dumps(transformed, indent=4, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

        total += 1
        cities.add(transformed["city"])
        if transformed["schedule_status"] == "available":
            available_count += 1
        else:
            unverified_count += 1

    print(f"✅ Zmigrowano {total} kościołów z {len(cities)} miast ({sorted(cities)})")
    print(f"   • Z harmonogramem (available):   {available_count}")
    print(f"   • Bez harmonogramu (unverified): {unverified_count}")
    print(f"   • Wyjście: {output_dir}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Migruje dane kościołów z plików .ts do docelowych plików .json"
    )
    parser.add_argument(
        "input_dir",
        type=Path,
        help="Ścieżka do starego katalogu src/lib/adoration-schedules",
    )
    parser.add_argument(
        "output_dir",
        type=Path,
        default=Path("data"),
        nargs="?",
        help="Ścieżka docelowa (domyślnie ./data)",
    )
    args = parser.parse_args()
    migrate(args.input_dir, args.output_dir)


if __name__ == "__main__":
    main()
