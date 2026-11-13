CREATE TABLE `app_setting` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL,
	`updated_by` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `app_setting` (`key`, `value`, `updated_at`, `updated_by`) VALUES ('vat_rate', '8', 0, 'system');
