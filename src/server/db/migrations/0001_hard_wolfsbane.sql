CREATE TABLE `cookie_boxes` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` varchar(255),
	`capacity` int unsigned NOT NULL,
	`pricing_mode` enum('fixed','sum_minus_discount') NOT NULL DEFAULT 'sum_minus_discount',
	`fixed_price_cents` int unsigned NOT NULL DEFAULT 0,
	`discount_cents` int unsigned NOT NULL DEFAULT 0,
	`max_per_flavor` int unsigned,
	`sort_order` int unsigned NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cookie_boxes_id` PRIMARY KEY(`id`),
	CONSTRAINT `chk_cookie_boxes_capacity_min` CHECK(`cookie_boxes`.`capacity` >= 2),
	CONSTRAINT `chk_cookie_boxes_fixed_price_non_negative` CHECK(`cookie_boxes`.`fixed_price_cents` >= 0),
	CONSTRAINT `chk_cookie_boxes_discount_non_negative` CHECK(`cookie_boxes`.`discount_cents` >= 0)
);
--> statement-breakpoint
CREATE TABLE `order_boxes` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`order_id` int unsigned NOT NULL,
	`cookie_box_id` int unsigned,
	`box_name` varchar(120) NOT NULL,
	`capacity` int unsigned NOT NULL,
	`pricing_mode` enum('fixed','sum_minus_discount') NOT NULL,
	`quantity` int unsigned NOT NULL,
	`unit_price_cents` int unsigned NOT NULL,
	`line_total_cents` int unsigned NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_boxes_id` PRIMARY KEY(`id`),
	CONSTRAINT `chk_order_boxes_capacity_min` CHECK(`order_boxes`.`capacity` >= 2),
	CONSTRAINT `chk_order_boxes_quantity_positive` CHECK(`order_boxes`.`quantity` > 0),
	CONSTRAINT `chk_order_boxes_unit_price_non_negative` CHECK(`order_boxes`.`unit_price_cents` >= 0),
	CONSTRAINT `chk_order_boxes_line_total_non_negative` CHECK(`order_boxes`.`line_total_cents` >= 0)
);
--> statement-breakpoint
ALTER TABLE `order_items` ADD `order_box_id` int unsigned;--> statement-breakpoint
ALTER TABLE `order_boxes` ADD CONSTRAINT `order_boxes_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_boxes` ADD CONSTRAINT `order_boxes_cookie_box_id_cookie_boxes_id_fk` FOREIGN KEY (`cookie_box_id`) REFERENCES `cookie_boxes`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_cookie_boxes_active_sort` ON `cookie_boxes` (`is_active`,`sort_order`);--> statement-breakpoint
CREATE INDEX `idx_order_boxes_order_id` ON `order_boxes` (`order_id`);--> statement-breakpoint
CREATE INDEX `idx_order_boxes_cookie_box_id` ON `order_boxes` (`cookie_box_id`);--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_box_id_order_boxes_id_fk` FOREIGN KEY (`order_box_id`) REFERENCES `order_boxes`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_order_items_order_box_id` ON `order_items` (`order_box_id`);