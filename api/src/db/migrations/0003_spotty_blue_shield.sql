ALTER TABLE "clients" ADD COLUMN "email_hash" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "phone_hash" text;--> statement-breakpoint
CREATE INDEX "clients_business_email_hash_idx" ON "clients" USING btree ("business_id","email_hash");--> statement-breakpoint
CREATE INDEX "clients_business_phone_hash_idx" ON "clients" USING btree ("business_id","phone_hash");