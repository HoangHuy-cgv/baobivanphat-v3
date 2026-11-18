UPDATE `partner` SET `supplier_payment_mode` = 'credit' WHERE `supplier_kind` = 'silk' AND `supplier_payment_mode` = 'postpaid';
--> statement-breakpoint
CREATE TABLE `__partner_new` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text,
	`full_name` text,
	`tax_code` text,
	`contact_name` text,
	`contact_phone` text,
	`shipping_address` text,
	`is_customer` integer NOT NULL,
	`customer_payment_mode` text,
	`salesperson_id` text,
	`is_supplier` integer NOT NULL,
	`supplier_kind` text,
	`supplier_payment_mode` text,
	`brands_json` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "partner_has_role" CHECK("is_customer" = 1 or "is_supplier" = 1),
	CONSTRAINT "partner_customer_payment_mode" CHECK(("is_customer" = 1) = ("customer_payment_mode" is not null)),
	CONSTRAINT "partner_customer_payment_mode_allowed" CHECK("customer_payment_mode" in ('prepaid', 'postpaid', 'credit')),
	CONSTRAINT "partner_salesperson_needs_customer" CHECK("is_customer" = 1 or "salesperson_id" is null),
	CONSTRAINT "partner_supplier_kind" CHECK(("is_supplier" = 1) = ("supplier_kind" is not null)),
	CONSTRAINT "partner_kind_allowed" CHECK("supplier_kind" in ('material', 'silk')),
	CONSTRAINT "partner_supplier_payment_mode" CHECK(("is_supplier" = 1) = ("supplier_payment_mode" is not null)),
	CONSTRAINT "partner_supplier_payment_mode_allowed" CHECK("supplier_payment_mode" in ('prepaid', 'postpaid', 'credit')),
	CONSTRAINT "partner_silk_credit" CHECK("supplier_kind" <> 'silk' or "supplier_payment_mode" = 'credit'),
	CONSTRAINT "partner_shipping_customer_only" CHECK("is_customer" = 1 or "shipping_address" is null),
	CONSTRAINT "partner_status_allowed" CHECK("status" in ('active', 'inactive'))
);
--> statement-breakpoint
INSERT INTO `__partner_new`("id", "code", "name", "name_key", "full_name", "tax_code", "contact_name", "contact_phone", "shipping_address", "is_customer", "customer_payment_mode", "salesperson_id", "is_supplier", "supplier_kind", "supplier_payment_mode", "brands_json", "status", "created_at", "updated_at") SELECT "id", "code", "name", "name_key", "full_name", "tax_code", NULL, NULL, NULL, "is_customer", "customer_payment_mode", "salesperson_id", "is_supplier", "supplier_kind", "supplier_payment_mode", "brands_json", "status", "created_at", "updated_at" FROM `partner`;
--> statement-breakpoint
DROP TABLE `partner`;
--> statement-breakpoint
ALTER TABLE `__partner_new` RENAME TO `partner`;
--> statement-breakpoint
CREATE UNIQUE INDEX `partner_code_unique` ON `partner` (`code`);
--> statement-breakpoint
CREATE INDEX `partner_status_code` ON `partner` (`status`, `code`);
--> statement-breakpoint
CREATE UNIQUE INDEX `partner_name_key_unique` ON `partner` (`name_key`);
--> statement-breakpoint
CREATE TABLE `__sales_order_new` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`quotation_id` text,
	`customer_id` text NOT NULL,
	`brand` text,
	`payment_mode` text NOT NULL,
	`vat_rate` integer DEFAULT 8 NOT NULL,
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
	CONSTRAINT "sales_order_state_allowed" CHECK("state" in ('draft', 'sale', 'cancel')),
	CONSTRAINT "sales_order_payment_mode_allowed" CHECK("payment_mode" in ('prepaid', 'postpaid', 'credit')),
	CONSTRAINT "sales_order_type_allowed" CHECK("order_type" is null or "order_type" in ('new_print', 'reprint', 'reprint_edit')),
	CONSTRAINT "sales_order_vat_rate" CHECK("vat_rate" = 8),
	CONSTRAINT "sales_order_tool_amounts" CHECK("cylinder_quantity" >= 0 and "cylinder_unit_price" >= 0 and "plate_fee" >= 0)
);
--> statement-breakpoint
INSERT INTO `__sales_order_new`("id", "code", "quotation_id", "customer_id", "brand", "payment_mode", "vat_rate", "order_type", "design_file_key", "design_file_at", "state", "purchase_noted", "invoiced", "note", "cylinder_quantity", "cylinder_unit_price", "plate_fee", "created_at", "updated_at") SELECT "id", "code", "quotation_id", "customer_id", "brand", "payment_mode", "vat_rate", "order_type", "design_file_key", "design_file_at", "state", "purchase_noted", "invoiced", "note", "cylinder_quantity", "cylinder_unit_price", "plate_fee", "created_at", "updated_at" FROM `sales_order`;
--> statement-breakpoint
DROP TABLE `sales_order`;
--> statement-breakpoint
ALTER TABLE `__sales_order_new` RENAME TO `sales_order`;
--> statement-breakpoint
CREATE UNIQUE INDEX `sales_order_code_unique` ON `sales_order` (`code`);
--> statement-breakpoint
CREATE INDEX `sales_order_customer_state` ON `sales_order` (`customer_id`, `state`);
--> statement-breakpoint
CREATE UNIQUE INDEX `sales_order_quotation_unique` ON `sales_order` (`quotation_id`) WHERE `quotation_id` is not null;
