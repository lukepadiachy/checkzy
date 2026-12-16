CREATE TABLE `merchant_rules` (
	`merchant_key` text PRIMARY KEY NOT NULL,
	`merchant_name` text NOT NULL,
	`category_id` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text,
	`date` text NOT NULL,
	`description` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`balance_cents` integer,
	`category_id` text,
	`category_source` text,
	`merchant_key` text,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "transactions_amount_is_cents" CHECK(typeof("__new_transactions"."amount_cents") = 'integer'),
	CONSTRAINT "transactions_balance_is_cents" CHECK("__new_transactions"."balance_cents" IS NULL OR typeof("__new_transactions"."balance_cents") = 'integer'),
	CONSTRAINT "transactions_date_is_iso" CHECK("__new_transactions"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "transactions_category_source_known" CHECK("__new_transactions"."category_source" IS NULL OR "__new_transactions"."category_source" IN ('rule', 'ai', 'user'))
);
--> statement-breakpoint
-- Hand-edited (drizzle-kit selected the new columns from the old table). Backfill: rows that already have a category got it from the CHE-6 rules; merchant_key is filled by the app on open.
INSERT INTO `__new_transactions`("id", "statement_id", "date", "description", "amount_cents", "balance_cents", "category_id", "category_source", "merchant_key") SELECT "id", "statement_id", "date", "description", "amount_cents", "balance_cents", "category_id", CASE WHEN "category_id" IS NOT NULL THEN 'rule' END, NULL FROM `transactions`;--> statement-breakpoint
DROP TABLE `transactions`;--> statement-breakpoint
ALTER TABLE `__new_transactions` RENAME TO `transactions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `transactions_date_id_idx` ON `transactions` (`date`,`id`);--> statement-breakpoint
CREATE INDEX `transactions_category_date_idx` ON `transactions` (`category_id`,`date`,`id`);--> statement-breakpoint
CREATE INDEX `transactions_merchant_key_idx` ON `transactions` (`merchant_key`);--> statement-breakpoint
CREATE INDEX `transactions_statement_idx` ON `transactions` (`statement_id`);