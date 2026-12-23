import { sql, type SQL } from 'drizzle-orm';

/** Instante como texto ISO en UTC, igual en todos los drivers. */
export function iso(columna: string): SQL {
  return sql.raw(`to_char(${columna} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`);
}
