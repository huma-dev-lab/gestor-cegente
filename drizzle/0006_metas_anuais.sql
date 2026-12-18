CREATE TABLE "annual_goals" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"year" integer NOT NULL,
	"seats" integer DEFAULT 0 NOT NULL,
	"super_seats" integer
);
--> statement-breakpoint
ALTER TABLE "annual_goals" ADD CONSTRAINT "annual_goals_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "annual_goals_product_year_uq" ON "annual_goals" USING btree ("product_id","year");