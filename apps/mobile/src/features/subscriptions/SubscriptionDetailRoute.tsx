import { getRouteApi } from "@tanstack/react-router";
import { SubscriptionDetailScreen } from "./SubscriptionDetailScreen";

const route = getRouteApi("/subscriptions/$id");

/** Route component for /subscriptions/$id: reads the id (route params resolve to `any` here, so narrow them). */
export function SubscriptionDetailRoute() {
  const params: unknown = route.useParams();
  const id = typeof params === "object" && params !== null && "id" in params && typeof params.id === "string" ? params.id : "";
  return <SubscriptionDetailScreen key={id} id={id} />;
}
