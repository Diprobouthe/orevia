CREATE TABLE `bookingAllocations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` int NOT NULL,
	`roomId` int NOT NULL,
	`bedCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bookingAllocations_id` PRIMARY KEY(`id`),
	CONSTRAINT `booking_room_unique` UNIQUE(`bookingId`,`roomId`)
);
--> statement-breakpoint
CREATE TABLE `bookingGuests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` int NOT NULL,
	`userId` int,
	`name` varchar(180),
	`accommodationType` enum('bed','sofa','tent') NOT NULL,
	`invitationStatus` enum('none','invited','joined') NOT NULL DEFAULT 'none',
	`isOrganizer` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bookingGuests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(20) NOT NULL,
	`type` enum('individual','group','admin') NOT NULL,
	`status` enum('pending','confirmed','cancelled') NOT NULL DEFAULT 'pending',
	`ownerUserId` int,
	`groupName` varchar(180),
	`organizerName` varchar(180) NOT NULL,
	`organizerEmail` varchar(320),
	`organizerPhone` varchar(48),
	`arrivalDate` date NOT NULL,
	`departureDate` date NOT NULL,
	`beds` int NOT NULL DEFAULT 0,
	`sofas` int NOT NULL DEFAULT 0,
	`tents` int NOT NULL DEFAULT 0,
	`adults` int NOT NULL DEFAULT 0,
	`children` int NOT NULL DEFAULT 0,
	`allocationPreference` text,
	`notes` text,
	`invitationToken` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bookings_id` PRIMARY KEY(`id`),
	CONSTRAINT `bookings_reference_unique` UNIQUE(`reference`),
	CONSTRAINT `bookings_invitationToken_unique` UNIQUE(`invitationToken`)
);
--> statement-breakpoint
CREATE TABLE `deviceSubscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text,
	`auth` text,
	`platform` varchar(80),
	`enabled` boolean NOT NULL DEFAULT true,
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deviceSubscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `foodOrderItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`foodOrderId` int NOT NULL,
	`menuItemId` int NOT NULL,
	`quantity` int NOT NULL,
	`unitPriceCents` int NOT NULL,
	CONSTRAINT `foodOrderItems_id` PRIMARY KEY(`id`),
	CONSTRAINT `food_order_item_unique` UNIQUE(`foodOrderId`,`menuItemId`)
);
--> statement-breakpoint
CREATE TABLE `foodOrders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` int,
	`userId` int,
	`contactName` varchar(180) NOT NULL,
	`contactEmail` varchar(320),
	`serviceDate` date NOT NULL,
	`status` enum('pending','confirmed','cancelled') NOT NULL DEFAULT 'pending',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `foodOrders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `friendships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`requesterUserId` int NOT NULL,
	`addresseeUserId` int NOT NULL,
	`status` enum('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `friendships_id` PRIMARY KEY(`id`),
	CONSTRAINT `friend_pair_unique` UNIQUE(`requesterUserId`,`addresseeUserId`)
);
--> statement-breakpoint
CREATE TABLE `galleryItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`imageUrl` text NOT NULL,
	`captionEl` varchar(200),
	`captionEn` varchar(200),
	`sortOrder` int NOT NULL DEFAULT 0,
	`visible` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `galleryItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `menuItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nameEl` varchar(160) NOT NULL,
	`nameEn` varchar(160) NOT NULL,
	`descriptionEl` text,
	`descriptionEn` text,
	`priceCents` int NOT NULL,
	`imageUrl` text,
	`mealPeriod` enum('breakfast','lunch','dinner','any') NOT NULL DEFAULT 'any',
	`availableFrom` date,
	`availableUntil` date,
	`maximumQuantity` int,
	`preorderCutoffHours` int,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `menuItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notificationCategories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`labelEl` varchar(120) NOT NULL,
	`labelEn` varchar(120) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `notificationCategories_id` PRIMARY KEY(`id`),
	CONSTRAINT `notificationCategories_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `notificationDeliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recipientUserId` int NOT NULL,
	`categoryCode` varchar(64) NOT NULL,
	`channel` enum('push','email','owner') NOT NULL,
	`title` varchar(180) NOT NULL,
	`content` text NOT NULL,
	`status` enum('queued','sent','failed','skipped') NOT NULL DEFAULT 'queued',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notificationDeliveries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `operationalRecipientCategories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`categoryId` int NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	CONSTRAINT `operationalRecipientCategories_id` PRIMARY KEY(`id`),
	CONSTRAINT `recipient_category_unique` UNIQUE(`userId`,`categoryId`)
);
--> statement-breakpoint
CREATE TABLE `operationalSchedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(80) NOT NULL,
	`cronExpression` varchar(80) NOT NULL,
	`schedule_cron_task_uid` varchar(65),
	`active` boolean NOT NULL DEFAULT true,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `operationalSchedules_id` PRIMARY KEY(`id`),
	CONSTRAINT `operationalSchedules_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `refugeInformation` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(80) NOT NULL,
	`valueEl` text NOT NULL,
	`valueEn` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `refugeInformation_id` PRIMARY KEY(`id`),
	CONSTRAINT `refugeInformation_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`nameEl` varchar(100) NOT NULL,
	`nameEn` varchar(100) NOT NULL,
	`bedCapacity` int NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `rooms_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `routes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`contributorUserId` int,
	`status` enum('draft','pending','published','rejected') NOT NULL DEFAULT 'draft',
	`titleEl` varchar(180) NOT NULL,
	`titleEn` varchar(180) NOT NULL,
	`descriptionEl` text,
	`descriptionEn` text,
	`distanceKm` int,
	`durationMinutes` int,
	`difficulty` enum('easy','moderate','challenging','expert'),
	`elevationMeters` int,
	`startNameEl` varchar(180),
	`startNameEn` varchar(180),
	`startLat` varchar(32),
	`startLng` varchar(32),
	`notesEl` text,
	`notesEn` text,
	`externalUrl` text,
	`photoUrl` text,
	`futureGpxUrl` text,
	`futureGeometry` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `routes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `savedRoutes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`routeId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `savedRoutes_id` PRIMARY KEY(`id`),
	CONSTRAINT `saved_route_unique` UNIQUE(`userId`,`routeId`)
);
--> statement-breakpoint
CREATE TABLE `userRoles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`role` enum('routeContributor') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `userRoles_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_role_unique` UNIQUE(`userId`,`role`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `avatarUrl` text;--> statement-breakpoint
ALTER TABLE `users` ADD `visitVisibility` enum('nobody','friends','extended') DEFAULT 'friends' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `operationalRecipient` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `operationalEmailEnabled` boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `booking_guest_booking_idx` ON `bookingGuests` (`bookingId`);--> statement-breakpoint
CREATE INDEX `booking_guest_user_idx` ON `bookingGuests` (`userId`);--> statement-breakpoint
CREATE INDEX `booking_stay_idx` ON `bookings` (`arrivalDate`,`departureDate`,`status`);--> statement-breakpoint
CREATE INDEX `booking_owner_idx` ON `bookings` (`ownerUserId`);--> statement-breakpoint
CREATE INDEX `device_user_idx` ON `deviceSubscriptions` (`userId`);--> statement-breakpoint
CREATE INDEX `food_service_idx` ON `foodOrders` (`serviceDate`,`status`);--> statement-breakpoint
CREATE INDEX `food_booking_idx` ON `foodOrders` (`bookingId`);--> statement-breakpoint
CREATE INDEX `menu_active_idx` ON `menuItems` (`active`,`availableFrom`,`availableUntil`);--> statement-breakpoint
CREATE INDEX `delivery_recipient_idx` ON `notificationDeliveries` (`recipientUserId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `route_status_idx` ON `routes` (`status`);