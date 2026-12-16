ALTER TABLE "classes" ADD COLUMN "signup_token" varchar(40);--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "signup_open" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "cpf" varchar(14);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "birth_date" date;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "cep" varchar(10);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "street" varchar(200);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "complement" varchar(120);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "district" varchar(120);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "city" varchar(120);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "state" varchar(2);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "badge_name" varchar(80);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "social" varchar(200);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "area" varchar(120);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "consent_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "contacts_cpf_idx" ON "contacts" USING btree ("cpf");--> statement-breakpoint
CREATE INDEX "contacts_email_idx" ON "contacts" USING btree ("email");--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_signup_token_unique" UNIQUE("signup_token");