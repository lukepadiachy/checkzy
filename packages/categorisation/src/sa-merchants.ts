import type { DefaultCategoryId } from "@checkzy/core";

/** SA merchants, and Capitec and FNB description patterns, by category; whole words, longest phrase wins ("uber eats" beats "uber"). */
export const SA_DICTIONARY: Readonly<Record<DefaultCategoryId, readonly string[]>> = {
  groceries: [
    "checkers", "checkers hyper", "checkershyper", "shoprite", "usave", "pick n pay", "pnp", "picknpay", "woolworths", "woolies",
    "spar", "kwikspar", "superspar", "tops at spar", "food lovers", "food lover s market", "fruit and veg city",
    "boxer", "ok foods", "ok grocer", "ok minimark", "cambridge food", "choppies", "oxford freshmarket",
    "makro", "game foodco", "save hyper", "grocer", "grocery", "supermarket", "butchery", "bakery",
    "sixty60", "checkers sixty60", "pnp asap", "woolies dash",
  ],
  takeaways: [
    "kfc", "mcdonalds", "mcd", "nandos", "nando s", "steers", "debonairs", "wimpy", "spur", "burger king",
    "romans pizza", "roman s pizza", "fishaways", "chicken licken", "pedros", "galitos", "hungry lion",
    "king pie", "pie city", "uber eats", "ubereats", "mr d", "mrd", "mr delivery", "dominos", "pizza hut",
    "starbucks", "vida e caffe", "mugg bean", "seattle coffee", "bootlegger", "ocean basket", "rocomamas",
    "panarottis", "col cacchio", "kauai", "krispy kreme", "wakaberry", "simply asia", "john dory s",
    "milky lane", "fat cakes", "takeaway", "takeaways", "restaurant", "burger", "pizza", "coffee", "cafe",
    "grill", "bistro", "eatery", "shisanyama",
  ],
  "transport-fuel": [
    "engen", "shell", "bp", "sasol", "caltex", "astron", "totalenergies", "puma energy", "fuel", "petrol",
    "garage", "service station", "uber", "uber trip", "bolt", "didi", "indriver", "gautrain", "myciti",
    "rea vaya", "putco", "golden arrow", "intercape", "greyhound", "taxi", "e toll", "etoll", "sanral",
    "toll", "tollgate", "parking", "car wash", "tyres", "supa quick", "tiger wheel", "midas", "autozone",
    "aa", "licence renewal", "vehicle licence",
  ],
  "airtime-data": [
    "vodacom", "mtn", "cell c", "cellc", "telkom", "telkom mobile", "rain", "afrihost", "webafrica",
    "coolideas", "vox", "openserve", "vumatel", "frogfoot", "mweb", "airtime", "data bundle", "data purchase",
    "prepaid airtime", "airtime purchase", "cellphone", "fibre",
  ],
  electricity: [
    "prepaid electricity", "electricity", "eskom", "city power", "prepaid elec", "municipality",
    "municipal", "city of johannesburg", "city of cape town", "city of tshwane", "ethekwini",
    "nelson mandela bay", "water and lights", "rates and taxes", "utilities",
  ],
  "rent-home": [
    "rent", "rental", "home loan", "home loans", "bond", "levy", "levies", "body corporate", "homeowners",
    "builders", "builders warehouse", "leroy merlin", "cashbuild", "buco", "mica", "chm", "pennypinchers",
    "coricraft", "dial a bed", "lewis", "ok furniture", "russells", "bradlows", "hirsch s", "home",
    "mr price home", "sheet street", "home etc", "plumber", "electrician", "security",
  ],
  "medical-health": [
    "clicks", "dis chem", "dischem", "pharmacy", "medirite", "chemist", "doctor", "dr", "dentist", "dental",
    "hospital", "netcare", "mediclinic", "life healthcare", "pathcare", "lancet", "ampath", "optometrist",
    "specsavers", "spec savers", "optical", "physio", "medical aid", "discovery health", "bonitas",
    "momentum health", "gems", "medshield", "fedhealth", "bestmed", "polmed", "clinic", "medical",
  ],
  insurance: [
    "insurance", "insure", "assurance", "outsurance", "hollard", "sanlam", "old mutual", "discovery insure",
    "discovery life", "king price", "miway", "budget insurance", "dialdirect", "first for women",
    "auto and general", "momentum", "liberty", "metropolitan", "assupol", "clientele", "avbob", "funeral",
    "1life", "pps", "life cover", "santam", "bryte", "naked insurance", "pineapple",
  ],
  subscriptions: [
    "netflix", "showmax", "dstv", "multichoice", "spotify", "apple com bill", "apple com", "itunes",
    "icloud", "google play", "google one", "youtube premium", "youtube", "disney plus", "disney",
    "amazon prime", "prime video", "deezer", "apple music", "xbox", "playstation", "psn", "microsoft",
    "office 365", "chatgpt", "openai", "canva", "adobe", "audible", "kindle unlimited", "virgin active",
    "planet fitness", "zone fitness", "gym", "subscription", "subscriptions", "recurring card purchase",
  ],
  shopping: [
    "takealot", "superbalist", "amazon", "shein", "temu", "mr price", "mrp", "pep", "pep stores", "ackermans",
    "edgars", "jet", "truworths", "foschini", "tfg", "markham", "sportscene", "totalsports", "cotton on",
    "h m", "zara", "factorie", "identity", "legit", "incredible connection", "hifi corp", "game", "dion wired",
    "cna", "exclusive books", "typo", "loot", "bash", "yuppiechef", "clothing", "fashion", "shoes",
    "boutique", "outfitters", "salon", "hair", "barber", "nails", "beauty", "spa", "toys", "petshop",
    "pet shop", "vet", "veterinary", "electronics", "pick n pay clothing",
  ],
  entertainment: [
    "ster kinekor", "nu metro", "computicket", "ticketpro", "quicket", "webtickets", "howler", "steam",
    "betway", "hollywoodbets", "supabets", "sportingbet", "sunbet", "playa bets", "lottostar", "lotto",
    "ithuba", "national lottery", "casino", "sun international", "tsogo", "montecasino", "grand west",
    "gold reef city", "ratanga", "bowling", "cinema", "movies", "tavern", "liquor", "liquor city",
    "tops", "norman goodfellows", "pub", "bar", "club", "airbnb", "booking com", "flysafair", "lift airline",
    "airlink", "travelstart", "hotel", "lodge", "holiday",
  ],
  "bank-fees": [
    "fee", "fees", "admin fee", "monthly account admin fee", "notification fee", "sms notification",
    "service fee", "service charge", "bank charges", "cash withdrawal fee", "interest charged",
    "overdraft", "card replacement", "statement fee", "penalty",
  ],
  transfers: [
    "immediate payment", "payshap", "transfer", "transfer to", "transfer from", "inter account",
    "send cash", "cash send", "instant money", "ewallet", "e wallet", "eft", "payment to",
    "payment from", "external payment", "own account", "pay a beneficiary", "beneficiary payment",
    "send money", "internet pmt to", "internet trf to", "internet trf from",
  ],
  savings: [
    "savings", "save", "round up", "roundup", "live better", "fixed deposit", "flexible savings",
    "tax free", "unit trust", "easy equities", "easyequities", "satrix", "etf", "investment",
    "investments", "allan gray", "coronation", "10x", "sygnia", "retirement annuity",
  ],
  income: [
    "salary", "salaries", "wages", "payroll", "interest received", "credit interest", "refund", "sassa",
    "uif", "dividend", "bonus", "commission", "allowance",
  ],
  other: [
    "cash withdrawal", "atm withdrawal", "atm", "cash deposit", "donation", "charity", "school fees",
    "school", "university", "college", "tuition", "creche", "church",
  ],
};
