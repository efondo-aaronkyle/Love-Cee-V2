CREATE TABLE `expenses` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`title` varchar(160) NOT NULL,
	`category` enum('ingredients','packaging','booth_rent','delivery','utilities','other') NOT NULL DEFAULT 'ingredients',
	`payment_method` enum('cash','gcash','bank_transfer') NOT NULL DEFAULT 'cash',
	`amount_cents` int unsigned NOT NULL,
	`expense_date` varchar(10) NOT NULL,
	`vendor` varchar(120),
	`notes` varchar(500),
	`recorded_by_id` int unsigned,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `expenses_id` PRIMARY KEY(`id`),
	CONSTRAINT `chk_expenses_amount_positive` CHECK(`expenses`.`amount_cents` > 0)
);
--> statement-breakpoint
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_recorded_by_id_users_id_fk` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_expenses_date` ON `expenses` (`expense_date`);--> statement-breakpoint
CREATE INDEX `idx_expenses_category_date` ON `expenses` (`category`,`expense_date`);--> statement-breakpoint
CREATE INDEX `idx_expenses_recorded_by` ON `expenses` (`recorded_by_id`);