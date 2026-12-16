ALTER TABLE `statements` ADD `account_ref` text;--> statement-breakpoint
ALTER TABLE `statements` ADD `file_sha256` text;--> statement-breakpoint
ALTER TABLE `statements` ADD `transaction_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `statements_file_sha256_idx` ON `statements` (`file_sha256`);--> statement-breakpoint
CREATE INDEX `statements_account_period_idx` ON `statements` (`bank_id`,`account_ref`,`period_start`,`period_end`);