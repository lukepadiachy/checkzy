CREATE TABLE `subscription_states` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`reminder` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "subscription_states_status_known" CHECK("subscription_states"."status" IN ('active', 'cancelled', 'ignored')),
	CONSTRAINT "subscription_states_reminder_is_flag" CHECK("subscription_states"."reminder" IN (0, 1))
);
