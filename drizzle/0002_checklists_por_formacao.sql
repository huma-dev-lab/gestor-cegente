CREATE TYPE "public"."checklist_anchor" AS ENUM('inicio', 'fim');--> statement-breakpoint
CREATE TYPE "public"."checklist_scope" AS ENUM('turma', 'encontro');--> statement-breakpoint
ALTER TABLE "checklist_items" ALTER COLUMN "session_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "class_id" integer;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "anchor" "checklist_anchor" DEFAULT 'inicio' NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_template_items" ADD COLUMN "product_id" integer;--> statement-breakpoint
ALTER TABLE "checklist_template_items" ADD COLUMN "scope" "checklist_scope" DEFAULT 'encontro' NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_template_items" ADD COLUMN "anchor" "checklist_anchor" DEFAULT 'inicio' NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_template_items" ADD CONSTRAINT "checklist_template_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checklist_class_idx" ON "checklist_items" USING btree ("class_id");