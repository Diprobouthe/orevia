CREATE TABLE "shelterAdminMembers" (
	"id" serial PRIMARY KEY NOT NULL,
	"shelterId" integer NOT NULL,
	"userId" integer NOT NULL,
	"role" varchar(32) DEFAULT 'admin' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shelters" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(180) NOT NULL,
	"slug" varchar(120) NOT NULL,
	"shortDescription" text,
	"fullDescription" text,
	"region" varchar(180),
	"latitude" varchar(32),
	"longitude" varchar(32),
	"altitudeMeters" integer,
	"contactPhone" varchar(48),
	"publicEmail" varchar(320),
	"websiteUrl" text,
	"externalLinks" jsonb,
	"coverImageUrl" text,
	"active" boolean DEFAULT true NOT NULL,
	"isDefault" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shelters_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
INSERT INTO "shelters" ("id", "name", "slug", "shortDescription", "fullDescription", "region", "altitudeMeters", "active", "isDefault")
VALUES (1, 'Καταφύγιο Μαινάλου | Mainalo Refuge', 'mainalo-refuge', 'Το υπάρχον καταφύγιο της πλατφόρμας.', 'Το υπάρχον καταφύγιο της πλατφόρμας μεταφέρθηκε ως το πρώτο ενεργό καταφύγιο.', 'Μαίναλο, Αρκαδία', NULL, true, true)
ON CONFLICT ("slug") DO UPDATE SET "isDefault" = true, "active" = true;
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('"shelters"', 'id'), GREATEST((SELECT COALESCE(MAX("id"), 1) FROM "shelters"), 1), true);
--> statement-breakpoint
ALTER TABLE "accommodationInventory" DROP CONSTRAINT "accommodationInventory_code_unique";--> statement-breakpoint
ALTER TABLE "operationalRecipients" DROP CONSTRAINT "operationalRecipients_email_unique";--> statement-breakpoint
ALTER TABLE "operationalSchedules" DROP CONSTRAINT "operationalSchedules_name_unique";--> statement-breakpoint
ALTER TABLE "refugeInformation" DROP CONSTRAINT "refugeInformation_key_unique";--> statement-breakpoint
ALTER TABLE "rooms" DROP CONSTRAINT "rooms_code_unique";--> statement-breakpoint
DROP INDEX "booking_hold_expiry_idx";--> statement-breakpoint
DROP INDEX "booking_hold_stay_idx";--> statement-breakpoint
DROP INDEX "booking_stay_idx";--> statement-breakpoint
DROP INDEX "food_service_idx";--> statement-breakpoint
DROP INDEX "menu_active_idx";--> statement-breakpoint
DROP INDEX "delivery_recipient_idx";--> statement-breakpoint
DROP INDEX "operational_recipient_user_idx";--> statement-breakpoint
DROP INDEX "route_status_idx";--> statement-breakpoint
ALTER TABLE "accommodationInventory" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookingVerificationHolds" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "foodOrders" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "galleryItems" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "menuItems" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "notificationDeliveries" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "operationalRecipients" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "operationalSchedules" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "refugeInformation" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "routes" ADD COLUMN "shelterId" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "shelterAdminMembers" ADD CONSTRAINT "shelterAdminMembers_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shelterAdminMembers" ADD CONSTRAINT "shelterAdminMembers_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_admin_member_unique" ON "shelterAdminMembers" USING btree ("shelterId","userId");--> statement-breakpoint
CREATE INDEX "shelter_admin_user_idx" ON "shelterAdminMembers" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "shelter_active_idx" ON "shelters" USING btree ("active","name");--> statement-breakpoint
ALTER TABLE "accommodationInventory" ADD CONSTRAINT "accommodationInventory_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookingVerificationHolds" ADD CONSTRAINT "bookingVerificationHolds_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foodOrders" ADD CONSTRAINT "foodOrders_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "galleryItems" ADD CONSTRAINT "galleryItems_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menuItems" ADD CONSTRAINT "menuItems_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificationDeliveries" ADD CONSTRAINT "notificationDeliveries_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalRecipients" ADD CONSTRAINT "operationalRecipients_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operationalSchedules" ADD CONSTRAINT "operationalSchedules_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refugeInformation" ADD CONSTRAINT "refugeInformation_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_inventory_code_unique" ON "accommodationInventory" USING btree ("shelterId","code");--> statement-breakpoint
CREATE INDEX "shelter_booking_hold_expiry_idx" ON "bookingVerificationHolds" USING btree ("shelterId","expiresAt");--> statement-breakpoint
CREATE INDEX "shelter_booking_hold_stay_idx" ON "bookingVerificationHolds" USING btree ("shelterId","arrivalDate","departureDate","expiresAt");--> statement-breakpoint
CREATE INDEX "shelter_booking_stay_idx" ON "bookings" USING btree ("shelterId","arrivalDate","departureDate","status");--> statement-breakpoint
CREATE INDEX "shelter_food_service_idx" ON "foodOrders" USING btree ("shelterId","serviceDate","status");--> statement-breakpoint
CREATE INDEX "shelter_gallery_visible_idx" ON "galleryItems" USING btree ("shelterId","visible","sortOrder");--> statement-breakpoint
CREATE INDEX "shelter_menu_active_idx" ON "menuItems" USING btree ("shelterId","active","availableFrom","availableUntil");--> statement-breakpoint
CREATE INDEX "shelter_delivery_recipient_idx" ON "notificationDeliveries" USING btree ("shelterId","recipientUserId","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_recipient_email_unique" ON "operationalRecipients" USING btree ("shelterId","email");--> statement-breakpoint
CREATE INDEX "shelter_operational_recipient_user_idx" ON "operationalRecipients" USING btree ("shelterId","userId");--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_operational_schedule_name_unique" ON "operationalSchedules" USING btree ("shelterId","name");--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_information_key_unique" ON "refugeInformation" USING btree ("shelterId","key");--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_room_code_unique" ON "rooms" USING btree ("shelterId","code");--> statement-breakpoint
CREATE INDEX "shelter_route_status_idx" ON "routes" USING btree ("shelterId","status");
