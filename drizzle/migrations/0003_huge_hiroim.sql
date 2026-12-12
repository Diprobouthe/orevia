CREATE TABLE "ingredients" (
	"id" serial PRIMARY KEY NOT NULL,
	"shelterId" integer NOT NULL,
	"nameEl" varchar(180) NOT NULL,
	"nameEn" varchar(180),
	"unit" varchar(16) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menuItemRecipes" (
	"id" serial PRIMARY KEY NOT NULL,
	"shelterId" integer NOT NULL,
	"menuItemId" integer NOT NULL,
	"servingsPerRecipe" integer DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procurementReportSchedules" (
	"id" serial PRIMARY KEY NOT NULL,
	"shelterId" integer NOT NULL,
	"name" varchar(120) NOT NULL,
	"cronExpression" varchar(80) NOT NULL,
	"daysAhead" integer DEFAULT 4 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"lastRunAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipeIngredients" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipeId" integer NOT NULL,
	"ingredientId" integer NOT NULL,
	"quantityPerServing" numeric(14, 3) NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menuItemRecipes" ADD CONSTRAINT "menuItemRecipes_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menuItemRecipes" ADD CONSTRAINT "menuItemRecipes_menuItemId_menuItems_id_fk" FOREIGN KEY ("menuItemId") REFERENCES "public"."menuItems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procurementReportSchedules" ADD CONSTRAINT "procurementReportSchedules_shelterId_shelters_id_fk" FOREIGN KEY ("shelterId") REFERENCES "public"."shelters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipeIngredients" ADD CONSTRAINT "recipeIngredients_recipeId_menuItemRecipes_id_fk" FOREIGN KEY ("recipeId") REFERENCES "public"."menuItemRecipes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipeIngredients" ADD CONSTRAINT "recipeIngredients_ingredientId_ingredients_id_fk" FOREIGN KEY ("ingredientId") REFERENCES "public"."ingredients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_ingredient_name_unit_unique" ON "ingredients" USING btree ("shelterId","nameEl","unit");--> statement-breakpoint
CREATE INDEX "shelter_ingredient_active_idx" ON "ingredients" USING btree ("shelterId","active");--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_menu_recipe_unique" ON "menuItemRecipes" USING btree ("shelterId","menuItemId");--> statement-breakpoint
CREATE INDEX "shelter_recipe_menu_idx" ON "menuItemRecipes" USING btree ("shelterId","menuItemId");--> statement-breakpoint
CREATE UNIQUE INDEX "shelter_procurement_schedule_name_unique" ON "procurementReportSchedules" USING btree ("shelterId","name");--> statement-breakpoint
CREATE INDEX "shelter_procurement_schedule_active_idx" ON "procurementReportSchedules" USING btree ("shelterId","active");--> statement-breakpoint
CREATE UNIQUE INDEX "recipe_ingredient_unique" ON "recipeIngredients" USING btree ("recipeId","ingredientId");--> statement-breakpoint
CREATE INDEX "recipe_ingredient_idx" ON "recipeIngredients" USING btree ("ingredientId");