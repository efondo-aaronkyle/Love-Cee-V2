ALTER TABLE `categories` ADD `sku_prefix` varchar(8);--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `uq_categories_sku_prefix` UNIQUE(`sku_prefix`);