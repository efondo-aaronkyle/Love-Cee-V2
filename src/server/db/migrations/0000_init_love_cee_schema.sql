CREATE TABLE `permissions` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`permission_key` varchar(100) NOT NULL,
	`module` varchar(64) NOT NULL,
	`description` varchar(255) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_permissions_key` UNIQUE(`permission_key`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`role_id` int unsigned NOT NULL,
	`permission_id` int unsigned NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pk_role_permissions` PRIMARY KEY(`role_id`,`permission_id`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(64) NOT NULL,
	`display_name` varchar(100) NOT NULL,
	`description` varchar(255),
	`is_system` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_roles_name` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) NOT NULL,
	`user_id` int unsigned NOT NULL,
	`expires_at` timestamp NOT NULL,
	`revoked_at` timestamp,
	`ip_address` varchar(64),
	`user_agent` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`role_id` int unsigned NOT NULL,
	`full_name` varchar(120) NOT NULL,
	`username` varchar(64) NOT NULL,
	`email` varchar(191) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`last_login_at` timestamp,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_users_username` UNIQUE(`username`),
	CONSTRAINT `uq_users_email` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(80) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`sort_order` int unsigned NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_categories_name` UNIQUE(`name`),
	CONSTRAINT `uq_categories_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`category_id` int unsigned NOT NULL,
	`sku` varchar(64) NOT NULL,
	`name` varchar(160) NOT NULL,
	`description` varchar(255),
	`price_cents` int unsigned NOT NULL,
	`stock_quantity` int unsigned NOT NULL DEFAULT 0,
	`low_stock_threshold` int unsigned NOT NULL DEFAULT 10,
	`is_active` boolean NOT NULL DEFAULT true,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_products_sku` UNIQUE(`sku`),
	CONSTRAINT `chk_products_price_non_negative` CHECK(`products`.`price_cents` >= 0),
	CONSTRAINT `chk_products_stock_non_negative` CHECK(`products`.`stock_quantity` >= 0),
	CONSTRAINT `chk_products_threshold_non_negative` CHECK(`products`.`low_stock_threshold` >= 0)
);
--> statement-breakpoint
CREATE TABLE `inventory_movements` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`product_id` int unsigned NOT NULL,
	`order_id` int unsigned,
	`actor_id` int unsigned,
	`type` enum('initial','sale','restock','adjustment','void_restore') NOT NULL,
	`quantity_delta` int NOT NULL,
	`stock_before` int unsigned NOT NULL,
	`stock_after` int unsigned NOT NULL,
	`note` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventory_movements_id` PRIMARY KEY(`id`),
	CONSTRAINT `chk_inventory_movements_stock_after_non_negative` CHECK(`inventory_movements`.`stock_after` >= 0)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`order_id` int unsigned NOT NULL,
	`product_id` int unsigned NOT NULL,
	`product_sku` varchar(64) NOT NULL,
	`product_name` varchar(160) NOT NULL,
	`unit_price_cents` int unsigned NOT NULL,
	`quantity` int unsigned NOT NULL,
	`line_total_cents` int unsigned NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `chk_order_items_unit_price_non_negative` CHECK(`order_items`.`unit_price_cents` >= 0),
	CONSTRAINT `chk_order_items_quantity_positive` CHECK(`order_items`.`quantity` > 0),
	CONSTRAINT `chk_order_items_line_total_non_negative` CHECK(`order_items`.`line_total_cents` >= 0)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`receipt_number` varchar(32) NOT NULL,
	`idempotency_key` varchar(64) NOT NULL,
	`cashier_id` int unsigned NOT NULL,
	`status` enum('completed','voided') NOT NULL DEFAULT 'completed',
	`payment_method` enum('cash','gcash','card') NOT NULL DEFAULT 'cash',
	`subtotal_cents` int unsigned NOT NULL,
	`discount_cents` int unsigned NOT NULL DEFAULT 0,
	`total_cents` int unsigned NOT NULL,
	`tendered_cents` int unsigned NOT NULL,
	`change_cents` int unsigned NOT NULL DEFAULT 0,
	`customer_name` varchar(120),
	`notes` varchar(255),
	`voided_by_id` int unsigned,
	`void_reason` varchar(255),
	`voided_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_orders_receipt_number` UNIQUE(`receipt_number`),
	CONSTRAINT `uq_orders_idempotency_key` UNIQUE(`idempotency_key`),
	CONSTRAINT `chk_orders_subtotal_non_negative` CHECK(`orders`.`subtotal_cents` >= 0),
	CONSTRAINT `chk_orders_discount_non_negative` CHECK(`orders`.`discount_cents` >= 0),
	CONSTRAINT `chk_orders_total_non_negative` CHECK(`orders`.`total_cents` >= 0),
	CONSTRAINT `chk_orders_tendered_non_negative` CHECK(`orders`.`tendered_cents` >= 0),
	CONSTRAINT `chk_orders_change_non_negative` CHECK(`orders`.`change_cents` >= 0)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` int unsigned,
	`module` varchar(64) NOT NULL,
	`action` varchar(64) NOT NULL,
	`entity_id` varchar(64),
	`summary` varchar(255) NOT NULL,
	`metadata` json,
	`ip_address` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_id_permissions_id_fk` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_actor_id_users_id_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_cashier_id_users_id_fk` FOREIGN KEY (`cashier_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_voided_by_id_users_id_fk` FOREIGN KEY (`voided_by_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_permissions_module` ON `permissions` (`module`);--> statement-breakpoint
CREATE INDEX `idx_role_permissions_permission_id` ON `role_permissions` (`permission_id`);--> statement-breakpoint
CREATE INDEX `idx_sessions_user_id` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_sessions_expires_at` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_users_role_id` ON `users` (`role_id`);--> statement-breakpoint
CREATE INDEX `idx_users_is_active` ON `users` (`is_active`);--> statement-breakpoint
CREATE INDEX `idx_products_category_id` ON `products` (`category_id`);--> statement-breakpoint
CREATE INDEX `idx_products_active_stock` ON `products` (`is_active`,`stock_quantity`);--> statement-breakpoint
CREATE INDEX `idx_products_name` ON `products` (`name`);--> statement-breakpoint
CREATE INDEX `idx_inventory_movements_product_created` ON `inventory_movements` (`product_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_inventory_movements_order_id` ON `inventory_movements` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_inventory_movements_actor_id` ON `inventory_movements` (`actor_id`);--> statement-breakpoint
CREATE INDEX `idx_order_items_order_id` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_order_items_product_id` ON `order_items` (`product_id`);--> statement-breakpoint
CREATE INDEX `idx_orders_created_at` ON `orders` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_orders_status_created_at` ON `orders` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_orders_cashier_id` ON `orders` (`cashier_id`);--> statement-breakpoint
CREATE INDEX `idx_audit_logs_module_created` ON `audit_logs` (`module`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_logs_user_created` ON `audit_logs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_logs_created_at` ON `audit_logs` (`created_at`);