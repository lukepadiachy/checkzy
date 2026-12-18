/** Display names by parser bank id. */
export const BANK_NAMES: Readonly<Record<string, string>> = { capitec: "Capitec", fnb: "FNB" };

/** 05 Import and the "can't read" screen list these as coming soon. */
export const COMING_SOON_BANKS = ["Absa", "Standard Bank", "Nedbank", "TymeBank", "Discovery"] as const;
