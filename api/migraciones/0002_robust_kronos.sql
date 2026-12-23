ALTER TABLE "canje" DROP CONSTRAINT "canje_sellos_ck";--> statement-breakpoint
ALTER TABLE "canje" ADD COLUMN "hito" integer;--> statement-breakpoint
ALTER TABLE "canje" ADD COLUMN "ciclo" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "programa" ADD COLUMN "premios_parciales" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "canje_hito_uq" ON "canje" USING btree ("cliente_id","ciclo","hito") WHERE "canje"."hito" is not null;--> statement-breakpoint
ALTER TABLE "canje" ADD CONSTRAINT "canje_sellos_ck" CHECK (("canje"."hito" is null and "canje"."sellos_usados" > 0) or ("canje"."hito" is not null and "canje"."sellos_usados" = 0));