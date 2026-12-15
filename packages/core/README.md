# @checkzy/core

Domain types, use cases and **ports** (interfaces). No framework, Capacitor,
Drizzle or pdfjs imports, enforced by dependency-cruiser (`pnpm check:arch`).
Money is always integer cents (`Money`).

- `domain/calendar.ts`: calendar-date maths on `IsoDate` (no time zones; `localIsoDate` reads the phone's date).
- `domain/sa-public-holidays.ts`: South African public holidays (Public Holidays Act 36 of 1994, with the
  Sunday-to-Monday rule; Easter by computus). One-off presidential declarations are not included.
- `domain/payday.ts`: `PaydayRule` (a set day 1-31, clamped to short months, or the last working day)
  and `cycleFor(rule, today)`.
- `use-cases/app-settings.ts`: payday and onboarding state over the `SettingsRepository` port.
