import { sql } from 'drizzle-orm';
import type { SesionDispositivo } from '@ritorna/shared';
import { filas, type Db } from './db.ts';
import { iso } from './sql.ts';

export async function crearLink(db: Db, comercioId: string, tokenHash: string, venceEn: string): Promise<void> {
  await db.execute(sql`insert into link_acceso (comercio_id, token_hash, vence_en) values (${comercioId}, ${tokenHash}, ${venceEn})`);
}

/**
 * Consume el link y crea la sesión en una sola sentencia. Si dos pedidos llegan a la vez,
 * el segundo UPDATE espera al primero, vuelve a evaluar "usado_en is null" y no devuelve nada.
 */
export async function consumirLinkYCrearSesion(
  db: Db,
  args: { linkHash: string; sesionHash: string; nombreDispositivo: string; ahora: string; venceSesion: string },
): Promise<{ sesionId: string; comercioId: string } | null> {
  const r = await filas<{ sesionId: string; comercioId: string }>(
    db,
    sql`with l as (
          update link_acceso set usado_en = ${args.ahora}
          where token_hash = ${args.linkHash} and usado_en is null and vence_en > ${args.ahora}
            and comercio_id in (select id from comercio where activo)
          returning comercio_id
        )
        insert into sesion_comercio (comercio_id, token_hash, nombre_dispositivo, creada_en, ultimo_uso_en, vence_en)
        select comercio_id, ${args.sesionHash}, ${args.nombreDispositivo}, ${args.ahora}, ${args.ahora}, ${args.venceSesion} from l
        returning id as "sesionId", comercio_id as "comercioId"`,
  );
  return r[0] ?? null;
}

export interface SesionValida {
  sesionId: string;
  comercioId: string;
  ultimoUsoEn: string;
}

/** Cierra la sesión de ese token, solo si es del comercio indicado. */
export async function revocarPorToken(db: Db, comercioId: string, tokenHash: string, ahora: string): Promise<void> {
  await db.execute(
    sql`update sesion_comercio set revocada_en = ${ahora}
        where comercio_id = ${comercioId} and token_hash = ${tokenHash} and revocada_en is null`,
  );
}

/** Sesión vigente, no revocada y de un comercio activo. */
export async function buscarSesion(db: Db, tokenHash: string, ahora: string): Promise<SesionValida | null> {
  const r = await filas<SesionValida>(
    db,
    sql`select s.id as "sesionId", s.comercio_id as "comercioId", ${iso('s.ultimo_uso_en')} as "ultimoUsoEn"
        from sesion_comercio s join comercio c on c.id = s.comercio_id
        where s.token_hash = ${tokenHash} and s.revocada_en is null and s.vence_en > ${ahora} and c.activo`,
  );
  return r[0] ?? null;
}

/** Renueva como máximo una vez por día. Devuelve true si renovó. */
export async function renovarSesion(db: Db, sesionId: string, ahora: string, nuevoVence: string): Promise<boolean> {
  const r = await filas<{ id: string }>(
    db,
    sql`update sesion_comercio set ultimo_uso_en = ${ahora}, vence_en = ${nuevoVence}
        where id = ${sesionId} and revocada_en is null
          and ultimo_uso_en < ${ahora}::timestamptz - interval '1 day'
        returning id`,
  );
  return r.length > 0;
}

export async function listarSesiones(db: Db, comercioId: string, ahora: string, sesionActual: string): Promise<SesionDispositivo[]> {
  const r = await filas<Omit<SesionDispositivo, 'esEsta'>>(
    db,
    sql`select id, nombre_dispositivo as "nombreDispositivo", ${iso('creada_en')} as "creadaEn", ${iso('ultimo_uso_en')} as "ultimoUsoEn"
        from sesion_comercio
        where comercio_id = ${comercioId} and revocada_en is null and vence_en > ${ahora}
        order by ultimo_uso_en desc`,
  );
  return r.map((s) => ({ ...s, esEsta: s.id === sesionActual }));
}

export async function revocarSesion(db: Db, comercioId: string, sesionId: string, ahora: string): Promise<boolean> {
  const r = await filas<{ id: string }>(
    db,
    sql`update sesion_comercio set revocada_en = ${ahora}
        where id = ${sesionId} and comercio_id = ${comercioId} and revocada_en is null returning id`,
  );
  return r.length > 0;
}

export async function revocarTodas(db: Db, comercioId: string, ahora: string): Promise<number> {
  const r = await filas<{ id: string }>(
    db,
    sql`update sesion_comercio set revocada_en = ${ahora}
        where comercio_id = ${comercioId} and revocada_en is null returning id`,
  );
  return r.length;
}

/** Crea una sesión para el comercio activo que tiene esa clave de rescate. */
export async function crearSesionPorRescate(
  db: Db,
  args: { rescateHash: string; sesionHash: string; nombreDispositivo: string; ahora: string; venceSesion: string },
): Promise<{ sesionId: string; comercioId: string } | null> {
  const r = await filas<{ sesionId: string; comercioId: string }>(
    db,
    sql`insert into sesion_comercio (comercio_id, token_hash, nombre_dispositivo, creada_en, ultimo_uso_en, vence_en)
        select id, ${args.sesionHash}, ${args.nombreDispositivo}, ${args.ahora}, ${args.ahora}, ${args.venceSesion}
        from comercio where rescate_hash = ${args.rescateHash} and activo
        returning id as "sesionId", comercio_id as "comercioId"`,
  );
  return r[0] ?? null;
}

export async function crearSesion(
  db: Db,
  args: { comercioId: string; sesionHash: string; nombreDispositivo: string; ahora: string; venceSesion: string },
): Promise<void> {
  await db.execute(
    sql`insert into sesion_comercio (comercio_id, token_hash, nombre_dispositivo, creada_en, ultimo_uso_en, vence_en)
        values (${args.comercioId}, ${args.sesionHash}, ${args.nombreDispositivo}, ${args.ahora}, ${args.ahora}, ${args.venceSesion})`,
  );
}

/** Reemplaza la clave de rescate: la anterior deja de servir. */
export async function guardarRescate(db: Db, comercioId: string, rescateHash: string): Promise<void> {
  await db.execute(sql`update comercio set rescate_hash = ${rescateHash} where id = ${comercioId}`);
}
