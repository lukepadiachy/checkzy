import type { DefaultCategoryId } from "@checkzy/core";

/** Capitec's own row labels by keyword (longest match wins); used when the merchant dictionary has no answer. */
export const CAPITEC_CATEGORY_KEYWORDS: Readonly<Record<DefaultCategoryId, readonly string[]>> = {
  groceries: ["groceries", "grocery", "supermarket"],
  takeaways: ["takeaways", "takeaway", "restaurants", "restaurant", "fast food", "coffee", "eating out", "food delivery"],
  "transport-fuel": ["fuel", "transport", "vehicle", "vehicle expenses", "car", "parking", "tolls", "travel transport", "public transport"],
  "airtime-data": ["cellphone", "airtime", "data", "internet", "telephone", "mobile", "internet and telephone"],
  electricity: ["electricity", "water", "municipal", "utilities", "rates"],
  "rent-home": ["rent", "home loan", "home", "furniture", "household", "home maintenance", "garden", "hardware", "bond", "accommodation rent"],
  "medical-health": ["medical", "pharmacy", "health", "doctor", "dental", "hospital", "medical aid", "optometry"],
  insurance: ["insurance", "funeral", "life insurance", "assurance", "funeral cover"],
  subscriptions: ["subscriptions", "subscription", "digital subscriptions", "streaming", "gym", "fitness"],
  shopping: [
    "clothing", "clothing and shoes", "shopping", "online store", "online shopping", "electronics", "personal care",
    "beauty", "gifts", "books", "kids", "pets", "tobacco", "furniture and appliances", "appliances", "general retail",
  ],
  entertainment: [
    "entertainment", "gambling", "betting", "lottery", "sport", "sports", "hobbies", "sports and hobbies", "holiday",
    "travel", "accommodation", "alcohol", "leisure", "games", "movies",
  ],
  "bank-fees": ["fees", "fee", "bank charges", "bank fees", "interest charged"],
  transfers: ["transfer", "transfers", "digital payments", "payments", "payment", "loans", "loan", "credit card", "debt"],
  savings: ["savings", "investments", "investment", "savings and investments"],
  income: ["salary", "income", "other income", "interest", "refund", "refunds", "wages", "deposit"],
  other: ["cash withdrawal", "cash", "education", "school", "donations", "charity", "donation"],
};

/** Labels that carry no information: left uncategorised for the user. */
export const UNKNOWN_BANK_CATEGORIES = ["other", "uncategorised", "uncategorized", "unknown", "miscellaneous"] as const;
