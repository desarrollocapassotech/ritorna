ALTER TABLE "comercio" ADD COLUMN "rescate_hash" text;--> statement-breakpoint
ALTER TABLE "comercio" ADD COLUMN "creado_en" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "comercio_rescate_uq" ON "comercio" USING btree ("rescate_hash");