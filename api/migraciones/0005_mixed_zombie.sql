ALTER TABLE "comercio" ADD COLUMN "telefono" text;--> statement-breakpoint
ALTER TABLE "comercio" ADD COLUMN "clave_hash" text;--> statement-breakpoint
ALTER TABLE "comercio" ADD COLUMN "intentos_fallidos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "comercio" ADD COLUMN "bloqueado_hasta" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "comercio_telefono_uq" ON "comercio" USING btree ("telefono");