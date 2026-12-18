import type { AccountId } from "../domain/account";
import { addDays, localIsoDate } from "../domain/calendar";
import { merchantKey } from "../domain/merchant";
import { cycleFor, DEFAULT_PAYDAY_RULE, type PaydayRule } from "../domain/payday";
import { canRecur, detectRecurring, type Charge, type RecurringSeries } from "../domain/recurring";
import {
  DEFAULT_SUBSCRIPTION_STATE,
  flagPaidFromTwoAccounts,
  subscriptionOverview,
  toSubscription,
  type Subscription,
  type SubscriptionOverview,
  type SubscriptionState,
} from "../domain/subscriptions";
import type { IsoDate, Transaction } from "../domain/transaction";
import type { ChargeHistory } from "../ports/charge-history";
import type { Clock } from "../ports/clock";
import type { MerchantNormaliser } from "../ports/merchant-normaliser";
import type { RecurringLookup } from "../ports/recurring-lookup";
import type { RecurringSummary, RecurringSummarySource } from "../ports/recurring-summary-source";
import type { SettingsRepository } from "../ports/settings-repository";
import type { SubscriptionStateRepository } from "../ports/subscription-state-repository";
import { loadAppSettings, serializePaydayRule } from "./app-settings";

/** How far back detection looks: two years and a bit, so a yearly charge is seen twice. */
export const LOOKBACK_DAYS = 800;

export interface SubscriptionHunterDeps {
  readonly history: ChargeHistory;
  readonly states: SubscriptionStateRepository;
  readonly settings: SettingsRepository;
  readonly clock: Clock;
  readonly merchants: MerchantNormaliser;
}

/** 15 Subscription detail: one subscription and the series behind it. */
export interface SubscriptionDetail {
  readonly subscription: Subscription;
  readonly today: IsoDate;
}

/** Read side of the hunter; also the Home callout source and the Transactions "Recurring" lookup. */
export interface SubscriptionHunter extends RecurringSummarySource, RecurringLookup {
  overview(): Promise<SubscriptionOverview>;
  find(id: string): Promise<SubscriptionDetail | null>;
  /** The overview as it will be once `incoming` rows of one account are saved (the import's "Checking for subscriptions" step). */
  summariseWith(incoming: readonly Transaction[], accountId: AccountId): Promise<RecurringSummary | null>;
}

interface Detection {
  readonly today: IsoDate;
  readonly series: readonly RecurringSeries[];
  readonly names: ReadonlyMap<string, string>;
  readonly chargeIds: ReadonlySet<string>;
}

/** Turns a transaction into a charge detection can use, or null for money in, fees and transfers. */
export function toCharge(transaction: Transaction, merchants: MerchantNormaliser, accountId: AccountId | null): Charge | null {
  if (!canRecur(transaction)) return null;
  const key = merchantKey(transaction.description, merchants);
  if (key === null) return null;
  return {
    id: transaction.id,
    date: transaction.date,
    description: transaction.description,
    amount: transaction.amount,
    categoryId: transaction.categoryId,
    merchantKey: key,
    accountId,
  };
}

/** The overview's numbers for the Home callout and 07 Import result; null when nothing is active. */
export function recurringSummary(overview: SubscriptionOverview): RecurringSummary | null {
  if (overview.activeCount === 0) return null;
  const live = [...overview.needsAttention, ...overview.active];
  return {
    count: overview.activeCount,
    monthlyTotal: overview.monthlyTotal,
    yearlyTotal: overview.yearlyTotal,
    wentUp: live.filter((item) => item.series.flags.wentUp !== null).length,
    // Per merchant: the same subscription paid from two accounts is one possible duplicate, not two.
    possibleDuplicates: new Set(
      live
        .filter((item) => item.series.flags.possibleDuplicate || item.alsoPaidFrom.length > 0)
        .map((item) => item.series.merchantKey),
    ).size,
    newCount: live.filter((item) => item.series.flags.isNew).length,
  };
}

/** DetectRecurring computed on read and kept until the data, the day or the payday changes. */
export function createSubscriptionHunter(deps: SubscriptionHunterDeps): SubscriptionHunter {
  let cached: { readonly key: string; readonly detection: Promise<Detection> } | null = null;

  async function payday(): Promise<PaydayRule> {
    return (await loadAppSettings(deps.settings)).payday ?? DEFAULT_PAYDAY_RULE;
  }

  function nameOf(series: RecurringSeries): string {
    return deps.merchants.merchantName(series.latestDescription) || series.merchantKey;
  }

  function detect(charges: readonly Charge[], rule: PaydayRule, today: IsoDate): Detection {
    const series = detectRecurring(charges, { today, cycle: cycleFor(rule, today) });
    return {
      today,
      series,
      names: new Map(series.map((item) => [item.id, nameOf(item)])),
      chargeIds: new Set(series.flatMap((item) => item.occurrences.flatMap((occurrence) => occurrence.chargeIds))),
    };
  }

  async function detection(): Promise<Detection> {
    const [revision, rule] = await Promise.all([deps.history.revision(), payday()]);
    const today = localIsoDate(deps.clock.now());
    const key = `${String(revision)}|${today}|${serializePaydayRule(rule)}`;
    if (cached?.key !== key) {
      const run = deps.history.chargesSince(addDays(today, -LOOKBACK_DAYS)).then((charges) => detect(charges, rule, today));
      // A failed run is not kept, so the next read tries again.
      run.catch(() => {
        if (cached?.detection === run) cached = null;
      });
      cached = { key, detection: run };
    }
    return cached.detection;
  }

  async function subscriptions(found: Detection): Promise<Subscription[]> {
    const states = new Map<string, SubscriptionState>((await deps.states.list()).map((state) => [state.id, state]));
    return flagPaidFromTwoAccounts(
      found.series.map((series) =>
        toSubscription(series, found.names.get(series.id) ?? series.id, states.get(series.id) ?? DEFAULT_SUBSCRIPTION_STATE, found.today),
      ),
    );
  }

  async function overview(): Promise<SubscriptionOverview> {
    return subscriptionOverview(await subscriptions(await detection()));
  }

  return {
    overview,

    async summarise() {
      return recurringSummary(await overview());
    },

    async recurringAmong(transactionIds) {
      const { chargeIds } = await detection();
      return new Set(transactionIds.filter((id) => chargeIds.has(id)));
    },

    async find(id) {
      const found = await detection();
      const subscription = (await subscriptions(found)).find((item) => item.id === id);
      return subscription === undefined ? null : { subscription, today: found.today };
    },

    async summariseWith(incoming, accountId) {
      const today = localIsoDate(deps.clock.now());
      const from = addDays(today, -LOOKBACK_DAYS);
      const [stored, rule] = await Promise.all([deps.history.chargesSince(from), payday()]);
      const known = new Set(stored.map((charge) => charge.id));
      const added = incoming
        .filter((transaction) => transaction.date >= from && !known.has(transaction.id))
        .map((transaction) => toCharge(transaction, deps.merchants, accountId))
        .filter((charge) => charge !== null);
      return recurringSummary(subscriptionOverview(await subscriptions(detect([...stored, ...added], rule, today))));
    },
  };
}
