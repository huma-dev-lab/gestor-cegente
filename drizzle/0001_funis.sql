CREATE TYPE "public"."pipeline" AS ENUM('novos', 'carteira', 'incompany');--> statement-breakpoint
ALTER TABLE "deals" ADD COLUMN "pipeline" "pipeline" DEFAULT 'novos' NOT NULL;--> statement-breakpoint
ALTER TABLE "pipeline_stages" ADD COLUMN "pipeline" "pipeline" DEFAULT 'novos' NOT NULL;