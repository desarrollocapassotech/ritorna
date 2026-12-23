import { sql } from 'drizzle-orm';
import { filas, type Db } from './db.ts';
import type { Suscripcion } from '../seguridad/webpush.ts';

/** Guarda (o mueve a esta sesión) la suscripción de este navegador. */
export async function guardar(db: Db, comercioId: string, sesionId: string, s: Suscripcion, ahora: string): Promise<void> {
  await db.execute(
    sql`insert into suscripcion_push (comercio_id, sesion_id, endpoint, p256dh, auth, creada_en)
        values (${comercioId}, ${sesionId}, ${s.endpoint}, ${s.p256dh}, ${s.auth}, ${ahora})
        on conflict (endpoint) do update set comercio_id = excluded.comercio_id, sesion_id = excluded.sesion_id,
          p256dh = excluded.p256dh, auth = excluded.auth, creada_en = excluded.creada_en`,
  );
}

export async function borrar(db: Db, comercioId: string, endpoint: string): Promise<void> {
  await db.execute(sql`delete from suscripcion_push where comercio_id = ${comercioId} and endpoint = ${endpoint}`);
}

export async function borrarEndpoints(db: Db, endpoints: string[]): Promise<void> {
  if (endpoints.length === 0) return;
  await db.execute(sql`delete from suscripcion_push where endpoint in (${sql.join(endpoints.map((e) => sql`${e}`), sql`, `)})`);
}

/** Suscripciones del comercio cuya sesión sigue abierta. `sesionId` limita a la de un dispositivo. */
export async function activas(db: Db, comercioId: string, ahora: string, sesionId?: string): Promise<Suscripcion[]> {
  return filas<Suscripcion>(
    db,
    sql`select p.endpoint, p.p256dh, p.auth from suscripcion_push p
        join sesion_comercio s on s.id = p.sesion_id
        where p.comercio_id = ${comercioId} and s.revocada_en is null and s.vence_en > ${ahora}
          ${sesionId ? sql`and p.sesion_id = ${sesionId}` : sql``}
        limit 20`,
  );
}
