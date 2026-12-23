import { sql } from 'drizzle-orm';
import { fechaLocal, restarDias } from '@ritorna/shared';
import { filas, type Db } from './db.ts';
import { darDeAlta } from '../dominio/comercios.ts';
import type { Reloj } from '../dominio/reloj.ts';

/** Datos de ejemplo para desarrollo y prueba. Nunca se corre en producción. */
export async function sembrar(db: Db, reloj: Reloj, urlPublica: string, entorno: string) {
  if (entorno === 'produccion') throw new Error('El seed está bloqueado en producción');
  // La base de producción tiene la tabla _entorno con 'produccion'. Si existe, no se siembra nunca,
  // aunque el entorno local apunte a ella por error.
  const marca = await filas<{ produccion: boolean }>(
    db,
    sql`select to_regclass('public._entorno') is not null as produccion`,
  );
  if (marca[0]?.produccion) throw new Error('El seed está bloqueado: esta base está marcada como producción');

  const hoy = fechaLocal(reloj.ahora());
  const comercios = [
    {
      slug: 'peluqueria-demo',
      comercio: { nombre: 'Peluquería Demo', rubro: 'Peluquería', colorPrimario: '#7c3aed', colorSecundario: null, logoUrl: null },
      programa: {
        metaSellos: 8,
        premio: 'Un corte gratis',
        premiosParciales: [
          { sellos: 3, premio: '15% de descuento' },
          { sellos: 5, premio: '30% de descuento' },
        ],
        diasParaRecordar: 30,
        mensajeRecordatorio: '¡Hola {nombre}! Te esperamos en {comercio}: {progreso}.',
      },
      clientes: [
        { nombre: 'Ana Gómez', telefono: '5493434000001', acepta: true, visitas: [45, 60, 75] },
        { nombre: 'Lucía Pérez', telefono: '5493434000002', acepta: true, visitas: [2, 20, 35, 50, 65, 80, 95, 110] },
        { nombre: 'Martín Díaz', telefono: '5493434000003', acepta: false, visitas: [40] },
        { nombre: 'Sofía Ruiz', telefono: '5493434000004', acepta: true, visitas: [] },
        // Cerca del premio: 7 de 8
        { nombre: 'Valentina Ríos', telefono: '5493434000005', acepta: true, visitas: [3, 10, 17, 24, 31, 38, 45] },
        // Con sello pendiente de hoy, para aprobar desde el panel
        { nombre: 'Tomás Herrera', telefono: '5493434000006', acepta: true, visitas: [7, 14], pendienteHoy: true },
      ],
    },
    {
      slug: 'lavadero-demo',
      comercio: { nombre: 'Lavadero Demo', rubro: 'Lavadero de autos', colorPrimario: '#0284c7', colorSecundario: '#facc15', logoUrl: null },
      programa: {
        metaSellos: 5,
        premio: 'Un lavado completo gratis',
        premiosParciales: [{ sellos: 3, premio: 'Aspirado gratis' }],
        diasParaRecordar: 15,
        mensajeRecordatorio: '¡Hola {nombre}! ¿Lavamos el auto? Recordá que {progreso}.',
      },
      clientes: [
        { nombre: 'Jorge Benítez', telefono: '5493434000011', acepta: true, visitas: [16, 30, 44, 58, 72, 86] },
        { nombre: 'Carla Sosa', telefono: '5493434000012', acepta: true, visitas: [1, 8] },
        { nombre: 'Diego Molina', telefono: '5493434000013', acepta: true, visitas: [5, 12, 19, 26], pendienteHoy: true },
      ],
    },
  ];

  const links: Record<string, string> = {};
  for (const c of comercios) {
    const existe = await filas<{ id: string }>(db, sql`select id from comercio where slug = ${c.slug}`);
    if (existe[0]) await db.execute(sql`delete from comercio where id = ${existe[0].id}`);
    const { comercioId, link } = await darDeAlta(db, reloj, { slug: c.slug, comercio: c.comercio, programa: c.programa }, urlPublica);
    links[c.slug] = link;
    for (const cl of c.clientes) {
      const [nuevo] = await filas<{ id: string }>(
        db,
        sql`insert into cliente (comercio_id, nombre, telefono, acepta_mensajes, fecha_consentimiento)
            values (${comercioId}, ${cl.nombre}, ${cl.telefono}, ${cl.acepta}, ${cl.acepta ? reloj.ahora().toISOString() : null})
            returning id`,
      );
      for (const dias of cl.visitas) {
        const fecha = restarDias(hoy, dias);
        await db.execute(
          sql`insert into visita (comercio_id, cliente_id, fecha_local, estado, creada_en, resuelta_en)
              values (${comercioId}, ${nuevo!.id}, ${fecha}, 'aprobada', ${`${fecha}T15:00:00Z`}, ${`${fecha}T15:05:00Z`})`,
        );
      }
      if ('pendienteHoy' in cl && cl.pendienteHoy) {
        await db.execute(
          sql`insert into visita (comercio_id, cliente_id, fecha_local, estado, creada_en)
              values (${comercioId}, ${nuevo!.id}, ${hoy}, 'pendiente', ${reloj.ahora().toISOString()})`,
        );
      }
    }
  }
  return links;
}
