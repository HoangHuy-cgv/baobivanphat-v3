ALTER TABLE `sales_order` ADD COLUMN `discount_rate_bps` integer DEFAULT 0 NOT NULL CONSTRAINT "sales_order_discount_rate_bps" CHECK("discount_rate_bps" in (0, 300, 500));
