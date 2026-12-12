CREATE TABLE `bookingVerificationHolds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(64) NOT NULL,
	`codeHash` varchar(128) NOT NULL,
	`ownerUserId` int,
	`type` enum('individual','group') NOT NULL,
	`groupName` varchar(180),
	`organizerName` varchar(180) NOT NULL,
	`organizerEmail` varchar(320) NOT NULL,
	`organizerPhone` varchar(48) NOT NULL,
	`arrivalDate` date NOT NULL,
	`departureDate` date NOT NULL,
	`beds` int NOT NULL DEFAULT 0,
	`sofas` int NOT NULL DEFAULT 0,
	`tents` int NOT NULL DEFAULT 0,
	`adults` int NOT NULL DEFAULT 0,
	`children` int NOT NULL DEFAULT 0,
	`allocationPreference` text,
	`notes` text,
	`guests` json,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bookingVerificationHolds_id` PRIMARY KEY(`id`),
	CONSTRAINT `bookingVerificationHolds_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `classicAdminCredentials` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`username` varchar(80) NOT NULL,
	`passwordHash` varchar(256) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `classicAdminCredentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `classicAdminCredentials_userId_unique` UNIQUE(`userId`),
	CONSTRAINT `classicAdminCredentials_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `operationalRecipientPreferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recipientId` int NOT NULL,
	`categoryId` int NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	CONSTRAINT `operationalRecipientPreferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `operational_recipient_pref_unique` UNIQUE(`recipientId`,`categoryId`)
);
--> statement-breakpoint
CREATE TABLE `operationalRecipients` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`name` varchar(180) NOT NULL,
	`email` varchar(320) NOT NULL,
	`emailEnabled` boolean NOT NULL DEFAULT true,
	`pushEnabled` boolean NOT NULL DEFAULT true,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `operationalRecipients_id` PRIMARY KEY(`id`),
	CONSTRAINT `operationalRecipients_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `notificationDeliveries` DROP FOREIGN KEY `notificationDeliveries_recipientUserId_users_id_fk`;
--> statement-breakpoint
ALTER TABLE `notificationDeliveries` MODIFY COLUMN `recipientUserId` int;--> statement-breakpoint
ALTER TABLE `deviceSubscriptions` ADD `operationalRecipientId` int;--> statement-breakpoint
ALTER TABLE `notificationDeliveries` ADD `operationalRecipientId` int;--> statement-breakpoint
ALTER TABLE `users` ADD `phone` varchar(48);--> statement-breakpoint
ALTER TABLE `users` ADD `emailVerified` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `bookingVerificationHolds` ADD CONSTRAINT `bookingVerificationHolds_ownerUserId_users_id_fk` FOREIGN KEY (`ownerUserId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `classicAdminCredentials` ADD CONSTRAINT `classicAdminCredentials_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `operationalRecipientPreferences` ADD CONSTRAINT `op_recipient_pref_recipient_fk` FOREIGN KEY (`recipientId`) REFERENCES `operationalRecipients`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `operationalRecipientPreferences` ADD CONSTRAINT `op_recipient_pref_category_fk` FOREIGN KEY (`categoryId`) REFERENCES `notificationCategories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `operationalRecipients` ADD CONSTRAINT `operationalRecipients_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `booking_hold_expiry_idx` ON `bookingVerificationHolds` (`expiresAt`);--> statement-breakpoint
CREATE INDEX `booking_hold_stay_idx` ON `bookingVerificationHolds` (`arrivalDate`,`departureDate`,`expiresAt`);--> statement-breakpoint
CREATE INDEX `operational_recipient_user_idx` ON `operationalRecipients` (`userId`);--> statement-breakpoint
ALTER TABLE `deviceSubscriptions` ADD CONSTRAINT `device_op_recipient_fk` FOREIGN KEY (`operationalRecipientId`) REFERENCES `operationalRecipients`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notificationDeliveries` ADD CONSTRAINT `delivery_op_recipient_fk` FOREIGN KEY (`operationalRecipientId`) REFERENCES `operationalRecipients`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notificationDeliveries` ADD CONSTRAINT `delivery_user_fk` FOREIGN KEY (`recipientUserId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;
