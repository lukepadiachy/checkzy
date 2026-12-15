import { getRouteApi } from "@tanstack/react-router";
import { TransactionDetailScreen } from "./TransactionDetailScreen";

const route = getRouteApi("/transactions/$id");

/** Route component for /transactions/$id: reads the id and keys the screen by it. */
export function TransactionDetailRoute() {
  // TanStack Router's hook types resolve to `any` in this setup (TS 6), so narrow the
  // params instead of trusting them. An unknown id shows the "not found" state.
  const params: unknown = route.useParams();
  const id = readIdParam(params);
  return <TransactionDetailScreen key={id} id={id} />;
}

function readIdParam(params: unknown): string {
  if (typeof params === "object" && params !== null && "id" in params && typeof params.id === "string") {
    return params.id;
  }
  return "";
}
