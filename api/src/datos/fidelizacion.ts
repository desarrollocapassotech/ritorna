import { sql } from 'drizzle-orm';
import type { ClienteFila, DispositivoPendiente, EstadoDispositivo, EstadoVisita, Resumen, VisitaPendiente } from '@ritorna/shared';
import { codigoPg, filas, UNICO_REPETIDO, type Db } from './db.ts';
import { iso } from './sql.ts';

// Todas las consultas filtran por comercio_id. Las claves foráneas compuestas
// (comercio_id, cliente_id) impiden además mezclar datos entre comercios.

const MAX_DISPOSITIVOS_PENDIENTES = 3;

// Fragmentos para consultas sobre un cliente con alias `c`.
/** Visitas aprobadas menos los sellos gastados en premios finales. */
const DISPONIBLES = sql.raw(`(
  (select count(*) from visita x where x.comercio_id = c.comercio_id and x.cliente_id = c.id and x.estado = 'aprobada')
  - (select coalesce(sum(k.sellos_usados), 0) from canje k where k.comercio_id = c.comercio_id and k.cliente_id = c.id)
)::int`);
/** Tarjeta actual: cuántos premios finales canjeó. */
const CICLO = sql.raw(`(select count(*) from canje k where k.comercio_id = c.comercio_id and k.cliente_id = c.id and k.hito is null)::int`);
/** Premios parciales ya canjeados en la tarjeta actual (lista de sellos de cada hito). */
const HITOS_USADOS = sql`(select coalesce(json_agg(k.hito), '[]'::json) from canje k
  where k.comercio_id = c.comercio_id and k.cliente_id = c.id and k.hito is not null and k.ciclo = ${CICLO})`;

/** Crea cliente y dispositivo activo. Devuelve null si el teléfono ya existe en el comercio. */
export async function crearClienteConDispositivo(
  db: Db,
  comercioId: string,
  datos: { nombre: string; telefono: string; aceptaMensajes: boolean },
  tokenHash: string,
  ahora: string,
): Promise<{ clienteId: string } | null> {
  const r = await filas<{ clienteId: string }>(
    db,
    sql`with c as (
          insert into cliente (comercio_id, nombre, telefono, acepta_mensajes, fecha_consentimiento, creado_en)
          values (${comercioId}, ${datos.nombre}, ${datos.telefono}, ${datos.aceptaMensajes},
                  ${datos.aceptaMensajes ? ahora : null}, ${ahora})
          on conflict (comercio_id, telefono) do nothing
          returning id, comercio_id
        )
        insert into dispositivo_cliente (comercio_id, cliente_id, token_hash, estado, creado_en)
        select comercio_id, id, ${tokenHash}, 'activo', ${ahora} from c
        returning cliente_id as "clienteId"`,
  );
  return r[0] ?? null;
}

/** Dispositivo pendiente para un teléfono existente (lo aprueba el comercio con la persona presente). */
export async function crearDispositivoPendiente(
  db: Db,
  comercioId: string,
  telefono: string,
  tokenHash: string,
  ahora: string,
): Promise<'creado' | 'no_existe' | 'demasiados'> {
  const r = await filas<{ id: string | null; existe: boolean }>(
    db,
    sql`with cl as (select id from cliente where comercio_id = ${comercioId} and telefono = ${telefono}),
        ins as (
          insert into dispositivo_cliente (comercio_id, cliente_id, token_hash, estado, creado_en)
          select ${comercioId}, cl.id, ${tokenHash}, 'pendiente', ${ahora} from cl
          where (select count(*) from dispositivo_cliente d
                 where d.cliente_id = cl.id and d.estado = 'pendiente') < ${MAX_DISPOSITIVOS_PENDIENTES}
          returning id
        )
        select (select id from ins) as id, exists(select 1 from cl) as existe`,
  );
  const f = r[0]!;
  if (f.id) return 'creado';
  return f.existe ? 'demasiados' : 'no_existe';
}

export async function buscarDispositivo(
  db: Db,
  comercioId: string,
  tokenHash: string,
): Promise<{ clienteId: string; estado: EstadoDispositivo } | null> {
  const r = await filas<{ clienteId: string; estado: EstadoDispositivo }>(
    db,
    sql`select cliente_id as "clienteId", estado from dispositivo_cliente
        where comercio_id = ${comercioId} and token_hash = ${tokenHash}`,
  );
  return r[0] ?? null;
}

export interface DatosTarjeta {
  nombre: string;
  aceptaMensajes: boolean;
  disponibles: number;
  hitosUsados: number[];
  visitaHoy: EstadoVisita | null;
}

export async function datosTarjeta(db: Db, comercioId: string, clienteId: string, hoy: string): Promise<DatosTarjeta | null> {
  const r = await filas<DatosTarjeta>(
    db,
    sql`select c.nombre, c.acepta_mensajes as "aceptaMensajes",
          greatest(0, ${DISPONIBLES}) as disponibles,
          ${HITOS_USADOS} as "hitosUsados",
          (select v.estado from visita v where v.comercio_id = c.comercio_id and v.cliente_id = c.id and v.fecha_local = ${hoy}
             order by (v.estado = 'rechazada'), v.creada_en desc limit 1) as "visitaHoy"
        from cliente c where c.comercio_id = ${comercioId} and c.id = ${clienteId}`,
  );
  return r[0] ?? null;
}

export async function actualizarMensajes(db: Db, comercioId: string, clienteId: string, acepta: boolean, ahora: string): Promise<void> {
  await db.execute(
    sql`update cliente set acepta_mensajes = ${acepta}, fecha_consentimiento = ${acepta ? ahora : null}
        where comercio_id = ${comercioId} and id = ${clienteId}`,
  );
}

/** Pide un sello: visita pendiente. Si ya hay una pendiente o aprobada hoy, devuelve 'ya_pedido'. */
export async function crearVisitaPendiente(
  db: Db,
  comercioId: string,
  clienteId: string,
  fecha: string,
  ahora: string,
): Promise<{ nombre: string } | 'ya_pedido'> {
  try {
    const r = await filas<{ nombre: string }>(
      db,
      sql`insert into visita (comercio_id, cliente_id, fecha_local, estado, creada_en)
          values (${comercioId}, ${clienteId}, ${fecha}, 'pendiente', ${ahora})
          returning (select nombre from cliente where comercio_id = ${comercioId} and id = ${clienteId})`,
    );
    return { nombre: r[0]!.nombre };
  } catch (e) {
    if (codigoPg(e) === UNICO_REPETIDO) return 'ya_pedido';
    throw e;
  }
}

/** Visita manual desde el panel: aprueba la pendiente de hoy o crea una aprobada. */
export async function sumarVisitaManual(
  db: Db,
  comercioId: string,
  clienteId: string,
  fecha: string,
  ahora: string,
): Promise<'sumada' | 'ya_tiene' | 'no_encontrado'> {
  try {
    const r = await filas<{ id: string }>(
      db,
      sql`with upd as (
            update visita set estado = 'aprobada', resuelta_en = ${ahora}
            where comercio_id = ${comercioId} and cliente_id = ${clienteId} and fecha_local = ${fecha} and estado = 'pendiente'
            returning id
          ),
          ins as (
            insert into visita (comercio_id, cliente_id, fecha_local, estado, creada_en, resuelta_en)
            select ${comercioId}, ${clienteId}, ${fecha}, 'aprobada', ${ahora}, ${ahora}
            where not exists (select 1 from upd)
              and exists (select 1 from cliente where comercio_id = ${comercioId} and id = ${clienteId})
            returning id
          )
          select id from upd union all select id from ins`,
    );
    return r.length > 0 ? 'sumada' : 'no_encontrado';
  } catch (e) {
    if (codigoPg(e) === UNICO_REPETIDO) return 'ya_tiene';
    throw e;
  }
}

export async function resolverVisita(db: Db, comercioId: string, visitaId: string, aprobar: boolean, ahora: string): Promise<boolean> {
  const r = await filas<{ id: string }>(
    db,
    sql`update visita set estado = ${aprobar ? 'aprobada' : 'rechazada'}, resuelta_en = ${ahora}
        where comercio_id = ${comercioId} and id = ${visitaId} and estado = 'pendiente' returning id`,
  );
  return r.length > 0;
}

export async function resolverDispositivo(db: Db, comercioId: string, dispositivoId: string, aprobar: boolean): Promise<boolean> {
  const r = await filas<{ id: string }>(
    db,
    sql`update dispositivo_cliente set estado = ${aprobar ? 'activo' : 'rechazado'}
        where comercio_id = ${comercioId} and id = ${dispositivoId} and estado = 'pendiente' returning id`,
  );
  return r.length > 0;
}

export async function listarPendientes(db: Db, comercioId: string) {
  const visitas = await filas<Omit<VisitaPendiente, 'finalTelefono'> & { telefono: string }>(
    db,
    sql`select v.id, v.cliente_id as "clienteId", c.nombre, c.telefono, ${iso('v.creada_en')} as "creadaEn"
        from visita v join cliente c on c.comercio_id = v.comercio_id and c.id = v.cliente_id
        where v.comercio_id = ${comercioId} and v.estado = 'pendiente'
        order by v.creada_en limit 100`,
  );
  const dispositivos = await filas<Omit<DispositivoPendiente, 'finalTelefono'> & { telefono: string }>(
    db,
    sql`select d.id, d.cliente_id as "clienteId", c.nombre, c.telefono, ${iso('d.creado_en')} as "creadoEn"
        from dispositivo_cliente d join cliente c on c.comercio_id = d.comercio_id and c.id = d.cliente_id
        where d.comercio_id = ${comercioId} and d.estado = 'pendiente'
        order by d.creado_en limit 100`,
  );
  return { visitas, dispositivos };
}

export async function resumen(db: Db, comercioId: string, inicioMes: string): Promise<Resumen> {
  const r = await filas<Resumen>(
    db,
    sql`select
          (select count(*)::int from cliente where comercio_id = ${comercioId}) as clientes,
          (select count(*)::int from visita where comercio_id = ${comercioId} and estado = 'aprobada' and fecha_local >= ${inicioMes}) as "visitasMes",
          (select count(*)::int from canje where comercio_id = ${comercioId}) as canjes`,
  );
  return r[0]!;
}

export type FilaCliente = Omit<ClienteFila, 'hitos'> & { hitosUsados: number[] };

export async function listarClientes(db: Db, comercioId: string, busqueda: string | undefined, hoy: string): Promise<FilaCliente[]> {
  const q = busqueda?.trim() ?? '';
  const digitos = q.replace(/\D/g, '');
  const filtro = q
    ? digitos.length >= 3
      ? sql`and (c.nombre ilike ${'%' + q + '%'} or c.telefono like ${'%' + digitos + '%'})`
      : sql`and c.nombre ilike ${'%' + q + '%'}`
    : sql``;
  return filas<FilaCliente>(
    db,
    sql`select c.id, c.nombre, c.telefono, c.acepta_mensajes as "aceptaMensajes",
          greatest(0, coalesce(v.aprobadas, 0) - coalesce(k.usados, 0))::int as sellos,
          ${HITOS_USADOS} as "hitosUsados",
          v.ultima::text as "ultimaVisita",
          (select h.estado from visita h where h.comercio_id = c.comercio_id and h.cliente_id = c.id and h.fecha_local = ${hoy}
             order by (h.estado = 'rechazada') limit 1) as "visitaHoy"
        from cliente c
        left join lateral (
          select count(*) as aprobadas, max(fecha_local) as ultima from visita
          where comercio_id = c.comercio_id and cliente_id = c.id and estado = 'aprobada'
        ) v on true
        left join lateral (
          select sum(sellos_usados) as usados from canje where comercio_id = c.comercio_id and cliente_id = c.id
        ) k on true
        where c.comercio_id = ${comercioId} ${filtro}
        order by v.ultima desc nulls last, c.nombre
        limit 200`,
  );
}

export async function eliminarCliente(db: Db, comercioId: string, clienteId: string): Promise<boolean> {
  // Las claves foráneas borran en cascada dispositivos, visitas, canjes y recordatorios.
  const r = await filas<{ id: string }>(
    db,
    sql`delete from cliente where comercio_id = ${comercioId} and id = ${clienteId} returning id`,
  );
  return r.length > 0;
}

export type ResultadoCanje =
  | { estado: 'canjeado'; numero: number; premio: string }
  | { estado: 'insuficiente' }
  | { estado: 'ya_usado' }
  | { estado: 'sin_premio' }
  | { estado: 'no_encontrado' };

/**
 * Canje atómico: una sola sentencia calcula los sellos disponibles y el número
 * correlativo. Si dos canjes corren a la vez, ambos calculan el mismo número y el
 * índice único (cliente_id, numero) hace fallar a uno; ese se reintenta con los datos
 * nuevos y ya no le alcanzan los sellos (o el parcial ya figura usado). Guarda el premio vigente.
 *
 * hito null: premio final, gasta la meta y empieza otra tarjeta.
 * hito N: premio parcial de N sellos, no gasta sellos, una vez por tarjeta (índice canje_hito_uq).
 */
export async function canjear(db: Db, comercioId: string, clienteId: string, ahora: string, hito: number | null = null): Promise<ResultadoCanje> {
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await filas<{ numero: number | null; premio: string | null; existe: boolean; hayPremio: boolean; usado: boolean }>(
        db,
        sql`with s as (
              select c.id as cliente_id, p.meta_sellos, ${DISPONIBLES} as disponibles, ${CICLO} as ciclo,
                (select coalesce(max(numero), 0) + 1 from canje k where k.cliente_id = c.id) as numero,
                ${
                  hito === null
                    ? sql`p.premio, p.meta_sellos as requeridos`
                    : sql`(select e->>'premio' from jsonb_array_elements(p.premios_parciales) e
                           where (e->>'sellos')::int = ${hito} and ${hito} < p.meta_sellos) as premio, ${hito}::int as requeridos`
                }
              from cliente c join programa p on p.comercio_id = c.comercio_id
              where c.comercio_id = ${comercioId} and c.id = ${clienteId}
            ),
            u as (
              select exists(select 1 from canje k, s where k.cliente_id = s.cliente_id and k.ciclo = s.ciclo and k.hito = ${hito}) as usado
            ),
            ins as (
              insert into canje (comercio_id, cliente_id, numero, premio, sellos_usados, hito, ciclo, creado_en)
              select ${comercioId}, cliente_id, numero, premio, ${hito === null ? sql`meta_sellos` : sql`0`}, ${hito}, ciclo, ${ahora} from s
              where premio is not null and disponibles >= requeridos and not (select usado from u)
              returning numero, premio
            )
            select (select numero from ins) as numero, (select premio from ins) as premio,
              exists(select 1 from s) as existe,
              exists(select 1 from s where premio is not null) as "hayPremio",
              (select usado from u) as usado`,
      );
      const f = r[0]!;
      if (!f.existe) return { estado: 'no_encontrado' };
      if (f.numero !== null && f.premio !== null) return { estado: 'canjeado', numero: f.numero, premio: f.premio };
      if (!f.hayPremio) return { estado: 'sin_premio' };
      if (f.usado) return { estado: 'ya_usado' };
      return { estado: 'insuficiente' };
    } catch (e) {
      if (codigoPg(e) !== UNICO_REPETIDO) throw e;
    }
  }
  return { estado: 'insuficiente' };
}

export interface FilaRecordable {
  clienteId: string;
  nombre: string;
  telefono: string;
  ultimaVisita: string;
  disponibles: number;
  hitosUsados: number[];
}

/**
 * Clientes que aceptan mensajes, cuya última visita aprobada fue hace diasParaRecordar
 * o más, sin recordatorio posterior a esa visita.
 */
export async function listarParaRecordar(db: Db, comercioId: string, hoy: string): Promise<FilaRecordable[]> {
  return filas<FilaRecordable>(
    db,
    sql`select c.id as "clienteId", c.nombre, c.telefono, v.ultima::text as "ultimaVisita",
          ${DISPONIBLES} as disponibles, ${HITOS_USADOS} as "hitosUsados"
        from cliente c
        join programa p on p.comercio_id = c.comercio_id
        join lateral (
          select max(fecha_local) as ultima, max(coalesce(resuelta_en, creada_en)) as ultima_en from visita
          where comercio_id = c.comercio_id and cliente_id = c.id and estado = 'aprobada'
        ) v on v.ultima is not null
        where c.comercio_id = ${comercioId} and c.acepta_mensajes
          and v.ultima <= ${hoy}::date - p.dias_para_recordar
          and not exists (
            select 1 from recordatorio r
            where r.comercio_id = c.comercio_id and r.cliente_id = c.id and r.creado_en > v.ultima_en
          )
        order by v.ultima
        limit 200`,
  );
}

export async function registrarRecordatorio(
  db: Db,
  comercioId: string,
  clienteId: string,
  ahora: string,
): Promise<{ nombre: string; telefono: string; ultimaVisita: string | null; disponibles: number; hitosUsados: number[] } | null> {
  const r = await filas<{ nombre: string; telefono: string; ultimaVisita: string | null; disponibles: number; hitosUsados: number[] }>(
    db,
    sql`with ins as (
          insert into recordatorio (comercio_id, cliente_id, creado_en)
          select comercio_id, id, ${ahora} from cliente
          where comercio_id = ${comercioId} and id = ${clienteId} and acepta_mensajes
          returning cliente_id
        )
        select c.nombre, c.telefono,
          (select max(fecha_local)::text from visita where comercio_id = c.comercio_id and cliente_id = c.id and estado = 'aprobada') as "ultimaVisita",
          ${DISPONIBLES} as disponibles, ${HITOS_USADOS} as "hitosUsados"
        from cliente c join ins on ins.cliente_id = c.id
        where c.comercio_id = ${comercioId}`,
  );
  return r[0] ?? null;
}
