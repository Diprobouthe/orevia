ALTER TABLE `bookings` ADD `managementToken` varchar(64);--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_managementToken_unique` UNIQUE(`managementToken`);