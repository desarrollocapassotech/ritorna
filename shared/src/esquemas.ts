// Validaciones con zod/mini: misma semántica que Zod, ~30 veces más liviano en el Worker.
import * as z from 'zod/mini';
import { normalizarTelefono } from './telefono.ts';
import { CONTRASENA_MIN } from './limites.ts';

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

export const contrasenaSchema = z.string().check(
  z.minLength(CONTRASENA_MIN, `La contraseña tiene que tener al menos ${CONTRASENA_MIN} caracteres`),
  z.maxLength(100),
);

export const colorSchema = z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/, 'Color inválido'));
export const urlHttpsSchema = z
  .string()
  .check(z.trim(), z.maxLength(500), z.regex(/^https:\/\/[^\s]+$/, 'El logo tiene que ser un link que empiece con https://'));

/** Logo subido desde el panel: imagen chica (el navegador la achica a 256 px) guardada como data URL. Nunca SVG. */
export const LOGO_MAX_CARACTERES = 150_000;
export const logoArchivoSchema = z
  .string()
  .check(
    z.maxLength(LOGO_MAX_CARACTERES, 'El logo es muy pesado'),
    z.regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'El logo tiene que ser una imagen PNG, JPG o WebP'),
  );
/** El logo puede ser un archivo subido o un link https (lo usa el script de alta). */
export const logoSchema = z.union([logoArchivoSchema, urlHttpsSchema]);

export const registroSchema = z.object({
  nombre: texto(80),
  telefono: telefonoSchema,
  aceptaMensajes: z._default(z.boolean(), false),
});
export type RegistroEntrada = z.output<typeof registroSchema>;

export const recuperacionSchema = z.object({ telefono: telefonoSchema });

export const mensajesSchema = z.object({ acepta: z.boolean() });

/** Alta que hace el propio comercio desde /alta. El resto (colores, logo, parciales) se completa en Ajustes. */
export const altaPublicaSchema = z.object({
  nombre: texto(80),
  rubro: texto(60),
  premio: texto(120),
  metaSellos: entero(1, 50),
  telefono: telefonoSchema,
  contrasena: contrasenaSchema,
  turnstile: z.optional(z.string().check(z.maxLength(2048))),
});
export type AltaPublica = z.output<typeof altaPublicaSchema>;

/** Entrar al panel desde cualquier equipo. */
export const entrarSchema = z.object({ telefono: telefonoSchema, contrasena: z.string().check(z.minLength(1), z.maxLength(100)) });

/** Admin de comercios. */
export const entrarGestionSchema = z.object({ contrasena: z.string().check(z.minLength(1), z.maxLength(200)) });
export const estadoComercioSchema = z.object({ activo: z.optional(z.boolean()), suscripto: z.optional(z.boolean()) });

/** Cargar o cambiar el acceso desde Ajustes. Si ya había contraseña, hace falta la actual. */
export const accesoSchema = z.object({
  telefono: telefonoSchema,
  contrasena: contrasenaSchema,
  actual: z.optional(z.string().check(z.maxLength(100))),
});

/** Suscripción push que manda el navegador (PushSubscription.toJSON()). */
export const suscripcionPushSchema = z.object({
  endpoint: z.string().check(z.maxLength(1000)),
  keys: z.object({
    p256dh: z.string().check(z.regex(/^[A-Za-z0-9_-]{80,100}$/)),
    auth: z.string().check(z.regex(/^[A-Za-z0-9_-]{16,30}$/)),
  }),
});
export const bajaPushSchema = z.object({ endpoint: z.string().check(z.maxLength(1000)) });

export const canjeSchema = z.object({ hito: z.optional(entero(1, 49)) });

export const canjeLinkSchema = z.object({ token: z.string().check(z.minLength(20), z.maxLength(100)) });

export const comercioDatosSchema = z.object({
  nombre: texto(80),
  rubro: texto(60),
  colorPrimario: colorSchema,
  colorSecundario: z._default(z.nullable(colorSchema), null),
  logoUrl: z.nullable(logoSchema),
});
export type ComercioDatos = z.output<typeof comercioDatosSchema>;

export const premioParcialSchema = z.object({ sellos: entero(1, 49), premio: texto(120) });

export const programaSchema = z
  .object({
    metaSellos: entero(1, 50),
    premio: texto(120),
    // Hasta 2 parciales: con el final, 3 premios (MAX_PREMIOS).
    premiosParciales: z._default(z.array(premioParcialSchema).check(z.maxLength(2, 'Como mucho 3 premios')), []),
    diasParaRecordar: entero(1, 365),
    mensajeRecordatorio: texto(500),
  })
  .check(
    z.refine((p) => p.premiosParciales.every((x) => x.sellos < p.metaSellos), {
      message: 'Los premios parciales tienen que pedir menos sellos que el premio final',
    }),
    z.refine((p) => new Set(p.premiosParciales.map((x) => x.sellos)).size === p.premiosParciales.length, {
      message: 'Hay dos premios con la misma cantidad de sellos',
    }),
  );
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
/** Lo que se le pasa al alta: los premios parciales son opcionales. */
export type AltaComercioEntrada = z.input<typeof altaComercioSchema>;

export const uuidSchema = z.string().check(z.regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i));

const NOMBRES_CAMPOS: Record<string, string> = {
  nombre: 'el nombre',
  telefono: 'el celular',
  rubro: 'el rubro',
  colorPrimario: 'el color',
  colorSecundario: 'el color secundario',
  logoUrl: 'el logo',
  metaSellos: 'los sellos para el premio',
  premio: 'el premio',
  premiosParciales: 'los premios',
  sellos: 'los sellos del premio',
  diasParaRecordar: 'los días para recordar',
  mensajeRecordatorio: 'el mensaje de recordatorio',
  slug: 'el slug',
  contrasena: 'la contraseña',
};

export type Validacion<T> = { ok: true; datos: T } | { ok: false; mensaje: string };

/** Valida y devuelve un mensaje en castellano para mostrar. */
export function validar<T>(schema: z.ZodMiniType<T>, valor: unknown): Validacion<T> {
  const r = z.safeParse(schema, valor);
  if (r.success) return { ok: true, datos: r.data };
  const issue = r.error.issues[0];
  const propio = !!issue?.message && !/^(Invalid|Too )/.test(issue.message);
  if (issue?.code === 'custom' || (propio && ['invalid_format', 'too_small', 'too_big'].includes(issue!.code)))
    return { ok: false, mensaje: issue.message };
  const campo = [...(issue?.path ?? [])].reverse().find((p) => typeof p === 'string') as string | undefined;
  return { ok: false, mensaje: campo ? `Revisá ${NOMBRES_CAMPOS[campo] ?? campo}` : 'Datos inválidos' };
}
