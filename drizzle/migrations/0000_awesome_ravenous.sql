CREATE TABLE "accommodationInventory" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(16) NOT NULL,
	"nameEl" varchar(100) NOT NULL,
	"nameEn" varchar(100) NOT NULL,
	"capacity" integer NOT NULL,
	"isUnlimited" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "accommodationInventory_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "bookingAllocations" (
	"id" serial PRIMARY KEY NOT NULL,
	"bookingId" integer NOT NULL,
	"roomId" integer NOT NULL,
	"bedCount" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookingGuests" (
	"id" serial PRIMARY KEY NOT NULL,
	"bookingId" integer NOT NULL,
	"userId" integer,
	"name" varchar(180),
	"accommodationType" varchar(16) NOT NULL,
	"invitationStatus" varchar(16) DEFAULT 'none' NOT NULL,
	"isOrganizer" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookingVerificationHolds" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" varchar(64) NOT NULL,
	"codeHash" varchar(128) NOT NULL,
	"ownerUserId" integer,
	"type" varchar(16) NOT NULL,
	"groupName" varchar(180),
	"organizerName" varchar(180) NOT NULL,
	"organizerEmail" varchar(320) NOT NULL,
	"organizerPhone" varchar(48) NOT NULL,
	"arrivalDate" date NOT NULL,
	"departureDate" date NOT NULL,
	"beds" integer DEFAULT 0 NOT NULL,
	"sofas" integer DEFAULT 0 NOT NULL,
	"tents" integer DEFAULT 0 NOT NULL,
	"adults" integer DEFAULT 0 NOT NULL,
	"children" integer DEFAULT 0 NOT NULL,
	"allocationPreference" text,
	"notes" text,
	"guests" jsonb,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookingVerificationHolds_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference" varchar(20) NOT NULL,
	"type" varchar(16) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"ownerUserId" integer,
	"groupName" varchar(180),
	"organizerName" varchar(180) NOT NULL,
	"organizerEmail" varchar(320),
	"organizerPhone" varchar(48),
	"arrivalDate" date NOT NULL,
	"departureDate" date NOT NULL,
	"beds" integer DEFAULT 0 NOT NULL,
	"sofas" integer DEFAULT 0 NOT NULL,
	"tents" integer DEFAULT 0 NOT NULL,
	"adults" integer DEFAULT 0 NOT NULL,
	"children" integer DEFAULT 0 NOT NULL,
	"allocationPreference" text,
	"notes" text,
	"invitationToken" varchar(64),
	"managementToken" varchar(64),
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_reference_unique" UNIQUE("reference"),
	CONSTRAINT "bookings_invitationToken_unique" UNIQUE("invitationToken"),
	CONSTRAINT "bookings_managementToken_unique" UNIQUE("managementToken")
);
--> statement-breakpoint
CREATE TABLE "classicAdminCredentials" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"username" varchar(80) NOT NULL,
	"passwordHash" varchar(256) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classicAdminCredentials_userId_unique" UNIQUE("userId"),
	CONSTRAINT "classicAdminCredentials_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "deviceSubscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"operationalRecipientId" integer,
	"endpoint" text NOT NULL,
	"p256dh" text,
	"auth" text,
	"platform" varchar(80),
	"enabled" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "foodOrderItems" (
	"id" serial PRIMARY KEY NOT NULL,
	"foodOrderId" integer NOT NULL,
	"menuItemId" integer NOT NULL,
	"quantity" integer NOT NULL,
	"unitPriceCents" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "foodOrders" (
	"id" serial PRIMARY KEY NOT NULL,
	"bookingId" integer,
	"userId" integer,
	"contactName" varchar(180) NOT NULL,
	"contactEmail" varchar(320),
	"serviceDate" date NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"notes" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "friendships" (
	"id" serial PRIMARY KEY NOT NULL,
	"requesterUserId" integer NOT NULL,
	"addresseeUserId" integer NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "galleryItems" (
	"id" serial PRIMARY KEY NOT NULL,
	"imageUrl" text NOT NULL,
	"captionEl" varchar(200),
	"captionEn" varchar(200),
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menuItems" (
	"id" serial PRIMARY KEY NOT NULL,
	"nameEl" varchar(160) NOT NULL,
	"nameEn" varchar(160) NOT NULL,
	"descriptionEl" text,
	"descriptionEn" text,
	"priceCents" integer NOT NULL,
	"imageUrl" text,
	"mealPeriod" varchar(16) DEFAULT 'any' NOT NULL,
	"availableFrom" date,
	"availableUntil" date,
	"maximumQuantity" integer,
	"preorderCutoffHours" integer,
	"active" boolean DEFAULT true NOT NULL,
	"deletedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notificationCategories" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(64) NOT NULL,
	"labelEl" varchar(120) NOT NULL,
	"labelEn" varchar(120) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "notificationCategories_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "notificationDeliveries" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipientUserId" integer,
	"operationalRecipientId" integer,
	"categoryCode" varchar(64) NOT NULL,
	"channel" varchar(16) NOT NULL,
	"title" varchar(180) NOT NULL,
	"content" text NOT NULL,
	"status" varchar(16) DEFAULT 'queued' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "operationalRecipientCategories" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"categoryId" integer NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "operationalRecipientPreferences" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipientId" integer NOT NULL,
	"categoryId" integer NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "operationalRecipients" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer,
	"name" varchar(180) NOT NULL,
	"email" varchar(320) NOT NULL,
	"emailEnabled" boolean DEFAULT true NOT NULL,
	"pushEnabled" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "operationalRecipients_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "operationalSchedules" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(80) NOT NULL,
	"cronExpression" varchar(80) NOT NULL,
	"scheduleCronTaskUid" varchar(65),
	"lastRunDate" varchar(10),
	"active" boolean DEFAULT true NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "operationalSchedules_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "refugeInformation" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" varchar(80) NOT NULL,
	"valueEl" text NOT NULL,
	"valueEn" text NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refugeInformation_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(32) NOT NULL,
	"nameEl" varchar(100) NOT NULL,
	"nameEn" varchar(100) NOT NULL,
	"bedCapacity" integer NOT NULL,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "rooms_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "routes" (
	"id" serial PRIMARY KEY NOT NULL,
	"contributorUserId" integer,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"titleEl" varchar(180) NOT NULL,
	"titleEn" varchar(180) NOT NULL,
	"descriptionEl" text,
	"descriptionEn" text,
	"distanceKm" integer,
	"durationMinutes" integer,
	"difficulty" varchar(16),
	"elevationMeters" integer,
	"startNameEl" varchar(180),
	"startNameEn" varchar(180),
	"startLat" varchar(32),
	"startLng" varchar(32),
	"notesEl" text,
	"notesEn" text,
	"externalUrl" text,
	"photoUrl" text,
	"futureGpxUrl" text,
	"futureGeometry" jsonb,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "savedRoutes" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"routeId" integer NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "userRoles" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"role" varchar(32) NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"openId" varchar(128) NOT NULL,
	"name" text,
	"email" varchar(320),
	"passwordHash" varchar(256),
	"phone" varchar(48),
	"emailVerified" boolean DEFAULT false NOT NULL,
	"loginMethod" varchar(64),
	"role" varchar(16) DEFAULT 'user' NOT NULL,
	"avatarUrl" text,
	"visitVisibility" varchar(16) DEFAULT 'friends' NOT NULL,
	"operationalRecipient" boolean DEFAULT false NOT NULL,
	"operationalPushEnabled" boolean DEFAULT true NOT NULL,
	"operationalEmailEnabled" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_openId_unique" UNIQUE("openId"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "bookingAllocations" ADD CONSTRAINT "bookingAllocations_bookingId_bookings_id_fk" FOREIGN KEY ("bookingId") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookingAllocations" ADD CONSTRAINT "bookingAllocations_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "public"."rooms"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookingGuests" ADD CONSTRAINT "bookingGuests_bookingId_bookings_id_fk" FOREIGN KEY ("bookingId") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookingGuests" ADD CONSTRAINT "bookingGuests_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookingVerificationHolds" ADD CONSTRAINT "bookingVerificationHolds_ownerUserId_users_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_ownerUserId_users_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classicAdminCredentials" ADD CONSTRAINT "classicAdminCredentials_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deviceSubscriptions" ADD CONSTRAINT "deviceSubscriptions_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deviceSubscriptions" ADD CONSTRAINT "deviceSubscriptions_operationalRecipientId_operationalRecipients_id_fk" FOREIGN KEY ("operationalRecipientId") REFERENCES "public"."operationalRecipients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foodOrderItems" ADD CONSTRAINT "foodOrderItems_foodOrderId_foodOrders_id_fk" FOREIGN KEY ("foodOrderId") REFERENCES "public"."foodOrders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foodOrderItems" ADD CONSTRAINT "foodOrderItems_menuItemId_menuItems_id_fk" FOREIGN KEY ("menuItemId") REFERENCES "public"."menuItems"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foodOrders" ADD CONSTRAINT "foodOrders_bookingId_bookings_id_fk" FOREIGN KEY ("bookingId") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foodOrders" ADD CONSTRAINT "foodOrders_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_requesterUserId_users_id_fk" FOREIGN KEY ("requesterUserId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_addresseeUserId_users_id_fk" FOREIGN KEY ("addresseeUserId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificationDeliveries" ADD CONSTRAINT "notificationDeliveries_recipientUserId_users_id_fk" FOREIGN KEY ("recipientUserId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificationDeliveries" ADD CONSTRAINT "notificationDeliveries_operationalRecipientId_operationalRecipients_id_fk" FOREIGN KEY ("operationalRecipientId") REFERENCES "public"."operationalRecipients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalRecipientCategories" ADD CONSTRAINT "operationalRecipientCategories_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalRecipientCategories" ADD CONSTRAINT "operationalRecipientCategories_categoryId_notificationCategories_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."notificationCategories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalRecipientPreferences" ADD CONSTRAINT "operationalRecipientPreferences_recipientId_operationalRecipients_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."operationalRecipients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalRecipientPreferences" ADD CONSTRAINT "operationalRecipientPreferences_categoryId_notificationCategories_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."notificationCategories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalRecipients" ADD CONSTRAINT "operationalRecipients_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_contributorUserId_users_id_fk" FOREIGN KEY ("contributorUserId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savedRoutes" ADD CONSTRAINT "savedRoutes_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savedRoutes" ADD CONSTRAINT "savedRoutes_routeId_routes_id_fk" FOREIGN KEY ("routeId") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "userRoles" ADD CONSTRAINT "userRoles_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_room_unique" ON "bookingAllocations" USING btree ("bookingId","roomId");--> statement-breakpoint
CREATE INDEX "booking_guest_booking_idx" ON "bookingGuests" USING btree ("bookingId");--> statement-breakpoint
CREATE INDEX "booking_guest_user_idx" ON "bookingGuests" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "booking_hold_expiry_idx" ON "bookingVerificationHolds" USING btree ("expiresAt");--> statement-breakpoint
CREATE INDEX "booking_hold_stay_idx" ON "bookingVerificationHolds" USING btree ("arrivalDate","departureDate","expiresAt");--> statement-breakpoint
CREATE INDEX "booking_stay_idx" ON "bookings" USING btree ("arrivalDate","departureDate","status");--> statement-breakpoint
CREATE INDEX "booking_owner_idx" ON "bookings" USING btree ("ownerUserId");--> statement-breakpoint
CREATE INDEX "device_user_idx" ON "deviceSubscriptions" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "food_order_item_unique" ON "foodOrderItems" USING btree ("foodOrderId","menuItemId");--> statement-breakpoint
CREATE INDEX "food_service_idx" ON "foodOrders" USING btree ("serviceDate","status");--> statement-breakpoint
CREATE INDEX "food_booking_idx" ON "foodOrders" USING btree ("bookingId");--> statement-breakpoint
CREATE UNIQUE INDEX "friend_pair_unique" ON "friendships" USING btree ("requesterUserId","addresseeUserId");--> statement-breakpoint
CREATE INDEX "menu_active_idx" ON "menuItems" USING btree ("active","availableFrom","availableUntil");--> statement-breakpoint
CREATE INDEX "delivery_recipient_idx" ON "notificationDeliveries" USING btree ("recipientUserId","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "recipient_category_unique" ON "operationalRecipientCategories" USING btree ("userId","categoryId");--> statement-breakpoint
CREATE UNIQUE INDEX "operational_recipient_pref_unique" ON "operationalRecipientPreferences" USING btree ("recipientId","categoryId");--> statement-breakpoint
CREATE INDEX "operational_recipient_user_idx" ON "operationalRecipients" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "route_status_idx" ON "routes" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_route_unique" ON "savedRoutes" USING btree ("userId","routeId");--> statement-breakpoint
CREATE UNIQUE INDEX "user_role_unique" ON "userRoles" USING btree ("userId","role");