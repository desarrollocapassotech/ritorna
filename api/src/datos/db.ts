import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import * as esquema from './esquema.ts';

/**
 * Base de datos que usan los repositorios. Es la interfaz genérica de Drizzle
 * para PostgreSQL: en Workers va por el driver HTTP de Neon, en los tests por PGlite.
 * Ninguna operación usa transacciones interactivas: las que deben ser atómicas
 * son una única sentencia SQL.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof esquema>;

export function crearDb(urlBase: string): Db {
  return drizzle({ client: neon(urlBase), schema: esquema }) as unknown as Db;
}

/** Ejecuta SQL crudo y devuelve las filas, con el mismo formato en todos los drivers. */
export async function filas<T>(db: Db, consulta: SQL): Promise<T[]> {
  const r = (await db.execute(consulta)) as unknown as { rows: T[] };
  return r.rows;
}

/** Código de error de PostgreSQL, si lo hay (23505 = valor único repetido). */
export function codigoPg(e: unknown): string | undefined {
  let actual: unknown = e;
  for (let i = 0; i < 4 && actual && typeof actual === 'object'; i++) {
    const code = (actual as { code?: unknown }).code;
    if (typeof code === 'string') return code;
    actual = (actual as { cause?: unknown }).cause;
  }
  return undefined;
}

export const UNICO_REPETIDO = '23505';

/** Nombre de la restricción que falló (por ejemplo, el índice único), buscando en la cadena de causas. */
export function restriccionPg(e: unknown): string | undefined {
  let actual: unknown = e;
  for (let i = 0; i < 4 && actual && typeof actual === 'object'; i++) {
    const r = (actual as { constraint?: unknown }).constraint;
    if (typeof r === 'string') return r;
    actual = (actual as { cause?: unknown }).cause;
  }
  return undefined;
}
