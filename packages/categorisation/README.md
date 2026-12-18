# @checkzy/categorisation

Categoriser for imported rows (Chain of Responsibility). The import uses `createImportCategoriser(rules)`;
each link returns `{ categoryId, source }` so the app can show "Categorised by rule / you":

1. Fee rows are `bank-fees` (source `rule`). First, because a fee part carries the merchant's name ("Fee: Kwikspar ...").
2. The user's merchant rules (`createUserRuleCategoriser`, source `user`): "Apply to all Kwikspar transactions" (CHE-8). They beat everything below.
3. `SA_DICTIONARY` (`src/sa-merchants.ts`): South African merchants, and Capitec and FNB description patterns, whole words, longest phrase wins.
4. Capitec's own category label (`src/capitec-categories.ts`), when the dictionary has no answer.
5. Otherwise `null`: the row shows as "Needs a category".

`createRuleCategoriser()` is links 1, 3 and 4 (the built-in rules). Targets are the 16 seeded categories (a test checks it).
The embedding/LLM steps (CHE-11, source `ai`) are later links.
