import { computeCycleSummary, serializePaydayRule, type IsoDate, type PaydayRule } from "@checkzy/core";
import { useQuery } from "@tanstack/react-query";
import { useContainer } from "../../app/container-context";
import { transactionKeys } from "../transactions/queries";

/** Under transactionKeys.all, so an import or a category change refreshes Home too. */
export const homeKeys = {
  summary: (rule: PaydayRule, today: IsoDate) =>
    [...transactionKeys.all, "home-summary", serializePaydayRule(rule), today] as const,
};

/** Home's numbers for the cycle `today` is in; the key includes today, so a new day recomputes. */
export function useHomeSummary(rule: PaydayRule, today: IsoDate) {
  const { transactions, merchants, recurring, statements, ownTransfers } = useContainer();
  return useQuery({
    queryKey: homeKeys.summary(rule, today),
    queryFn: () => computeCycleSummary({ transactions, merchants, recurring, statements, ownTransfers }, rule, today),
  });
}
