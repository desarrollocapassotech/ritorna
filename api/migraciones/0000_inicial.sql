CREATE TYPE "public"."estado_dispositivo" AS ENUM('pendiente', 'activo', 'rechazado');--> statement-breakpoint
CREATE TYPE "public"."estado_visita" AS ENUM('pendiente', 'aprobada', 'rechazada');--> statement-breakpoint
CREATE TABLE "canje" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"premio" text NOT NULL,
	"sellos_usados" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "canje_sellos_ck" CHECK ("canje"."sellos_usados" > 0)
);
--> statement-breakpoint
CREATE TABLE "cliente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"telefono" text NOT NULL,
	"acepta_mensajes" boolean DEFAULT false NOT NULL,
	"fecha_consentimiento" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cliente_comercio_id_uq" UNIQUE("comercio_id","id")
);
--> statement-breakpoint
CREATE TABLE "comercio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"rubro" text NOT NULL,
	"color_primario" text NOT NULL,
	"logo_url" text,
	"activo" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dispositivo_cliente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"estado" "estado_dispositivo" NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "link_acceso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "programa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"meta_sellos" integer NOT NULL,
	"premio" text NOT NULL,
	"dias_para_recordar" integer NOT NULL,
	"mensaje_recordatorio" text NOT NULL,
	CONSTRAINT "programa_meta_ck" CHECK ("programa"."meta_sellos" > 0),
	CONSTRAINT "programa_dias_ck" CHECK ("programa"."dias_para_recordar" > 0)
);
--> statement-breakpoint
CREATE TABLE "recordatorio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesion_comercio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"nombre_dispositivo" text NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_uso_en" timestamp with time zone DEFAULT now() NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"revocada_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "visita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"comercio_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"fecha_local" date NOT NULL,
	"estado" "estado_visita" NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"resuelta_en" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "canje" ADD CONSTRAINT "canje_fk" FOREIGN KEY ("comercio_id","cliente_id") REFERENCES "public"."cliente"("comercio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_comercio_id_comercio_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispositivo_cliente" ADD CONSTRAINT "dispositivo_cliente_fk" FOREIGN KEY ("comercio_id","cliente_id") REFERENCES "public"."cliente"("comercio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link_acceso" ADD CONSTRAINT "link_acceso_comercio_id_comercio_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programa" ADD CONSTRAINT "programa_comercio_id_comercio_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recordatorio" ADD CONSTRAINT "recordatorio_fk" FOREIGN KEY ("comercio_id","cliente_id") REFERENCES "public"."cliente"("comercio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesion_comercio" ADD CONSTRAINT "sesion_comercio_comercio_id_comercio_id_fk" FOREIGN KEY ("comercio_id") REFERENCES "public"."comercio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visita" ADD CONSTRAINT "visita_fk" FOREIGN KEY ("comercio_id","cliente_id") REFERENCES "public"."cliente"("comercio_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "canje_numero_uq" ON "canje" USING btree ("cliente_id","numero");--> statement-breakpoint
CREATE INDEX "canje_comercio_ix" ON "canje" USING btree ("comercio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cliente_telefono_uq" ON "cliente" USING btree ("comercio_id","telefono");--> statement-breakpoint
CREATE UNIQUE INDEX "comercio_slug_uq" ON "comercio" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "dispositivo_cliente_token_uq" ON "dispositivo_cliente" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "dispositivo_cliente_pendiente_ix" ON "dispositivo_cliente" USING btree ("comercio_id") WHERE "dispositivo_cliente"."estado" = 'pendiente';--> statement-breakpoint
CREATE UNIQUE INDEX "link_acceso_token_uq" ON "link_acceso" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "programa_comercio_uq" ON "programa" USING btree ("comercio_id");--> statement-breakpoint
CREATE INDEX "recordatorio_cliente_ix" ON "recordatorio" USING btree ("cliente_id","creado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "sesion_comercio_token_uq" ON "sesion_comercio" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sesion_comercio_comercio_ix" ON "sesion_comercio" USING btree ("comercio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "visita_un_dia_uq" ON "visita" USING btree ("cliente_id","fecha_local") WHERE "visita"."estado" in ('pendiente', 'aprobada');--> statement-breakpoint
CREATE INDEX "visita_cliente_ix" ON "visita" USING btree ("comercio_id","cliente_id","estado");--> statement-breakpoint
CREATE INDEX "visita_pendiente_ix" ON "visita" USING btree ("comercio_id") WHERE "visita"."estado" = 'pendiente';