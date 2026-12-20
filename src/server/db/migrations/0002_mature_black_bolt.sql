CREATE TABLE `schedules` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`title` varchar(160) NOT NULL,
	`event_type` enum('delivery','booth','prep','other') NOT NULL DEFAULT 'delivery',
	`status` enum('upcoming','completed','cancelled') NOT NULL DEFAULT 'upcoming',
	`scheduled_date` varchar(10) NOT NULL,
	`start_time` varchar(5),
	`end_time` varchar(5),
	`location` varchar(180),
	`contact_name` varchar(120),
	`notes` varchar(500),
	`remind_before_hours` int unsigned NOT NULL DEFAULT 24,
	`created_by_id` int unsigned,
	`completed_at` timestamp,
	`deleted_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `schedules_id` PRIMARY KEY(`id`),
	CONSTRAINT `chk_schedules_remind_hours_non_negative` CHECK(`schedules`.`remind_before_hours` >= 0)
);
--> statement-breakpoint
ALTER TABLE `schedules` ADD CONSTRAINT `schedules_created_by_id_users_id_fk` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_schedules_date_status` ON `schedules` (`scheduled_date`,`status`);--> statement-breakpoint
CREATE INDEX `idx_schedules_type_date` ON `schedules` (`event_type`,`scheduled_date`);--> statement-breakpoint
CREATE INDEX `idx_schedules_created_by` ON `schedules` (`created_by_id`);