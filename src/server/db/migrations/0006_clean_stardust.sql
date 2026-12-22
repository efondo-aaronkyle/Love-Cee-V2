ALTER TABLE `schedules` ADD `order_payload` json;--> statement-breakpoint
ALTER TABLE `schedules` ADD `linked_order_id` int unsigned;--> statement-breakpoint
ALTER TABLE `schedules` ADD CONSTRAINT `schedules_linked_order_id_orders_id_fk` FOREIGN KEY (`linked_order_id`) REFERENCES `orders`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_schedules_linked_order_id` ON `schedules` (`linked_order_id`);