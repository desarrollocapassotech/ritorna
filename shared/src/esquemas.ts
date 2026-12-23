// Validaciones con zod/mini: misma semántica que Zod, ~30 veces más liviano en el Worker.
import * as z from 'zod/mini';
import { normalizarTelefono } from './telefono.ts';

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;

const texto = (max: number) => z.string().check(z.trim(), z.minLength(1), z.maxLength(max));
const entero = (min: number, max: number) => z.number().check(z.int(), z.gte(min), z.lte(max));

export const telefonoSchema = z.pipe(
  z.string().check(z.maxLength(40)),
  z.transform((v: string, ctx) => {
    const n = normalizarTelefono(v);
    if (!n) {
      ctx.issues.push({ code: 'custom', message: 'Celular inválido', input: v });
      return z.NEVER;
    }
    return n;
  }),
);

export const colorSchema = z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/, 'Color inválido'));
export const urlHttpsSchema = z
  .string()
  .check(z.trim(), z.maxLength(500), z.regex(/^https:\/\/[^\s]+$/, 'El logo tiene que ser un link que empiece con https://'));

export const registroSchema = z.object({
  nombre: texto(80),
  telefono: telefonoSchema,
  aceptaMensajes: z._default(z.boolean(), false),
});
export type RegistroEntrada = z.output<typeof registroSchema>;

export const recuperacionSchema = z.object({ telefono: telefonoSchema });

export const mensajesSchema = z.object({ acepta: z.boolean() });

export const canjeLinkSchema = z.object({ token: z.string().check(z.minLength(20), z.maxLength(100)) });

export const comercioDatosSchema = z.object({
  nombre: texto(80),
  rubro: texto(60),
  colorPrimario: colorSchema,
  logoUrl: z.nullable(urlHttpsSchema),
});
export type ComercioDatos = z.output<typeof comercioDatosSchema>;

export const programaSchema = z.object({
  metaSellos: entero(1, 50),
  premio: texto(120),
  diasParaRecordar: entero(1, 365),
  mensajeRecordatorio: texto(500),
});
export type ProgramaDatos = z.output<typeof programaSchema>;

export const configuracionSchema = z.object({
  comercio: comercioDatosSchema,
  programa: programaSchema,
});

export const altaComercioSchema = z.object({
  slug: z.string().check(z.regex(SLUG_REGEX, 'Slug: minúsculas, números y guiones')),
  comercio: comercioDatosSchema,
  programa: programaSchema,
});
export type AltaComercio = z.output<typeof altaComercioSchema>;

export const uuidSchema = z.string().check(z.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i));

const NOMBRES_CAMPOS: Record<string, string> = {
  nombre: 'el nombre',
  telefono: 'el celular',
  rubro: 'el rubro',
  colorPrimario: 'el color',
  logoUrl: 'el logo',
  metaSellos: 'los sellos para el premio',
  premio: 'el premio',
  diasParaRecordar: 'los días para recordar',
  mensajeRecordatorio: 'el mensaje de recordatorio',
  slug: 'el slug',
};

export type Validacion<T> = { ok: true; datos: T } | { ok: false; mensaje: string };

/** Valida y devuelve un mensaje en castellano para mostrar. */
export function validar<T>(schema: z.ZodMiniType<T>, valor: unknown): Validacion<T> {
  const r = z.safeParse(schema, valor);
  if (r.success) return { ok: true, datos: r.data };
  const issue = r.error.issues[0];
  if (issue?.code === 'custom' || (issue?.code === 'invalid_format' && issue.message && !issue.message.startsWith('Invalid')))
    return { ok: false, mensaje: issue.message };
  const campo = [...(issue?.path ?? [])].reverse().find((p) => typeof p === 'string') as string | undefined;
  return { ok: false, mensaje: campo ? `Revisá ${NOMBRES_CAMPOS[campo] ?? campo}` : 'Datos inválidos' };
}
