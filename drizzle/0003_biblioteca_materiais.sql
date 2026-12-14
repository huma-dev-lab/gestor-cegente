CREATE TYPE "public"."material_kind" AS ENUM('cracha', 'certificado', 'fichario', 'apresentacao', 'carta', 'foto', 'outro');--> statement-breakpoint
CREATE TABLE "materials" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer,
	"class_id" integer,
	"kind" "material_kind" DEFAULT 'outro' NOT NULL,
	"title" varchar(200) NOT NULL,
	"url" varchar(500) NOT NULL,
	"year" integer,
	"notes" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "drive_folder_url" varchar(500);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "drive_folder_url" varchar(500);--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "materials_product_idx" ON "materials" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "materials_class_idx" ON "materials" USING btree ("class_id");