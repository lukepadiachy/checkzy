import {
  BankIcon,
  CartIcon,
  ElectricityIcon,
  EntertainmentIcon,
  FuelIcon,
  HealthIcon,
  HomeIcon,
  IncomeIcon,
  InsuranceIcon,
  OtherIcon,
  PhoneIcon,
  RecurringIcon,
  SavingsIcon,
  ShoppingIcon,
  TakeawaysIcon,
  TransfersIcon,
  type IconComponent,
} from "@checkzy/ui";

/**
 * The category picker's list (13 Category picker), in design order. The same ids are seeded
 * into the database by packages/db/migrations/0001_seed_categories.sql (a test keeps them in
 * sync, and with core's DEFAULT_CATEGORY_IDS). Labels and icons are presentation, so they live here.
 */
export const CATEGORIES = [
  { id: "groceries", label: "Groceries", Icon: CartIcon },
  { id: "takeaways", label: "Takeaways", Icon: TakeawaysIcon },
  { id: "transport-fuel", label: "Transport & Fuel", Icon: FuelIcon },
  { id: "airtime-data", label: "Airtime & Data", Icon: PhoneIcon },
  { id: "electricity", label: "Electricity", Icon: ElectricityIcon },
  { id: "rent-home", label: "Rent & Home", Icon: HomeIcon },
  { id: "medical-health", label: "Medical & Health", Icon: HealthIcon },
  { id: "insurance", label: "Insurance", Icon: InsuranceIcon },
  { id: "subscriptions", label: "Subscriptions", Icon: RecurringIcon },
  { id: "shopping", label: "Shopping", Icon: ShoppingIcon },
  { id: "entertainment", label: "Entertainment", Icon: EntertainmentIcon },
  { id: "bank-fees", label: "Bank fees", Icon: BankIcon },
  { id: "transfers", label: "Transfers", Icon: TransfersIcon },
  { id: "savings", label: "Savings", Icon: SavingsIcon },
  { id: "income", label: "Income", Icon: IncomeIcon },
  { id: "other", label: "Other", Icon: OtherIcon },
] as const satisfies readonly { id: string; label: string; Icon: IconComponent }[];

export type Category = (typeof CATEGORIES)[number];
export type CategoryId = Category["id"];

/** Accepts any stored id: an id the picker does not know shows as "needs a category". */
export function findCategory(id: string | null): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

export function isCategoryId(value: unknown): value is CategoryId {
  return CATEGORIES.some((category) => category.id === value);
}
