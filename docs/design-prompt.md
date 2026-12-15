# Checkzy: Claude Design prompt (v1 mobile app)

Paste everything below the line into Claude Design: a new Design from the
Artifacts tab, or `/design` in Claude Code. If you have a design system, attach
it first. If not, the prompt defines a starter brand.

---

Design the **v1 Android mobile app for Checkzy**, a personal-finance app for
South Africans. Produce one artboard per screen at **412 × 915 dp** (a typical
Android phone), using Android conventions: a top app bar, bottom navigation,
gesture navigation bar space, and touch targets of at least 48 dp. Make it a
clickable prototype that links the main flow.

## What Checkzy is

You import your **bank statement PDF**, starting with Capitec, and Checkzy shows
where your money went, finds **debit orders and subscriptions that are quietly
draining you**, and tracks spending **from payday to payday** (most South
Africans are paid around the 25th) instead of by calendar month.
**Everything is processed on the phone. No bank login, and nothing is
uploaded.** That privacy promise is a core part of the brand and should be felt
throughout the design.

**Audience:** South Africans aged 20 to 40, many on mid-range or budget Android
phones, who want to stop money leaking without learning "budgeting". The tone is
friendly, direct and a bit cheeky, never preachy and never banky.

## Brand direction

- **Feel:** a sharp, honest friend who checks your spending. Confident, warm and
  uncluttered. Avoid looking like a bank.
- **Colour:** primary **deep emerald** (#0F766E range) for trust and money.
  Accent **warm amber** (#F59E0B range) for "found something" moments
  (subscriptions found, savings). Semantic red only for real problems
  (increases, duplicates). Avoid Capitec's blue/red so it doesn't look like a
  bank app.
- **Type:** one clean sans (Inter or similar). Large, bold numbers for money
  amounts, which are the hero of most screens.
- **Currency format:** `R1 240.50`, with a space as the thousands separator and
  a dot for decimals. Negative amounts show a minus sign, not red text alone.
- Provide **light and dark mode** for the Home and Subscriptions screens, and
  light mode for everything else.
- Use simple rounded icons (one icon set throughout). Add a small amount of
  personality in empty states and success moments, such as a friendly
  magnifying-glass or "check" motif tied to the name.

## Navigation

Bottom navigation with 4 tabs: **Home · Transactions · Subscriptions ·
Settings**. Add a prominent **"Import statement"** action on Home (a FAB or a
primary button).

## Screens (v1)

### Onboarding (first run)
1. **Welcome:** "Check where your money goes." One line on what it does, plus a
   Get started button.
2. **Privacy promise:** "Your statements never leave your phone." Three short
   points: no bank login, processed on device, delete everything anytime.
   Include a simple diagram of phone → Checkzy → stays on phone.
3. **Set your payday:** day-of-month picker (default 25), plus an option for
   "last working day" and "it varies".
4. **First import prompt:** "Add your first Capitec statement" with a short
   3-step guide to downloading the PDF in the Capitec app (Transact → account →
   Statements → Download), plus "Choose PDF" and "Skip for now".

### Import
5. **Import (empty / picker):** choose a PDF, with supported banks shown
   (Capitec now; FNB, Absa, Standard Bank, Nedbank, TymeBank and Discovery
   marked "coming soon").
6. **Importing (progress):** reading statement, finding transactions,
   categorising, checking for subscriptions. Reassure the user: "Processing on
   your phone."
7. **Import result:** "Imported 214 transactions · 1 Oct to 31 Oct". A
   highlight card in amber: "We found **9 debit orders and subscriptions —
   R1 240/month**", with a "See them" button. Show a small note when some lines
   couldn't be read ("3 lines need your review").
8. **Import errors:** separate states for an unsupported file, a
   password-protected PDF (with a password field), and a duplicate statement
   that's already imported.

### Home (the payday-cycle dashboard)
9. **Home:**
   - Cycle header: "25 Nov → 24 Dec · **9 days to payday**".
   - A hero card with **safe to spend: R143/day**, plus income vs spent so far
     as a progress bar.
   - A **subscriptions callout** in amber: "R1 240/mo in debit orders · 2 went
     up".
   - Spending by category: a donut or horizontal bars, top 5 plus "Other".
   - Top merchants: Checkers, Uber Eats, Engen, Takealot, Woolworths.
   - **Bank fees card:** "Capitec fees this cycle: R27.50".
   - "vs last cycle" comparison chips (for example, Takeaways ▲ 38%).
   - A small **AI summary card** (marked v1.1, on-device): 3 plain-language
     bullets about this cycle.
10. **Home, empty state:** no statements yet. Friendly illustration plus Import.

### Transactions
11. **Transaction list:** grouped by date, with search, category filter chips,
    and an "Uncategorised (6)" chip. Each row shows the merchant (cleaned up,
    e.g. "Kwikspar Graaff-Reinet" from "POS PURCHASE KWIKSPAR GRAAF"), the
    category icon, the amount, and a subtle "recurring" badge where it applies.
12. **Transaction detail (bottom sheet):** the raw bank description, the
    cleaned-up merchant, category, date and amount. Include a "Change category"
    action and a toggle for **"Apply to all Kwikspar transactions"**. Also show
    a "Categorised by: rule / on-device AI / you" label for trust.
13. **Category picker (sheet):** a grid of South African categories: Groceries,
    Takeaways, Transport & Fuel, Airtime & Data, Electricity, Rent & Home,
    Medical aid & Health, Insurance, Subscriptions, Shopping, Entertainment,
    Bank fees, Transfers, Savings, Income, Other.

### Subscriptions and debit orders (the headline feature)
14. **Subscriptions list:**
    - A total at the top: **R1 240/month · R14 880/year**.
    - Sections for **Needs attention** (new this month, price went up, possible
      duplicate, "still paying? last used… you decide"), then **Active**, then
      **Cancelled / ignored**.
    - Each row has the merchant logo placeholder, name, amount, frequency, next
      expected date, and a status chip.
    - Example data: Netflix R199, Showmax R99, Virgin Active R689 (▲ from R629),
      DStv R479, Vodacom contract R399, "Spotify" twice (possible duplicate),
      funeral cover R150 (debit order), "AppleCom Bill" R59 (new).
15. **Subscription detail:** a price-history mini chart over 6 cycles, every
    charge listed, and "Why we think this is recurring" (on-device). Actions:
    "Mark as cancelled", "Ignore", and "Remind me before next charge".

### Ask your money (v1.1, on-device AI; design it now)
16. **Ask screen:** a chat-style layout with suggestion chips ("How much on
    petrol in October?", "Biggest increase this cycle?"). Answers show the
    number big, a one-line explanation, and a "See transactions" link. A
    persistent small label reads "Answered on your phone".

### Settings
17. **Settings:** payday, imported statements (list with delete), **Backup &
    restore** (encrypted export, "Last backup: 12 days ago", plus a gentle nudge
    after 30 days), **On-device AI** (see 18), privacy, "Delete all data"
    (destructive, with confirmation), and About.
18. **On-device AI setup:** explain what the AI does, then offer model options:
    "Smart (Gemma 4 E2B · 2.6 GB)" or "Lite (Gemma 3 1B · smaller, for older
    phones)". Show a **Wi-Fi only** toggle (on by default), a download progress
    bar, and the device capability ("Your phone: GPU supported"). Make clear the
    app works fully without it.
19. **Delete all data confirmation:** a destructive dialog.

## Content rules

- Use realistic South African data: merchants (Checkers, Pick n Pay, Woolworths,
  Spar, Shoprite, Uber Eats, Mr D, Takealot, Engen, Shell, Vodacom, MTN, Telkom,
  Discovery Health, DStv, Showmax, Netflix, Virgin Active, Planet Fitness,
  City Power prepaid electricity), rand amounts, and dates in "25 Nov" format.
- Write microcopy in plain English with a light local feel ("Sharp, all
  imported." or "Eish, that went up"), used sparingly and never in errors.
- No financial advice language. Use "you might want to check" rather than "you
  should cancel".

## Accessibility

- WCAG AA contrast in both themes.
- Never rely on colour alone. Increases get ▲ plus text, and problems get an
  icon plus a label.
- Minimum body text of 14 sp, and all touch targets at least 48 dp.
- Charts always have a text summary next to them.

## Deliverables

1. All 19 screens as artboards, laid out left to right by flow: Onboarding,
   Import, Home, Transactions, Subscriptions, Ask, Settings.
2. Clickable links for the main flow: Onboarding → Import → Import result →
   Subscriptions → Subscription detail, and Home → Transactions → Transaction
   detail → Category picker.
3. A **component sheet**: buttons, chips (status, category, filter), the
   transaction row, the subscription row, money display styles, cards (hero,
   callout, AI summary), bottom sheet, bottom nav, empty state, and progress
   steps.
4. Colour and type tokens, named so they can become code later: React +
   Tailwind, Capacitor Android.
