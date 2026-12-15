-- Default categories, in the picker's order (design 13 Category picker).
-- Ids must match apps/mobile/src/features/transactions/categories.ts (a test checks this).
INSERT INTO `categories` (`id`, `label`, `sort_order`) VALUES
	('groceries', 'Groceries', 1),
	('takeaways', 'Takeaways', 2),
	('transport-fuel', 'Transport & Fuel', 3),
	('airtime-data', 'Airtime & Data', 4),
	('electricity', 'Electricity', 5),
	('rent-home', 'Rent & Home', 6),
	('medical-health', 'Medical & Health', 7),
	('insurance', 'Insurance', 8),
	('subscriptions', 'Subscriptions', 9),
	('shopping', 'Shopping', 10),
	('entertainment', 'Entertainment', 11),
	('bank-fees', 'Bank fees', 12),
	('transfers', 'Transfers', 13),
	('savings', 'Savings', 14),
	('income', 'Income', 15),
	('other', 'Other', 16);
