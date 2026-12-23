import { sql } from 'drizzle-orm';
import type { AltaComercio, ComercioPublico, Configuracion, ComercioDatos, PremioParcial, ProgramaDatos } from '@ritorna/shared';

import { filas, type Db } from './db.ts';

/** Se guardan de menor a mayor y solo con los campos conocidos. */
const ordenarParciales = (p: PremioParcial[]) => p.map(({ sellos, premio }) => ({ sellos, premio })).sort((a, b) => a.sellos - b.sellos);

export async function buscarPublicoPorSlug(db: Db, slug: string): Promise<(ComercioPublico & { id: string }) | null> {
  const r = await filas<ComercioPublico & { id: string }>(
    db,
    sql`select c.id, c.slug, c.nombre, c.rubro, c.color_primario as "colorPrimario", c.color_secundario as "colorSecundario", c.logo_url as "logoUrl",
               p.meta_sellos as "metaSellos", p.premio, p.premios_parciales as "premiosParciales"
        from comercio c join programa p on p.comercio_id = c.id
        where c.slug = ${slug} and c.activo`,
  );
  return r[0] ?? null;
}

export async function buscarIdPorSlug(db: Db, slug: string): Promise<{ id: string; activo: boolean } | null> {
  const r = await filas<{ id: string; activo: boolean }>(db, sql`select id, activo from comercio where slug = ${slug}`);
  return r[0] ?? null;
}

export async function obtenerConfiguracion(db: Db, comercioId: string): Promise<Configuracion | null> {
  const r = await filas<{
    slug: string; nombre: string; rubro: string; colorPrimario: string; colorSecundario: string | null; logoUrl: string | null;
    metaSellos: number; premio: string; premiosParciales: PremioParcial[]; diasParaRecordar: number; mensajeRecordatorio: string;
  }>(
    db,
    sql`select c.slug, c.nombre, c.rubro, c.color_primario as "colorPrimario", c.color_secundario as "colorSecundario", c.logo_url as "logoUrl",
               p.meta_sellos as "metaSellos", p.premio, p.premios_parciales as "premiosParciales", p.dias_para_recordar as "diasParaRecordar",
               p.mensaje_recordatorio as "mensajeRecordatorio"
        from comercio c join programa p on p.comercio_id = c.id
        where c.id = ${comercioId}`,
  );
  const f = r[0];
  if (!f) return null;
  return {
    comercio: { slug: f.slug, nombre: f.nombre, rubro: f.rubro, colorPrimario: f.colorPrimario, colorSecundario: f.colorSecundario, logoUrl: f.logoUrl },
    programa: {
      metaSellos: f.metaSellos,
      premio: f.premio,
      premiosParciales: f.premiosParciales,
      diasParaRecordar: f.diasParaRecordar,
      mensajeRecordatorio: f.mensajeRecordatorio,
    },
  };
}

/** Actualiza datos y programa. El slug no se toca: cambiarlo rompería los QR impresos. */
export async function actualizarConfiguracion(
  db: Db,
  comercioId: string,
  comercioDatos: ComercioDatos,
  prog: ProgramaDatos,
): Promise<void> {
  await db.execute(sql`
    with c as (
      update comercio set nombre = ${comercioDatos.nombre}, rubro = ${comercioDatos.rubro},
        color_primario = ${comercioDatos.colorPrimario}, color_secundario = ${comercioDatos.colorSecundario},
        logo_url = ${comercioDatos.logoUrl}
      where id = ${comercioId}
      returning id
    )
    update programa set meta_sellos = ${prog.metaSellos}, premio = ${prog.premio},
      premios_parciales = ${JSON.stringify(ordenarParciales(prog.premiosParciales))}::jsonb,
      dias_para_recordar = ${prog.diasParaRecordar}, mensaje_recordatorio = ${prog.mensajeRecordatorio}
    where comercio_id in (select id from c)`);
}

/** Alta de comercio con su programa, en una sola sentencia. */
export async function crearComercio(
  db: Db,
  alta: AltaComercio,
  acceso: { telefono: string; claveHash: string } | null = null,
  pendiente = false,
): Promise<string> {
  const { comercio: c, programa: p } = alta;
  const r = await filas<{ id: string }>(
    db,
    sql`with c as (
          insert into comercio (slug, nombre, rubro, color_primario, color_secundario, logo_url, telefono, clave_hash, activo, pendiente)
          values (${alta.slug}, ${c.nombre}, ${c.rubro}, ${c.colorPrimario}, ${c.colorSecundario}, ${c.logoUrl},
            ${acceso?.telefono ?? null}, ${acceso?.claveHash ?? null}, ${!pendiente}, ${pendiente})
          returning id
        )
        insert into programa (comercio_id, meta_sellos, premio, premios_parciales, dias_para_recordar, mensaje_recordatorio)
        select id, ${p.metaSellos}, ${p.premio}, ${JSON.stringify(ordenarParciales(p.premiosParciales))}::jsonb,
          ${p.diasParaRecordar}, ${p.mensajeRecordatorio} from c
        returning comercio_id as id`,
  );
  return r[0]!.id;
}
