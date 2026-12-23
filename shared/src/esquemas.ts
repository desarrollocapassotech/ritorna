import { z } from 'zod';
import { normalizarTelefono } from './telefono.ts';

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;

const texto = (max: number) => z.string().trim().min(1).max(max);

export const telefonoSchema = z
  .string()
  .max(40)
  .transform((v, ctx) => {
    const n = normalizarTelefono(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Celular inválido' });
      return z.NEVER;
    }
    return n;
  });

export const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color inválido');
export const urlHttpsSchema = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((u) => u.startsWith('https://'), 'Tiene que empezar con https://');

export const registroSchema = z.object({
  nombre: texto(80),
  telefono: telefonoSchema,
  aceptaMensajes: z.boolean().default(false),
});
export type RegistroEntrada = z.infer<typeof registroSchema>;

export const recuperacionSchema = z.object({ telefono: telefonoSchema });

export const mensajesSchema = z.object({ acepta: z.boolean() });

export const canjeLinkSchema = z.object({ token: z.string().min(20).max(100) });

export const comercioDatosSchema = z.object({
  nombre: texto(80),
  rubro: texto(60),
  colorPrimario: colorSchema,
  logoUrl: urlHttpsSchema.nullable(),
});
export type ComercioDatos = z.infer<typeof comercioDatosSchema>;

export const programaSchema = z.object({
  metaSellos: z.number().int().min(1).max(50),
  premio: texto(120),
  diasParaRecordar: z.number().int().min(1).max(365),
  mensajeRecordatorio: texto(500),
});
export type ProgramaDatos = z.infer<typeof programaSchema>;

export const configuracionSchema = z.object({
  comercio: comercioDatosSchema,
  programa: programaSchema,
});

export const altaComercioSchema = z.object({
  slug: z.string().regex(SLUG_REGEX, 'Slug: minúsculas, números y guiones'),
  comercio: comercioDatosSchema,
  programa: programaSchema,
});
export type AltaComercio = z.infer<typeof altaComercioSchema>;

export const busquedaSchema = z.object({ q: z.string().trim().max(80).optional() });

export const uuidSchema = z.string().uuid();
