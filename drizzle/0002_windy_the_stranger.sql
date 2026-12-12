CREATE TABLE `accommodationInventory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` enum('sofa','tent') NOT NULL,
	`nameEl` varchar(100) NOT NULL,
	`nameEn` varchar(100) NOT NULL,
	`capacity` int NOT NULL,
	`isUnlimited` boolean NOT NULL DEFAULT false,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `accommodationInventory_id` PRIMARY KEY(`id`),
	CONSTRAINT `accommodationInventory_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `bookingAllocations` ADD CONSTRAINT `bookingAllocations_bookingId_bookings_id_fk` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookingAllocations` ADD CONSTRAINT `bookingAllocations_roomId_rooms_id_fk` FOREIGN KEY (`roomId`) REFERENCES `rooms`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookingGuests` ADD CONSTRAINT `bookingGuests_bookingId_bookings_id_fk` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookingGuests` ADD CONSTRAINT `bookingGuests_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_ownerUserId_users_id_fk` FOREIGN KEY (`ownerUserId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `deviceSubscriptions` ADD CONSTRAINT `deviceSubscriptions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `foodOrderItems` ADD CONSTRAINT `foodOrderItems_foodOrderId_foodOrders_id_fk` FOREIGN KEY (`foodOrderId`) REFERENCES `foodOrders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `foodOrderItems` ADD CONSTRAINT `foodOrderItems_menuItemId_menuItems_id_fk` FOREIGN KEY (`menuItemId`) REFERENCES `menuItems`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `foodOrders` ADD CONSTRAINT `foodOrders_bookingId_bookings_id_fk` FOREIGN KEY (`bookingId`) REFERENCES `bookings`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `foodOrders` ADD CONSTRAINT `foodOrders_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `friendships` ADD CONSTRAINT `friendships_requesterUserId_users_id_fk` FOREIGN KEY (`requesterUserId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `friendships` ADD CONSTRAINT `friendships_addresseeUserId_users_id_fk` FOREIGN KEY (`addresseeUserId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notificationDeliveries` ADD CONSTRAINT `notificationDeliveries_recipientUserId_users_id_fk` FOREIGN KEY (`recipientUserId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `operationalRecipientCategories` ADD CONSTRAINT `operationalRecipientCategories_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `operationalRecipientCategories` ADD CONSTRAINT `op_recipient_category_fk` FOREIGN KEY (`categoryId`) REFERENCES `notificationCategories`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `routes` ADD CONSTRAINT `routes_contributorUserId_users_id_fk` FOREIGN KEY (`contributorUserId`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `savedRoutes` ADD CONSTRAINT `savedRoutes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `savedRoutes` ADD CONSTRAINT `savedRoutes_routeId_routes_id_fk` FOREIGN KEY (`routeId`) REFERENCES `routes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `userRoles` ADD CONSTRAINT `userRoles_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;
