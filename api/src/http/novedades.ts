import { sql } from 'drizzle-orm';
import { filas, type Db } from '../datos/db.ts';
import type { Bindings } from './entorno.ts';

// Marca de "hay pedidos nuevos" por comercio, en Workers KV. Sirve para que el panel
// consulte cada 15 s sin despertar la base de Neon (que cobra por tiempo despierta).
// Sin KV (tests y entorno local sin binding) se calcula desde la base.

const clave = (comercioId: string) => `pend:${comercioId}`;
const SIETE_DIAS = 7 * 86_400;

export async function marcarNovedad(env: Bindings, comercioId: string, ahora: number): Promise<void> {
  await env.NOVEDADES?.put(clave(comercioId), String(ahora), { expirationTtl: SIETE_DIAS });
}

/** Instante (ms) del último pedido pendiente creado; 0 si no hay. */
export async function leerNovedad(env: Bindings, db: Db, comercioId: string): Promise<number> {
  if (env.NOVEDADES) return Number((await env.NOVEDADES.get(clave(comercioId), { cacheTtl: 30 })) ?? 0);
  // En producción nunca se cae a la base: el sondeo cada 15 s la mantendría despierta todo el día.
  if (env.ENTORNO === 'produccion') {
    console.error('novedades: falta el binding NOVEDADES'); // log-seguro
    return 0;
  }
  const r = await filas<{ ultima: string | null }>(
    db,
    sql`select (extract(epoch from greatest(
          (select max(creada_en) from visita where comercio_id = ${comercioId} and estado = 'pendiente'),
          (select max(creado_en) from dispositivo_cliente where comercio_id = ${comercioId} and estado = 'pendiente')
        )) * 1000)::bigint::text as ultima`,
  );
  return Number(r[0]?.ultima ?? 0);
}
