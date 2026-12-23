import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { PremioParcial } from '@ritorna/shared';

// Todas las fechas se guardan en UTC (timestamptz). fecha_local es el día en Argentina.
const instante = (nombre: string) => timestamp(nombre, { withTimezone: true, mode: 'string' });
const id = () => uuid('id').primaryKey().defaultRandom();

export const estadoDispositivo = pgEnum('estado_dispositivo', ['pendiente', 'activo', 'rechazado']);
export const estadoVisita = pgEnum('estado_visita', ['pendiente', 'aprobada', 'rechazada']);

export const comercio = pgTable(
  'comercio',
  {
    id: id(),
    slug: text('slug').notNull(),
    nombre: text('nombre').notNull(),
    rubro: text('rubro').notNull(),
    colorPrimario: text('color_primario').notNull(),
    colorSecundario: text('color_secundario'),
    logoUrl: text('logo_url'),
    activo: boolean('activo').notNull().default(true),
    // Acceso al panel desde cualquier equipo: WhatsApp (549...) + contraseña (PBKDF2). Null si nunca se cargó.
    telefono: text('telefono'),
    claveHash: text('clave_hash'),
    // Intentos fallidos seguidos: al quinto se bloquea el acceso por un rato.
    intentosFallidos: integer('intentos_fallidos').notNull().default(0),
    bloqueadoHasta: instante('bloqueado_hasta'),
    // Lo marca el dueño de Ritorna en el admin cuando el comercio se suscribe (no hay integración con Mercado Pago).
    suscripto: boolean('suscripto').notNull().default(false),
    /** Se dio de alta solo y espera la suscripción: no entra al panel ni muestra su tarjeta hasta activarlo. */
    pendiente: boolean('pendiente').notNull().default(false),
    creadoEn: instante('creado_en').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('comercio_slug_uq').on(t.slug), uniqueIndex('comercio_telefono_uq').on(t.telefono)],
);

export const programa = pgTable(
  'programa',
  {
    id: id(),
    comercioId: uuid('comercio_id')
      .notNull()
      .references(() => comercio.id, { onDelete: 'cascade' }),
    metaSellos: integer('meta_sellos').notNull(),
    premio: text('premio').notNull(),
    premiosParciales: jsonb('premios_parciales').$type<PremioParcial[]>().notNull().default([]),
    diasParaRecordar: integer('dias_para_recordar').notNull(),
    mensajeRecordatorio: text('mensaje_recordatorio').notNull(),
  },
  (t) => [
    uniqueIndex('programa_comercio_uq').on(t.comercioId),
    check('programa_meta_ck', sql`${t.metaSellos} > 0`),
    check('programa_dias_ck', sql`${t.diasParaRecordar} > 0`),
  ],
);

export const linkAcceso = pgTable(
  'link_acceso',
  {
    id: id(),
    comercioId: uuid('comercio_id')
      .notNull()
      .references(() => comercio.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    venceEn: instante('vence_en').notNull(),
    usadoEn: instante('usado_en'),
  },
  (t) => [uniqueIndex('link_acceso_token_uq').on(t.tokenHash)],
);

export const sesionComercio = pgTable(
  'sesion_comercio',
  {
    id: id(),
    comercioId: uuid('comercio_id')
      .notNull()
      .references(() => comercio.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    nombreDispositivo: text('nombre_dispositivo').notNull(),
    creadaEn: instante('creada_en').notNull().defaultNow(),
    ultimoUsoEn: instante('ultimo_uso_en').notNull().defaultNow(),
    venceEn: instante('vence_en').notNull(),
    revocadaEn: instante('revocada_en'),
  },
  (t) => [uniqueIndex('sesion_comercio_token_uq').on(t.tokenHash), index('sesion_comercio_comercio_ix').on(t.comercioId)],
);

export const cliente = pgTable(
  'cliente',
  {
    id: id(),
    comercioId: uuid('comercio_id')
      .notNull()
      .references(() => comercio.id, { onDelete: 'cascade' }),
    nombre: text('nombre').notNull(),
    telefono: text('telefono').notNull(),
    aceptaMensajes: boolean('acepta_mensajes').notNull().default(false),
    fechaConsentimiento: instante('fecha_consentimiento'),
    creadoEn: instante('creado_en').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('cliente_telefono_uq').on(t.comercioId, t.telefono),
    // Permite claves foráneas compuestas: ningún dato puede apuntar a un cliente de otro comercio.
    unique('cliente_comercio_id_uq').on(t.comercioId, t.id),
  ],
);

// Referencia compuesta (comercio_id, cliente_id) → cliente(comercio_id, id).
const delCliente = (t: { comercioId: PgColumn; clienteId: PgColumn }, nombre: string) =>
  foreignKey({
    name: nombre,
    columns: [t.comercioId, t.clienteId],
    foreignColumns: [cliente.comercioId, cliente.id],
  }).onDelete('cascade');

export const dispositivoCliente = pgTable(
  'dispositivo_cliente',
  {
    id: id(),
    comercioId: uuid('comercio_id').notNull(),
    clienteId: uuid('cliente_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    estado: estadoDispositivo('estado').notNull(),
    creadoEn: instante('creado_en').notNull().defaultNow(),
  },
  (t) => [
    delCliente(t, 'dispositivo_cliente_fk'),
    uniqueIndex('dispositivo_cliente_token_uq').on(t.tokenHash),
    index('dispositivo_cliente_pendiente_ix').on(t.comercioId).where(sql`${t.estado} = 'pendiente'`),
  ],
);

export const visita = pgTable(
  'visita',
  {
    id: id(),
    comercioId: uuid('comercio_id').notNull(),
    clienteId: uuid('cliente_id').notNull(),
    fechaLocal: date('fecha_local', { mode: 'string' }).notNull(),
    estado: estadoVisita('estado').notNull(),
    creadaEn: instante('creada_en').notNull().defaultNow(),
    resueltaEn: instante('resuelta_en'),
  },
  (t) => [
    delCliente(t, 'visita_fk'),
    // Máximo una visita pendiente o aprobada por cliente por día (incluidas las manuales).
    uniqueIndex('visita_un_dia_uq')
      .on(t.clienteId, t.fechaLocal)
      .where(sql`${t.estado} in ('pendiente', 'aprobada')`),
    index('visita_cliente_ix').on(t.comercioId, t.clienteId, t.estado),
    index('visita_pendiente_ix').on(t.comercioId).where(sql`${t.estado} = 'pendiente'`),
  ],
);

export const canje = pgTable(
  'canje',
  {
    id: id(),
    comercioId: uuid('comercio_id').notNull(),
    clienteId: uuid('cliente_id').notNull(),
    numero: integer('numero').notNull(),
    premio: text('premio').notNull(),
    sellosUsados: integer('sellos_usados').notNull(),
    // Premio parcial: los sellos del hito (no gasta sellos). Null en el premio final.
    hito: integer('hito'),
    // Tarjeta en la que se canjeó: cantidad de premios finales que tenía el cliente antes.
    ciclo: integer('ciclo').notNull().default(0),
    creadoEn: instante('creado_en').notNull().defaultNow(),
  },
  (t) => [
    delCliente(t, 'canje_fk'),
    // Dos canjes simultáneos no pueden tomar el mismo número: uno falla y se reintenta.
    uniqueIndex('canje_numero_uq').on(t.clienteId, t.numero),
    // Cada premio parcial, una sola vez por tarjeta.
    uniqueIndex('canje_hito_uq').on(t.clienteId, t.ciclo, t.hito).where(sql`${t.hito} is not null`),
    index('canje_comercio_ix').on(t.comercioId),
    check('canje_sellos_ck', sql`(${t.hito} is null and ${t.sellosUsados} > 0) or (${t.hito} is not null and ${t.sellosUsados} = 0)`),
  ],
);

export const recordatorio = pgTable(
  'recordatorio',
  {
    id: id(),
    comercioId: uuid('comercio_id').notNull(),
    clienteId: uuid('cliente_id').notNull(),
    creadoEn: instante('creado_en').notNull().defaultNow(),
  },
  (t) => [delCliente(t, 'recordatorio_fk'), index('recordatorio_cliente_ix').on(t.clienteId, t.creadoEn)],
);

// Notificaciones push del panel: una suscripción por navegador, atada a su sesión.
// Al cerrar o vencer la sesión deja de recibir (y se borra en cascada si se borra la sesión).
export const suscripcionPush = pgTable(
  'suscripcion_push',
  {
    id: id(),
    comercioId: uuid('comercio_id')
      .notNull()
      .references(() => comercio.id, { onDelete: 'cascade' }),
    sesionId: uuid('sesion_id')
      .notNull()
      .references(() => sesionComercio.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    creadaEn: instante('creada_en').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('suscripcion_push_endpoint_uq').on(t.endpoint), index('suscripcion_push_comercio_ix').on(t.comercioId)],
);
