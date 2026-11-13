PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE `__new_sales_order` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`quotation_id` text,
	`customer_id` text NOT NULL,
	`brand` text,
	`payment_mode` text NOT NULL,
	`order_type` text,
	`design_file_key` text,
	`design_file_at` integer,
	`state` text DEFAULT 'draft' NOT NULL,
	`purchase_noted` integer DEFAULT 0 NOT NULL,
	`invoiced` integer DEFAULT 0 NOT NULL,
	`note` text,
	`cylinder_quantity` integer DEFAULT 0 NOT NULL,
	`cylinder_unit_price` integer DEFAULT 0 NOT NULL,
	`plate_fee` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "sales_order_state_allowed" CHECK("__new_sales_order"."state" in ('draft', 'sale', 'cancel')),
	CONSTRAINT "sales_order_payment_mode_allowed" CHECK("__new_sales_order"."payment_mode" in ('prepaid', 'postpaid')),
	CONSTRAINT "sales_order_type_allowed" CHECK("__new_sales_order"."order_type" is null or "__new_sales_order"."order_type" in ('new_print', 'reprint', 'reprint_edit')),
	CONSTRAINT "sales_order_tool_amounts" CHECK("__new_sales_order"."cylinder_quantity" >= 0 and "__new_sales_order"."cylinder_unit_price" >= 0 and "__new_sales_order"."plate_fee" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_sales_order` ("id","code","quotation_id","customer_id","brand","payment_mode","order_type","design_file_key","design_file_at","state","purchase_noted","invoiced","note","cylinder_quantity","cylinder_unit_price","plate_fee","created_at","updated_at") SELECT "id","code","quotation_id","customer_id","brand","payment_mode","order_type","design_file_key","design_file_at","state","purchase_noted","invoiced","note","cylinder_quantity","cylinder_unit_price","plate_fee","created_at","updated_at" FROM `sales_order`;
--> statement-breakpoint
DROP TABLE `sales_order`;
--> statement-breakpoint
ALTER TABLE `__new_sales_order` RENAME TO `sales_order`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sales_order_code_unique` ON `sales_order` (`code`);
--> statement-breakpoint
CREATE INDEX `sales_order_customer_state` ON `sales_order` (`customer_id`,`state`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sales_order_quotation_unique` ON `sales_order` (`quotation_id`) WHERE `quotation_id` IS NOT NULL;
