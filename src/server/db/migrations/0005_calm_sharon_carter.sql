CREATE TABLE `auth_challenges` (
	`id` varchar(64) NOT NULL,
	`user_id` int unsigned,
	`purpose` enum('passkey_register','passkey_login') NOT NULL,
	`challenge` varchar(255) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`consumed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auth_challenges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_mfa_recovery_codes` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_id` int unsigned NOT NULL,
	`code_hash` varchar(255) NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_mfa_recovery_codes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_passkeys` (
	`id` varchar(255) NOT NULL,
	`user_id` int unsigned NOT NULL,
	`name` varchar(100) NOT NULL,
	`public_key` text NOT NULL,
	`counter` bigint unsigned NOT NULL DEFAULT 0,
	`device_type` varchar(32) NOT NULL,
	`backed_up` boolean NOT NULL DEFAULT false,
	`transports` json,
	`last_used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_passkeys_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `totp_secret_encrypted` varchar(255);--> statement-breakpoint
ALTER TABLE `users` ADD `totp_enabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `totp_enabled_at` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD `totp_last_used_step` int unsigned;--> statement-breakpoint
ALTER TABLE `auth_challenges` ADD CONSTRAINT `auth_challenges_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_mfa_recovery_codes` ADD CONSTRAINT `user_mfa_recovery_codes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_passkeys` ADD CONSTRAINT `user_passkeys_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_auth_challenges_purpose_exp` ON `auth_challenges` (`purpose`,`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_auth_challenges_user_id` ON `auth_challenges` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_mfa_recovery_user_used` ON `user_mfa_recovery_codes` (`user_id`,`used_at`);--> statement-breakpoint
CREATE INDEX `idx_user_passkeys_user_id` ON `user_passkeys` (`user_id`);