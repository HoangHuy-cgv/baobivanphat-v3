CREATE TABLE `vat_rate_period` (
	`effective_from` text PRIMARY KEY NOT NULL,
	`rate` integer NOT NULL,
	`updated_by` text NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "vat_rate_period_rate_allowed" CHECK("rate" >= 0 and "rate" <= 100)
);
--> statement-breakpoint
INSERT INTO `vat_rate_period` (`effective_from`, `rate`, `updated_by`, `updated_at`) VALUES ('2020-01-01', 8, 'system', 0);
--> statement-breakpoint
DROP TABLE `app_setting`;
