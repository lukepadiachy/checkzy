import {
  addDays,
  cycleFor,
  money,
  previousCycle,
  type CategoryId,
  type IsoDate,
  type PaydayCycle,
  type PaydayRule,
  type Transaction,
} from "@checkzy/core";

/*
 * DEV/TEST ONLY. Synthetic rows in Capitec's description format, placed in the cycle `today`
 * falls in and the two before it, so 09 Home shows the design's numbers on any date:
 * R18 450.00 in, R17 163.00 spent, fees R27.50 (R82.50 over 3 cycles). Brand names are only
 * labels for the merchant normaliser; every amount and row is made up.
 */

type Row = { readonly day: number; readonly description: string; readonly categoryId: CategoryId; readonly cents: number };

const CARD = "(Card 0000)";
const card = (merchant: string) => `Card Purchase: ${merchant} ${CARD}`;
const repeat = (count: number, row: (index: number) => Row): Row[] => Array.from({ length: count }, (_, index) => row(index));

/** Splits `totalCents` into `count` parts that add up exactly (the remainder goes on the first). */
function split(totalCents: number, count: number): number[] {
  const part = Math.floor(totalCents / count);
  return Array.from({ length: count }, (_, index) => (index === 0 ? totalCents - part * (count - 1) : part));
}

const FEES: readonly Row[] = [
  { day: 3, description: "Monthly Account Admin Fee", categoryId: "bank-fees", cents: -750 },
  { day: 8, description: "Cash Withdrawal Fee", categoryId: "bank-fees", cents: -1_000 },
  { day: 12, description: "Immediate Payment Fee", categoryId: "bank-fees", cents: -1_000 },
];

const SALARY: Row = {
  day: 0,
  description: "Payment Received: Sample Employer Salary",
  categoryId: "income",
  cents: 1_845_000,
};

/** This cycle: matches 09 Home (where it went, top merchants). */
function thisCycleRows(): Row[] {
  const checkers = split(231_040, 7);
  const uberEats = split(146_000, 11);
  const engen = split(132_000, 4);
  const takealot = split(115_000, 2);
  const woolworths = split(98_025, 5);
  return [
    SALARY,
    { day: 1, description: "Debit Order: Sample Property Rentals", categoryId: "rent-home", cents: -520_000 },
    ...repeat(7, (i) => ({ day: 1 + i * 2, description: card("Checkers Hyper Sample"), categoryId: "groceries", cents: -(checkers[i] ?? 0) })),
    ...repeat(5, (i) => ({ day: 2 + i * 3, description: card("Woolworths Food Sample"), categoryId: "groceries", cents: -(woolworths[i] ?? 0) })),
    { day: 6, description: card("Sample Corner Grocer"), categoryId: "groceries", cents: -82_935 },
    { day: 1, description: "Debit Order: Virgin Active", categoryId: "subscriptions", cents: -68_900 },
    { day: 2, description: "Recurring Card Purchase: Netflix.Com (Card 0000)", categoryId: "subscriptions", cents: -19_900 },
    { day: 3, description: "Recurring Card Purchase: Spotify (Card 0000)", categoryId: "subscriptions", cents: -7_999 },
    { day: 4, description: "Debit Order: DStv Sample", categoryId: "subscriptions", cents: -89_900 },
    { day: 5, description: "Recurring Card Purchase: Showmax (Card 0000)", categoryId: "subscriptions", cents: -9_900 },
    { day: 6, description: "Recurring Card Purchase: Apple.Com/Bill (Card 0000)", categoryId: "subscriptions", cents: -24_801 },
    ...repeat(11, (i) => ({ day: i, description: card("Uber Eats"), categoryId: "takeaways", cents: -(uberEats[i] ?? 0) })),
    { day: 9, description: card("Sample Burger Bar"), categoryId: "takeaways", cents: -68_000 },
    ...repeat(4, (i) => ({ day: 1 + i * 4, description: card(`Engen Sample ${String(i + 1).padStart(4, "0")}`), categoryId: "transport-fuel", cents: -(engen[i] ?? 0) })),
    { day: 7, description: card("Sample Parking"), categoryId: "transport-fuel", cents: -32_000 },
    ...repeat(2, (i) => ({ day: 4 + i * 6, description: card("Takealot"), categoryId: "shopping", cents: -(takealot[i] ?? 0) })),
    { day: 11, description: card("Sample Cinema"), categoryId: "entertainment", cents: -69_900 },
    ...FEES,
  ];
}

/** Last cycle: gives the design's changes (Subscriptions ▲ 3%, Takeaways ▲ 38%, Transport ▼ 18%). */
function lastCycleRows(): Row[] {
  return [
    SALARY,
    { day: 1, description: "Debit Order: Sample Property Rentals", categoryId: "rent-home", cents: -520_000 },
    { day: 5, description: card("Checkers Hyper Sample"), categoryId: "groceries", cents: -410_000 },
    { day: 1, description: "Debit Order: Virgin Active", categoryId: "subscriptions", cents: -215_000 },
    { day: 8, description: card("Uber Eats"), categoryId: "takeaways", cents: -155_000 },
    { day: 9, description: card("Engen Sample 0001"), categoryId: "transport-fuel", cents: -200_000 },
    { day: 10, description: card("Takealot"), categoryId: "shopping", cents: -184_900 },
    ...FEES,
  ];
}

/** Over budget: one extra purchase takes spending R1 201.50 past what came in. */
const OVER_BUDGET_EXTRA: Row = { day: 5, description: card("Sample Furniture Store"), categoryId: "rent-home", cents: -248_850 };

function toTransactions(rows: readonly Row[], cycle: PaydayCycle, today: IsoDate, prefix: string): Transaction[] {
  return rows.map((row, index) => {
    // Never in the future: a cycle that started today puts everything on today.
    const date = addDays(cycle.start, row.day) > today ? today : addDays(cycle.start, row.day);
    return {
      id: `home-sample-${prefix}-${String(index).padStart(3, "0")}`,
      date,
      description: row.description,
      amount: money(row.cents),
      balance: null,
      categoryId: row.categoryId,
      categorySource: "rule",
      statementId: null,
    };
  });
}

export type HomeSampleOptions = { readonly rule: PaydayRule; readonly today: IsoDate; readonly overBudget?: boolean };

/** Three cycles of synthetic history ending `today`. */
export function homeSampleTransactions({ rule, today, overBudget = false }: HomeSampleOptions): Transaction[] {
  const current = cycleFor(rule, today);
  const last = previousCycle(rule, current);
  const beforeLast = previousCycle(rule, last);
  return [
    ...toTransactions(overBudget ? [...thisCycleRows(), OVER_BUDGET_EXTRA] : thisCycleRows(), current, today, "c0"),
    ...toTransactions(lastCycleRows(), last, last.end, "c1"),
    ...toTransactions(FEES, beforeLast, beforeLast.end, "c2"),
  ];
}
