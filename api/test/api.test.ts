import { beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import type { Db } from '../src/datos/db.ts';
import { darDeAlta } from '../src/dominio/comercios.ts';
import { sembrar } from '../src/datos/seed.ts';
import { canjear } from '../src/datos/fidelizacion.ts';
import { baseDePrueba, clienteHttp, cookieDe, KvDePrueba, RelojFijo, URL_PUBLICA } from './ayudas.ts';

const programa = {
  metaSellos: 3,
  premio: 'Corte gratis',
  diasParaRecordar: 30,
  mensajeRecordatorio: 'Hola {nombre}, hace {dias} días que no venís a {comercio}',
};

async function alta(db: Db, reloj: RelojFijo, slug: string) {
  return darDeAlta(
    db,
    reloj,
    { slug, comercio: { nombre: `Comercio ${slug}`, rubro: 'Peluquería', colorPrimario: '#112233', logoUrl: null }, programa },
    URL_PUBLICA,
  );
}

const tokenDe = (link: string) => link.split('#')[1]!;

describe('API de Ritorna', () => {
  let db: Db;
  let reloj: RelojFijo;
  let http: ReturnType<typeof clienteHttp>;

  beforeEach(async () => {
    db = await baseDePrueba();
    reloj = new RelojFijo('2026-12-23T15:00:00Z');
    http = clienteHttp(db, reloj);
  });

  async function entrar(link: string) {
    const r = await http('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(link) } });
    expect(r.status).toBe(200);
    return cookieDe(r.setCookie);
  }

  it('flujo completo: registro, sello pendiente, aprobación, canje', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);

    const pub = await http('GET', '/api/publico/comercios/pelu');
    expect(pub.json).toMatchObject({ nombre: 'Comercio pelu', metaSellos: 3, premio: 'Corte gratis' });
    expect(pub.json.id).toBeUndefined();

    const reg = await http('POST', '/api/publico/comercios/pelu/registro', {
      cuerpo: { nombre: 'Ana', telefono: '0343 15 412-3456', aceptaMensajes: true },
    });
    expect(reg.status).toBe(201);
    expect(reg.json.estado).toBe('activo');
    const token = reg.json.token;

    let t = await http('GET', '/api/publico/comercios/pelu/tarjeta', { token });
    expect(t.json).toMatchObject({ estado: 'activo', obtenidos: 0, faltantes: 3, visitaHoy: null });

    expect((await http('POST', '/api/publico/comercios/pelu/sello', { token })).status).toBe(201);
    expect((await http('POST', '/api/publico/comercios/pelu/sello', { token })).status).toBe(409);
    t = await http('GET', '/api/publico/comercios/pelu/tarjeta', { token });
    expect(t.json).toMatchObject({ obtenidos: 0, visitaHoy: 'pendiente' });

    const pend = await http('GET', '/api/panel/pendientes', { cookie });
    expect(pend.json.visitas).toHaveLength(1);
    expect(pend.json.visitas[0].finalTelefono).toBe('3456');
    expect((await http('POST', `/api/panel/visitas/${pend.json.visitas[0].id}/aprobar`, { cookie })).status).toBe(200);
    t = await http('GET', '/api/publico/comercios/pelu/tarjeta', { token });
    expect(t.json).toMatchObject({ obtenidos: 1, visitaHoy: 'aprobada' });

    const clientes = await http('GET', '/api/panel/clientes', { cookie });
    const ana = clientes.json[0];
    expect(ana).toMatchObject({ nombre: 'Ana', telefono: '5493434123456', sellos: 1 });

    // Canje sin sellos suficientes
    expect((await http('POST', `/api/panel/clientes/${ana.id}/canjes`, { cookie })).status).toBe(409);

    // Dos visitas manuales más, en días distintos
    reloj.avanzarHoras(24);
    expect((await http('POST', `/api/panel/clientes/${ana.id}/visitas`, { cookie })).status).toBe(201);
    expect((await http('POST', `/api/panel/clientes/${ana.id}/visitas`, { cookie })).status).toBe(409);
    reloj.avanzarHoras(24);
    expect((await http('POST', `/api/panel/clientes/${ana.id}/visitas`, { cookie })).status).toBe(201);

    t = await http('GET', '/api/publico/comercios/pelu/tarjeta', { token });
    expect(t.json).toMatchObject({ obtenidos: 3, faltantes: 0, premioDisponible: true });

    const canje = await http('POST', `/api/panel/clientes/${ana.id}/canjes`, { cookie });
    expect(canje.status).toBe(201);
    expect(canje.json).toEqual({ numero: 1, premio: 'Corte gratis' });
    expect((await http('POST', `/api/panel/clientes/${ana.id}/canjes`, { cookie })).status).toBe(409);

    const res = await http('GET', '/api/panel/resumen', { cookie });
    expect(res.json).toEqual({ clientes: 1, visitasMes: 3, canjes: 1 });
  });

  it('un rechazo deja volver a pedir el sello el mismo día', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    const { json } = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
    await http('POST', '/api/publico/comercios/pelu/sello', { token: json.token });
    const pend = await http('GET', '/api/panel/pendientes', { cookie });
    await http('POST', `/api/panel/visitas/${pend.json.visitas[0].id}/rechazar`, { cookie });
    expect((await http('POST', '/api/publico/comercios/pelu/sello', { token: json.token })).status).toBe(201);
  });

  it('teléfono existente: dispositivo pendiente sin mostrar datos', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });

    const otro = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'X', telefono: '+54 9 343 412 3456' } });
    expect(otro.json.estado).toBe('pendiente');
    const t = await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: otro.json.token });
    expect(t.json).toEqual({ estado: 'pendiente' });
    expect((await http('POST', '/api/publico/comercios/pelu/sello', { token: otro.json.token })).status).toBe(401);

    const pend = await http('GET', '/api/panel/pendientes', { cookie });
    expect(pend.json.dispositivos).toHaveLength(1);
    expect(pend.json.dispositivos[0].nombre).toBe('Ana');
    await http('POST', `/api/panel/dispositivos/${pend.json.dispositivos[0].id}/aprobar`, { cookie });
    const t2 = await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: otro.json.token });
    expect(t2.json).toMatchObject({ estado: 'activo', nombre: 'Ana' });

    const rec = await http('POST', '/api/publico/comercios/pelu/recuperacion', { cuerpo: { telefono: '1199998888' } });
    expect(rec.status).toBe(404);
  });

  it('el link de acceso sirve una sola vez y vence a las 24 horas', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const [a, b] = await Promise.all([
      http('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(link) } }),
      http('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(link) } }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 401]);
    const sesiones = await db.execute(sql`select count(*)::int as n from sesion_comercio`);
    expect((sesiones as unknown as { rows: { n: number }[] }).rows[0]!.n).toBe(1);

    const cookie = cookieDe((a.status === 200 ? a : b).setCookie);
    expect((a.status === 200 ? a : b).setCookie).toMatch(/HttpOnly/i);
    expect((a.status === 200 ? a : b).setCookie).toMatch(/Secure/i);
    expect((a.status === 200 ? a : b).setCookie).toMatch(/SameSite=Lax/i);

    const nuevo = await http('POST', '/api/panel/links', { cookie });
    reloj.avanzarHoras(25);
    expect((await http('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(nuevo.json.link) } })).status).toBe(401);
  });

  it('sin sesión, con origen ajeno o comercio inactivo: acceso denegado', async () => {
    const { link, comercioId } = await alta(db, reloj, 'pelu');
    expect((await http('GET', '/api/panel/pendientes')).status).toBe(401);
    expect((await http('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(link) }, origen: 'https://malo.com' })).status).toBe(403);
    expect((await http('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(link) }, origen: null })).status).toBe(403);
    const cookie = await entrar(link);
    expect((await http('GET', '/api/panel/pendientes', { cookie })).status).toBe(200);
    await db.execute(sql`update comercio set activo = false where id = ${comercioId}`);
    expect((await http('GET', '/api/panel/pendientes', { cookie })).status).toBe(401);
    expect((await http('GET', '/api/publico/comercios/pelu')).status).toBe(404);
  });

  it('un comercio nunca ve ni toca datos de otro', async () => {
    const a = await alta(db, reloj, 'pelu-a');
    const b = await alta(db, reloj, 'pelu-b');
    const cookieA = await entrar(a.link);
    const cookieB = await entrar(b.link);

    const reg = await http('POST', '/api/publico/comercios/pelu-a/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
    // El token de un cliente de A no sirve en B
    expect((await http('GET', '/api/publico/comercios/pelu-b/tarjeta', { token: reg.json.token })).status).toBe(401);
    await http('POST', '/api/publico/comercios/pelu-a/sello', { token: reg.json.token });

    const pendA = await http('GET', '/api/panel/pendientes', { cookie: cookieA });
    const visitaId = pendA.json.visitas[0].id;
    const clienteId = pendA.json.visitas[0].clienteId;

    const pendB = await http('GET', '/api/panel/pendientes', { cookie: cookieB });
    expect(pendB.json).toMatchObject({ visitas: [], dispositivos: [], ultima: 0 });
    expect((await http('GET', '/api/panel/clientes', { cookie: cookieB })).json).toEqual([]);
    expect((await http('POST', `/api/panel/visitas/${visitaId}/aprobar`, { cookie: cookieB })).status).toBe(404);
    expect((await http('POST', `/api/panel/clientes/${clienteId}/visitas`, { cookie: cookieB })).status).toBe(404);
    expect((await http('POST', `/api/panel/clientes/${clienteId}/canjes`, { cookie: cookieB })).status).toBe(404);
    expect((await http('POST', `/api/panel/clientes/${clienteId}/recordatorios`, { cookie: cookieB })).status).toBe(404);
    expect((await http('DELETE', `/api/panel/clientes/${clienteId}`, { cookie: cookieB })).status).toBe(404);

    // Las sesiones de A no se ven ni se cierran desde B
    const sesA = await http('GET', '/api/panel/sesiones', { cookie: cookieA });
    expect((await http('DELETE', `/api/panel/sesiones/${sesA.json[0].id}`, { cookie: cookieB })).status).toBe(404);

    // Aunque se mande comercioId en el cuerpo, se usa el de la sesión
    const conf = await http('GET', '/api/panel/configuracion', { cookie: cookieB });
    await http('PUT', '/api/panel/configuracion', {
      cookie: cookieB,
      cuerpo: { ...conf.json, comercioId: a.comercioId, comercio: { ...conf.json.comercio, slug: 'otro', nombre: 'Nuevo B' } },
    });
    const confA = await http('GET', '/api/panel/configuracion', { cookie: cookieA });
    expect(confA.json.comercio.nombre).toBe('Comercio pelu-a');
    const confB = await http('GET', '/api/panel/configuracion', { cookie: cookieB });
    expect(confB.json.comercio).toMatchObject({ nombre: 'Nuevo B', slug: 'pelu-b' });

    // Y la base impide mezclar: una visita de A con un cliente de B falla por clave foránea
    await expect(
      db.execute(sql`insert into visita (comercio_id, cliente_id, fecha_local, estado) values (${b.comercioId}, ${clienteId}, '2026-12-23', 'aprobada')`),
    ).rejects.toThrow();
  });

  it('dos canjes a la vez no usan los mismos sellos', async () => {
    const { comercioId } = await alta(db, reloj, 'pelu');
    const reg = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
    const cl = await db.execute(sql`select id from cliente`);
    const clienteId = (cl as unknown as { rows: { id: string }[] }).rows[0]!.id;
    for (const f of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) {
      await db.execute(sql`insert into visita (comercio_id, cliente_id, fecha_local, estado) values (${comercioId}, ${clienteId}, ${f}, 'aprobada')`);
    }
    const ahora = reloj.ahora().toISOString();
    const r = await Promise.all([canjear(db, comercioId, clienteId, ahora), canjear(db, comercioId, clienteId, ahora)]);
    expect(r.map((x) => x.estado).sort()).toEqual(['canjeado', 'insuficiente']);
    // El índice único impide repetir número aunque se intente a mano
    await expect(
      db.execute(sql`insert into canje (comercio_id, cliente_id, numero, premio, sellos_usados) values (${comercioId}, ${clienteId}, 1, 'x', 3)`),
    ).rejects.toThrow();
    expect(reg.status).toBe(201);
  });

  it('a quién escribirle hoy', async () => {
    const { link, comercioId } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    for (const [nombre, tel, acepta] of [
      ['Ana', '3434000001', true],
      ['Beto', '3434000002', false],
      ['Caro', '3434000003', true],
    ] as const) {
      await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre, telefono: tel, aceptaMensajes: acepta } });
    }
    const ids = (await db.execute(sql`select id, nombre from cliente order by nombre`)) as unknown as { rows: { id: string }[] };
    const [ana, beto, caro] = ids.rows.map((r) => r.id);
    const visita = (id: string, fecha: string) =>
      db.execute(
        sql`insert into visita (comercio_id, cliente_id, fecha_local, estado, creada_en, resuelta_en)
            values (${comercioId}, ${id}, ${fecha}, 'aprobada', ${fecha + 'T15:00:00Z'}, ${fecha + 'T15:00:00Z'})`,
      );
    await visita(ana!, '2026-11-20'); // 33 días
    await visita(beto!, '2026-11-01'); // no acepta mensajes
    await visita(caro!, '2026-12-10'); // 13 días

    let lista = await http('GET', '/api/panel/recordatorios', { cookie });
    expect(lista.json).toHaveLength(1);
    expect(lista.json[0]).toMatchObject({ nombre: 'Ana', dias: 33, mensaje: 'Hola Ana, hace 33 días que no venís a Comercio pelu' });
    expect(lista.json[0].link).toBe(`https://wa.me/5493434000001?text=${encodeURIComponent(lista.json[0].mensaje)}`);

    const r = await http('POST', `/api/panel/clientes/${ana}/recordatorios`, { cookie });
    expect(r.json.link).toContain('wa.me/5493434000001');
    lista = await http('GET', '/api/panel/recordatorios', { cookie });
    expect(lista.json).toHaveLength(0);

    // Una visita nueva y 30 días después vuelve a aparecer
    await visita(ana!, '2026-12-23');
    reloj.avanzarHoras(24 * 30);
    lista = await http('GET', '/api/panel/recordatorios', { cookie });
    expect(lista.json.map((x: { nombre: string }) => x.nombre)).toEqual(['Caro', 'Ana']);
  });

  it('la sesión se renueva como máximo una vez por día y se puede cerrar', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    reloj.avanzarHoras(2);
    const r1 = await http('GET', '/api/panel/sesion', { cookie });
    expect(r1.setCookie).toBeNull();
    reloj.avanzarHoras(24);
    const r2 = await http('GET', '/api/panel/sesion', { cookie });
    expect(r2.setCookie).toContain('Max-Age=7776000');
    expect(r2.json.urlPublica).toBe(URL_PUBLICA);

    reloj.avanzarHoras(24 * 89);
    expect((await http('GET', '/api/panel/sesion', { cookie })).status).toBe(200);
    reloj.avanzarHoras(24 * 91);
    expect((await http('GET', '/api/panel/sesion', { cookie })).status).toBe(401);
  });

  it('cerrar la sesión propia deja afuera', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    expect((await http('POST', '/api/panel/salir', { cookie })).status).toBe(200);
    expect((await http('GET', '/api/panel/sesion', { cookie })).status).toBe(401);
  });

  it('eliminar cliente borra sus datos', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    const reg = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
    await http('POST', '/api/publico/comercios/pelu/sello', { token: reg.json.token });
    const [cl] = (await http('GET', '/api/panel/clientes', { cookie })).json;
    expect((await http('DELETE', `/api/panel/clientes/${cl.id}`, { cookie })).status).toBe(200);
    const quedan = (await db.execute(
      sql`select (select count(*) from visita)::int + (select count(*) from dispositivo_cliente)::int as n`,
    )) as unknown as { rows: { n: number }[] };
    expect(quedan.rows[0]!.n).toBe(0);
    expect((await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: reg.json.token })).status).toBe(401);
  });

  for (const conKv of [true, false]) {
    it(`el panel sondea novedades con un ticket, sin sesión ni base (${conKv ? 'con KV' : 'sin KV'})`, async () => {
      const kv = new KvDePrueba();
      const h = clienteHttp(db, reloj, conKv ? { NOVEDADES: kv } : {});
      const a = await alta(db, reloj, 'pelu-a');
      const b = await alta(db, reloj, 'pelu-b');
      const cookieA = cookieDe((await h('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(a.link) } })).setCookie);

      const p0 = await h('GET', '/api/panel/pendientes', { cookie: cookieA });
      expect(p0.json.ultima).toBe(0);
      const ticket = p0.json.ticket as string;
      expect((await h('GET', '/api/novedades', { ticket })).json).toEqual({ ultima: 0 });

      reloj.avanzarHoras(1);
      const reg = await h('POST', '/api/publico/comercios/pelu-a/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
      await h('POST', '/api/publico/comercios/pelu-a/sello', { token: reg.json.token });
      const n = await h('GET', '/api/novedades', { ticket });
      expect(n.json.ultima).toBeGreaterThan(0);
      if (conKv) expect(kv.datos.get(`pend:${a.comercioId}`)).toBe(String(reloj.ahora().getTime()));

      // Pedidos de otro comercio no cambian la marca de A
      const regB = await h('POST', '/api/publico/comercios/pelu-b/registro', { cuerpo: { nombre: 'Beto', telefono: '3434000099' } });
      reloj.avanzarHoras(1);
      await h('POST', '/api/publico/comercios/pelu-b/sello', { token: regB.json.token });
      expect((await h('GET', '/api/novedades', { ticket })).json.ultima).toBe(n.json.ultima);
      expect(b.comercioId).not.toBe(a.comercioId);

      // Ticket alterado, ausente o vencido: 401
      expect((await h('GET', '/api/novedades', { ticket: ticket.slice(0, -2) + 'xx' })).status).toBe(401);
      expect((await h('GET', '/api/novedades')).status).toBe(401);
      reloj.avanzarHoras(13);
      expect((await h('GET', '/api/novedades', { ticket })).status).toBe(401);
    });
  }

  it('salud y novedades no tocan la base en producción', async () => {
    const sinBase = clienteHttp(
      new Proxy(db, { get: () => { throw new Error('tocó la base'); } }) as Db,
      reloj,
      { ENTORNO: 'produccion' },
    );
    expect((await sinBase('GET', '/api/salud')).json).toEqual({ ok: true });
    const conBase = clienteHttp(db, reloj);
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = cookieDe((await conBase('POST', '/api/acceso/entrar', { cuerpo: { token: tokenDe(link) } })).setCookie);
    const { ticket } = (await conBase('GET', '/api/panel/pendientes', { cookie })).json;
    // Sin KV en producción, el sondeo responde 0 en vez de consultar la base
    expect((await sinBase('GET', '/api/novedades', { ticket })).json).toEqual({ ultima: 0 });
  });

  it('valida entradas y slugs', async () => {
    await alta(db, reloj, 'pelu');
    expect((await http('GET', '/api/publico/comercios/no-existe')).status).toBe(404);
    expect((await http('GET', '/api/publico/comercios/MAL_SLUG')).status).toBe(404);
    const r = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '123' } });
    expect(r.status).toBe(400);
    expect(r.json.mensaje).toBe('Celular inválido');
    await expect(alta(db, reloj, 'pelu')).rejects.toThrow(/Ya existe/);
  });

  it('el seed carga la peluquería y el lavadero y se niega en producción', async () => {
    const links = await sembrar(db, reloj, URL_PUBLICA, 'prueba');
    expect(Object.keys(links)).toEqual(['peluqueria-demo', 'lavadero-demo']);
    await expect(sembrar(db, reloj, URL_PUBLICA, 'produccion')).rejects.toThrow(/bloqueado/);
    await db.execute(sql`create table _entorno (nombre text primary key)`);
    await expect(sembrar(db, reloj, URL_PUBLICA, 'desarrollo')).rejects.toThrow(/marcada como producción/);
  });
});
