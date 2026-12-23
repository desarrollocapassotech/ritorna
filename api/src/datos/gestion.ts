import { sql } from 'drizzle-orm';
import type { ClienteGestion, ComercioGestion } from '@ritorna/shared';
import { filas, type Db } from './db.ts';
import { iso } from './sql.ts';

// Consultas del admin de comercios. Ven todos los comercios: solo las usa la sesión de gestión.

const COLUMNAS = (desde: string) => sql`
  c.id, c.slug, c.nombre, c.rubro, c.telefono, c.activo, c.suscripto, c.pendiente, ${iso('c.creado_en')} as "creadoEn",
  (select count(*)::int from cliente where comercio_id = c.id) as clientes,
  (select count(*)::int from visita where comercio_id = c.id and estado = 'aprobada' and fecha_local >= ${desde}) as "visitas30",
  (select count(*)::int from canje where comercio_id = c.id) as canjes,
  (select to_char(max(ultimo_uso_en) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
     from sesion_comercio where comercio_id = c.id) as "ultimoUso"`;

/** Todos los comercios, los más nuevos primero. `desde`: fecha (YYYY-MM-DD) desde la que se cuentan visitas. */
export async function listar(db: Db, desde: string): Promise<ComercioGestion[]> {
  return filas<ComercioGestion>(db, sql`select ${COLUMNAS(desde)} from comercio c order by c.creado_en desc`);
}

export async function buscar(db: Db, id: string, desde: string): Promise<ComercioGestion | null> {
  const r = await filas<ComercioGestion>(db, sql`select ${COLUMNAS(desde)} from comercio c where c.id = ${id}`);
  return r[0] ?? null;
}

/** Clientes del comercio con sus visitas aprobadas (solo los 4 últimos dígitos del teléfono). */
export async function clientes(db: Db, comercioId: string, limite = 500): Promise<ClienteGestion[]> {
  return filas<ClienteGestion>(
    db,
    sql`select c.nombre, right(c.telefono, 4) as "finalTelefono",
          count(v.id)::int as visitas, max(v.fecha_local)::text as "ultimaVisita", ${iso('c.creado_en')} as "creadoEn"
        from cliente c
        left join visita v on v.cliente_id = c.id and v.comercio_id = c.comercio_id and v.estado = 'aprobada'
        where c.comercio_id = ${comercioId}
        group by c.id
        order by max(v.fecha_local) desc nulls last, c.creado_en desc
        limit ${limite}`,
  );
}

/** Marca la suscripción. Si estaba pendiente, confirmarla lo activa. Devuelve false si no existe. */
export async function marcarSuscripto(db: Db, comercioId: string, suscripto: boolean): Promise<boolean> {
  const r = await filas<{ id: string }>(
    db,
    sql`update comercio set suscripto = ${suscripto},
          activo = case when pendiente and ${suscripto} then true else activo end,
          pendiente = pendiente and not ${suscripto}
        where id = ${comercioId} returning id`,
  );
  return r.length > 0;
}

/** Activa o suspende (activar a mano también saca de pendiente). Al suspender se cierran sus sesiones. */
export async function cambiarActivo(db: Db, comercioId: string, activo: boolean, ahora: string): Promise<boolean> {
  const r = await filas<{ id: string }>(
    db,
    sql`update comercio set activo = ${activo}, pendiente = pendiente and not ${activo} where id = ${comercioId} returning id`,
  );
  if (r.length === 0) return false;
  if (!activo)
    await db.execute(sql`update sesion_comercio set revocada_en = ${ahora} where comercio_id = ${comercioId} and revocada_en is null`);
  return true;
}
