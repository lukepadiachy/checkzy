# @checkzy/categorisation

Rules-based categoriser for imported rows (Chain of Responsibility, `createRuleCategoriser()`):

1. Fee rows are `bank-fees`.
2. `SA_DICTIONARY` (`src/sa-merchants.ts`): South African merchants and Capitec description patterns, whole words, longest phrase wins.
3. Capitec's own category label (`src/capitec-categories.ts`), when the dictionary has no answer.
4. Otherwise `null`: the row shows as "Needs a category".

Targets are the 16 seeded categories (a test checks it). User rules (CHE-8) and the embedding/LLM steps (CHE-11) are later links.
