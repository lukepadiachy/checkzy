CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `statements` (
	`id` text PRIMARY KEY NOT NULL,
	`bank_id` text NOT NULL,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`imported_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `statements_period_end_idx` ON `statements` (`period_end`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text,
	`date` text NOT NULL,
	`description` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`balance_cents` integer,
	`category_id` text,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "transactions_amount_is_cents" CHECK(typeof("transactions"."amount_cents") = 'integer'),
	CONSTRAINT "transactions_balance_is_cents" CHECK("transactions"."balance_cents" IS NULL OR typeof("transactions"."balance_cents") = 'integer'),
	CONSTRAINT "transactions_date_is_iso" CHECK("transactions"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE INDEX `transactions_date_id_idx` ON `transactions` (`date`,`id`);--> statement-breakpoint
CREATE INDEX `transactions_category_date_idx` ON `transactions` (`category_id`,`date`,`id`);--> statement-breakpoint
CREATE INDEX `transactions_statement_idx` ON `transactions` (`statement_id`);