import {
  addDays,
  cycleFor,
  isoDate,
  money,
  parseIsoDate,
  workingDayOnOrAfter,
  type CategoryId,
  type IsoDate,
  type PaydayRule,
  type SubscriptionState,
  type Transaction,
} from "@checkzy/core";

// DEV/TEST ONLY: six months of invented rows in Capitec's description format for 14/15 Subscriptions; brand names are only labels.

type Row = { readonly date: IsoDate; readonly description: string; readonly categoryId: CategoryId; readonly cents: number };

const MONTHS_BACK = 6;
const CARD = "(Card 0000)";

/** The `day` of the month `back` months before today's month (clamped), or null when it is after today. */
function dayInMonth(today: IsoDate, back: number, day: number): IsoDate | null {
  const { year, month } = parseIsoDate(today);
  const index = year * 12 + (month - 1) - back;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  const date = isoDate(y, m, Math.min(day, new Date(Date.UTC(y, m, 0)).getUTCDate()));
  return date <= today ? date : null;
}

/** One row per month, newest `count` months, on `day` (debit orders move to the next working day). */
function monthly(today: IsoDate, count: number, day: number, row: (back: number) => Omit<Row, "date">, debitOrder = false): Row[] {
  const rows: Row[] = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    const nominal = dayInMonth(today, back, day);
    if (nominal !== null) rows.push({ date: debitOrder ? workingDayOnOrAfter(nominal) : nominal, ...row(back) });
  }
  return rows;
}

/** Checkers every few days at amounts that never repeat: a shop, not a subscription. */
function groceries(today: IsoDate): Row[] {
  const amounts = [34_260, 81_200, 12_995, 145_040, 56_710, 23_480, 99_900, 41_150, 67_385];
  const start = dayInMonth(today, MONTHS_BACK - 1, 1) ?? today;
  const rows: Row[] = [];
  for (let offset = 2, index = 0; addDays(start, offset) <= today; offset += 4, index += 1) {
    rows.push({ date: addDays(start, offset), description: `Card Purchase: Checkers Hyper Sample ${CARD}`, categoryId: "groceries", cents: -(amounts[index % amounts.length] ?? 0) });
  }
  return rows;
}

/** The ticket's examples plus everyday debit orders, relative to `today` and the payday cycle it is in. */
export function subscriptionsSampleRows(today: IsoDate, rule: PaydayRule): Row[] {
  const cycle = cycleFor(rule, today);
  const salaryDays = Array.from({ length: MONTHS_BACK }, (_, back) => dayInMonth(today, back, Number(cycle.start.slice(8, 10)))).filter(
    (date): date is IsoDate => date !== null,
  );
  return [
    ...salaryDays.map((date) => ({ date, description: "Payment Received: Sample Employer Salary", categoryId: "income", cents: 1_845_000 })),
    // Went up R60: R629 for four months, then R689.
    ...monthly(today, 6, 1, (back) => ({ description: "Debit Order: Virgin Active", categoryId: "medical-health", cents: back < 2 ? -68_900 : -62_900 }), true),
    // Possible duplicate: two R69.99 charges on the same day this month.
    ...monthly(today, 6, 3, () => ({ description: `Recurring Card Purchase: Spotify ${CARD}`, categoryId: "subscriptions", cents: -6_999 })),
    ...monthly(today, 1, 3, () => ({ description: `Recurring Card Purchase: Spotify ${CARD}`, categoryId: "subscriptions", cents: -6_999 })),
    // New this month: first-ever charge three days into the current payday cycle.
    { date: addDays(cycle.start, 3) <= today ? addDays(cycle.start, 3) : cycle.start, description: `Recurring Card Purchase: AppleCom Bill ${CARD}`, categoryId: "subscriptions", cents: -5_900 },
    // Check it: Showmax every month for six months.
    ...monthly(today, 6, 5, () => ({ description: `Recurring Card Purchase: Showmax ${CARD}`, categoryId: "subscriptions", cents: -9_900 })),
    ...monthly(today, 5, 18, () => ({ description: `Recurring Card Purchase: Netflix.Com ${CARD}`, categoryId: "subscriptions", cents: -19_900 })),
    ...monthly(today, 6, 1, () => ({ description: "Debit Order: DStv Sample", categoryId: "entertainment", cents: -47_900 }), true),
    ...monthly(today, 6, 28, () => ({ description: "Debit Order: Vodacom Contract", categoryId: "airtime-data", cents: -39_900 }), true),
    ...monthly(today, 6, 1, () => ({ description: "Debit Order: Funeral Cover", categoryId: "insurance", cents: -15_000 }), true),
    // Cancelled by the user (seeded state): charged until four months ago.
    ...monthly(today, 6, 1, () => ({ description: "Debit Order: Planet Fitness", categoryId: "medical-health", cents: -34_900 }), true).slice(0, 2),
    ...groceries(today),
  ];
}

export function subscriptionsSampleTransactions(today: IsoDate, rule: PaydayRule): Transaction[] {
  return subscriptionsSampleRows(today, rule).map((row, index) => ({
    id: `sample-sub-${String(index).padStart(4, "0")}`,
    date: row.date,
    description: row.description,
    amount: money(row.cents),
    balance: null,
    categoryId: row.categoryId,
    categorySource: "rule",
    statementId: null,
  }));
}

/** Planet Fitness marked cancelled, so "Cancelled or ignored" has a row from the start. */
export const SUBSCRIPTIONS_SAMPLE_STATES: readonly SubscriptionState[] = [{ id: "planet fitness", status: "cancelled", reminder: false }];
