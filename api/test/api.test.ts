import { hashContrasena } from '../src/seguridad/contrasena.ts';
import { beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import type { Db } from '../src/datos/db.ts';
import { darDeAlta } from '../src/dominio/comercios.ts';
import { sembrar } from '../src/datos/seed.ts';
import { crearApp } from '../src/http/app.ts';
import { avisarComercio } from '../src/dominio/avisos.ts';
import { canjear } from '../src/datos/fidelizacion.ts';
import { baseDePrueba, clienteHttp, cookieDe, KvDePrueba, RelojFijo, URL_PUBLICA } from './ayudas.ts';

const programa = {
  metaSellos: 3,
  premio: 'Corte gratis',
  diasParaRecordar: 30,
  mensajeRecordatorio: 'Hola {nombre}, hace {dias} días que no venís a {comercio}: {progreso}',
};

async function alta(db: Db, reloj: RelojFijo, slug: string) {
  return darDeAlta(
    db,
    reloj,
    { slug, comercio: { nombre: `Comercio ${slug}`, rubro: 'Peluquería', colorPrimario: '#112233', colorSecundario: null, logoUrl: null }, programa },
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

  it('tarjeta de ejemplo: el sello se suma solo, uno por día', async () => {
    const { link } = await alta(db, reloj, 'ejemplo');
    const cookie = await entrar(link);
    const reg = await http('POST', '/api/publico/comercios/ejemplo/registro', { cuerpo: { nombre: 'Leo', telefono: '343 400 0000', aceptaMensajes: false } });
    const token = reg.json.token;
    expect((await http('POST', '/api/publico/comercios/ejemplo/sello', { token })).status).toBe(201);
    const t = await http('GET', '/api/publico/comercios/ejemplo/tarjeta', { token });
    expect(t.json).toMatchObject({ obtenidos: 1, visitaHoy: 'aprobada' });
    expect((await http('POST', '/api/publico/comercios/ejemplo/sello', { token })).status).toBe(409);
    expect((await http('GET', '/api/panel/pendientes', { cookie })).json.visitas).toHaveLength(0);
  });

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

  it('doble toque en "Pedir mi sello": dos pedidos simultáneos crean una sola visita', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    const { json } = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
    const r = await Promise.all([
      http('POST', '/api/publico/comercios/pelu/sello', { token: json.token }),
      http('POST', '/api/publico/comercios/pelu/sello', { token: json.token }),
    ]);
    expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
    expect((await http('GET', '/api/panel/pendientes', { cookie })).json.visitas).toHaveLength(1);
  });

  it('un cliente solo accede a su propia tarjeta', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    const ana = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } });
    const beto = await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Beto', telefono: '3434999888' } });

    await http('POST', '/api/publico/comercios/pelu/sello', { token: ana.json.token });
    const pend = await http('GET', '/api/panel/pendientes', { cookie });
    await http('POST', `/api/panel/visitas/${pend.json.visitas[0].id}/aprobar`, { cookie });

    // Cada token ve solo los datos de su dueño
    expect((await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: ana.json.token })).json).toMatchObject({ nombre: 'Ana', obtenidos: 1 });
    expect((await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: beto.json.token })).json).toMatchObject({ nombre: 'Beto', obtenidos: 0 });

    // Sin token, con uno inventado o con uno mal formado: nada
    expect((await http('GET', '/api/publico/comercios/pelu/tarjeta')).status).toBe(401);
    expect((await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: 'A'.repeat(43) })).status).toBe(401);
    expect((await http('GET', '/api/publico/comercios/pelu/tarjeta', { token: 'x' })).status).toBe(401);
    expect((await http('POST', '/api/publico/comercios/pelu/sello', { token: 'A'.repeat(43) })).status).toBe(401);
    expect((await http('PUT', '/api/publico/comercios/pelu/mensajes', { token: 'A'.repeat(43), cuerpo: { acepta: false } })).status).toBe(401);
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
    // Inactivo: la sesión sigue, pero el panel queda bloqueado
    expect((await http('GET', '/api/panel/pendientes', { cookie })).status).toBe(403);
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

    // Un dispositivo pendiente de A no se aprueba ni se rechaza desde B
    await http('POST', '/api/publico/comercios/pelu-a/recuperacion', { cuerpo: { telefono: '3434123456' } });
    const dispA = (await http('GET', '/api/panel/pendientes', { cookie: cookieA })).json.dispositivos[0].id;
    expect((await http('POST', `/api/panel/dispositivos/${dispA}/aprobar`, { cookie: cookieB })).status).toBe(404);
    expect((await http('POST', `/api/panel/dispositivos/${dispA}/rechazar`, { cookie: cookieB })).status).toBe(404);
    expect((await http('GET', '/api/panel/pendientes', { cookie: cookieA })).json.dispositivos).toHaveLength(1);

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

  it('premios parciales: se usan una vez por tarjeta y no gastan sellos', async () => {
    const { comercioId, link } = await alta(db, reloj, 'pelu'); // meta 3, "Corte gratis"
    const cookie = await entrar(link);
    const conf = (await http('GET', '/api/panel/configuracion', { cookie })).json;
    const guardar = (premiosParciales: unknown) =>
      http('PUT', '/api/panel/configuracion', { cookie, cuerpo: { ...conf, programa: { ...conf.programa, premiosParciales } } });

    // Validaciones: menos sellos que el final, sin repetir, como mucho 2 parciales
    expect((await guardar([{ sellos: 3, premio: '50%' }])).json.mensaje).toMatch(/menos sellos que el premio final/);
    expect((await guardar([{ sellos: 1, premio: 'a' }, { sellos: 1, premio: 'b' }])).status).toBe(400);
    expect((await guardar([{ sellos: 1, premio: 'a' }, { sellos: 2, premio: 'b' }, { sellos: 2, premio: 'c' }])).status).toBe(400);
    expect((await guardar([{ sellos: 2, premio: '20% de descuento' }, { sellos: 1, premio: '10% de descuento' }])).status).toBe(200);
    expect((await http('GET', '/api/panel/configuracion', { cookie })).json.programa.premiosParciales).toEqual([
      { sellos: 1, premio: '10% de descuento' },
      { sellos: 2, premio: '20% de descuento' },
    ]);

    const { token } = (await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } })).json;
    const clienteId = ((await db.execute(sql`select id from cliente`)) as unknown as { rows: { id: string }[] }).rows[0]!.id;
    const visita = (f: string) =>
      db.execute(sql`insert into visita (comercio_id, cliente_id, fecha_local, estado) values (${comercioId}, ${clienteId}, ${f}, 'aprobada')`);
    const estados = async () =>
      ((await http('GET', '/api/publico/comercios/pelu/tarjeta', { token })).json.hitos as { sellos: number; estado: string }[]).map(
        (h) => `${h.sellos}:${h.estado}`,
      );
    const canjear = (hito?: number) =>
      http('POST', `/api/panel/clientes/${clienteId}/canjes`, { cookie, cuerpo: hito === undefined ? undefined : { hito } });

    await visita('2026-12-01');
    expect(await estados()).toEqual(['1:disponible', '2:bloqueado', '3:bloqueado']);
    expect((await canjear(2)).status).toBe(409); // le falta un sello

    // Doble toque en el panel: un solo canje del parcial
    const dos = await Promise.all([canjear(1), canjear(1)]);
    expect(dos.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(dos.find((r) => r.status === 201)!.json.premio).toBe('10% de descuento');
    expect(await estados()).toEqual(['1:usado', '2:bloqueado', '3:bloqueado']);
    expect((await canjear(4)).status).toBe(404); // no existe un premio de 4 sellos

    await visita('2026-12-02');
    await visita('2026-12-03');
    // El parcial no gastó sellos: llega a la meta igual
    expect(await estados()).toEqual(['1:usado', '2:disponible', '3:disponible']);
    const lista = (await http('GET', '/api/panel/clientes', { cookie })).json;
    expect(lista[0].hitos.filter((h: { estado: string }) => h.estado === 'disponible')).toHaveLength(2);

    // El final gasta la meta y empieza otra tarjeta: los parciales vuelven a estar
    expect((await canjear()).json.premio).toBe('Corte gratis');
    expect(await estados()).toEqual(['1:bloqueado', '2:bloqueado', '3:bloqueado']);
    await visita('2026-12-04');
    expect(await estados()).toEqual(['1:disponible', '2:bloqueado', '3:bloqueado']);
    expect((await canjear(1)).status).toBe(201);
  });

  it('un comercio se da de alta solo, entra al panel en el momento y después entra con WhatsApp y contraseña', async () => {
    const datos = { nombre: 'Barbería Don Juan', rubro: 'Barbería', premio: 'Un corte gratis', metaSellos: 8, telefono: '0343 15 412-3456', contrasena: 'tijera-2026' };
    const r = await http('POST', '/api/acceso/alta', { cuerpo: datos });
    expect(r.status).toBe(201);
    expect(r.json).toEqual({ ok: true });
    // Activo al toque: ya tiene sesión, su tarjeta pública funciona y está en la prueba gratis
    expect(r.setCookie).toBeTruthy();
    const alAlta = await http('GET', '/api/panel/sesion', { cookie: cookieDe(r.setCookie) });
    expect(alAlta.status).toBe(200);
    expect(alAlta.json.suspendido).toBe(false);
    expect(alAlta.json.suscripcion.suscripto).toBe(false);
    expect((await http('GET', '/api/publico/comercios/barberia-don-juan')).status).toBe(200);
    const entrar = (telefono: string, contrasena: string) => http('POST', '/api/acceso/contrasena', { cuerpo: { telefono, contrasena } });
    // Con la contraseña mal no entra
    expect((await entrar('3434123456', 'otra-cosa')).status).toBe(401);
    const primera = await entrar('3434123456', 'tijera-2026');
    expect(primera.status).toBe(200);
    const sesion = await http('GET', '/api/panel/sesion', { cookie: cookieDe(primera.setCookie) });
    expect(sesion.json.comercio).toMatchObject({ slug: 'barberia-don-juan', nombre: 'Barbería Don Juan' });
    expect(sesion.json.programa).toMatchObject({ metaSellos: 8, premio: 'Un corte gratis', premiosParciales: [] });
    expect(sesion.json.acceso).toEqual({ telefono: '5493434123456' });
    // En la base no queda la contraseña, solo su hash con sal
    const guardado = (await db.execute(sql`select clave_hash from comercio`)) as unknown as { rows: { clave_hash: string }[] };
    expect(guardado.rows[0]!.clave_hash).toMatch(/^pbkdf2-sha256\$\d+\$/);
    expect(guardado.rows[0]!.clave_hash).not.toContain('tijera');

    // Mismo WhatsApp: no deja crear otro comercio
    const repetido = await http('POST', '/api/acceso/alta', { cuerpo: { ...datos, nombre: 'Otra' } });
    expect(repetido.status).toBe(409);
    expect(repetido.json.mensaje).toContain('WhatsApp');
    // Mismo nombre con otro WhatsApp: otro slug
    expect((await http('POST', '/api/acceso/alta', { cuerpo: { ...datos, telefono: '11 1234-5678' } })).status).toBe(201);
    const slugs = (await db.execute(sql`select slug from comercio order by slug`)) as unknown as { rows: { slug: string }[] };
    expect(slugs.rows.map((x) => x.slug)).toEqual(['barberia-don-juan', 'barberia-don-juan-2']);
    // Contraseña corta: rechazada con mensaje claro
    const corta = await http('POST', '/api/acceso/alta', { cuerpo: { ...datos, telefono: '11 2222-3333', contrasena: '123' } });
    expect(corta.status).toBe(400);
    expect(corta.json.mensaje).toContain('8 caracteres');

    // Entrar desde otro equipo, con el número escrito de otra forma
    const entrada = await entrar('+54 9 343 412 3456', 'tijera-2026');
    expect(entrada.status).toBe(200);
    const cookie = cookieDe(entrada.setCookie);
    expect((await http('GET', '/api/panel/sesion', { cookie })).json.comercio.slug).toBe('barberia-don-juan');
    // Contraseña mal y WhatsApp inexistente: mismo error
    const mal = await entrar('3434123456', 'otra-cosa');
    const noExiste = await entrar('3435555555', 'tijera-2026');
    expect([mal.status, noExiste.status]).toEqual([401, 401]);
    expect(mal.json.mensaje).toBe(noExiste.json.mensaje);

    // Cambiar la contraseña pide la actual
    const cambiar = (cuerpo: object) => http('PUT', '/api/panel/acceso', { cookie, cuerpo });
    expect((await cambiar({ telefono: '3434123456', contrasena: 'peine-nuevo-1' })).status).toBe(401);
    expect((await cambiar({ telefono: '3434123456', contrasena: 'peine-nuevo-1', actual: 'tijera-2026' })).status).toBe(200);
    expect((await entrar('3434123456', 'tijera-2026')).status).toBe(401);
    expect((await entrar('3434123456', 'peine-nuevo-1')).status).toBe(200);
    // No se puede pasar a un WhatsApp que ya usa otro comercio
    expect((await cambiar({ telefono: '11 1234-5678', contrasena: 'peine-nuevo-1', actual: 'peine-nuevo-1' })).status).toBe(409);

    // Suspendido: puede entrar, y el panel solo le muestra el aviso de suscripción
    await db.execute(sql`update comercio set activo = false where slug = 'barberia-don-juan'`);
    const suspendido = await entrar('3434123456', 'peine-nuevo-1');
    expect(suspendido.status).toBe(200);
    const c2 = cookieDe(suspendido.setCookie);
    expect((await http('GET', '/api/panel/sesion', { cookie: c2 })).json.suspendido).toBe(true);
    expect((await http('GET', '/api/panel/pendientes', { cookie: c2 })).status).toBe(403);
    expect((await http('POST', '/api/panel/salir', { cookie: c2 })).status).toBe(200);
  });

  it('tras 5 contraseñas mal seguidas bloquea ese WhatsApp 15 minutos', async () => {
    await http('POST', '/api/acceso/alta', {
      cuerpo: { nombre: 'Lavadero', rubro: 'Lavadero de autos', premio: 'Lavado gratis', metaSellos: 5, telefono: '3434123456', contrasena: 'espuma-2026' },
    });
    await db.execute(sql`update comercio set pendiente = false, activo = true`);
    const entrar = (contrasena: string) => http('POST', '/api/acceso/contrasena', { cuerpo: { telefono: '3434123456', contrasena } });
    for (let i = 0; i < 5; i++) expect((await entrar('mal-' + i)).status).toBe(401);
    // Bloqueado: ni con la buena
    expect((await entrar('espuma-2026')).status).toBe(429);
    reloj.avanzarHoras(0.5);
    expect((await entrar('espuma-2026')).status).toBe(200);
  });

  it('un comercio sin acceso (creado antes) carga WhatsApp y contraseña sin pedir una actual', async () => {
    const { link } = await alta(db, reloj, 'viejo');
    const cookie = cookieDe((await http('POST', '/api/acceso/entrar', { cuerpo: { token: link.split('#')[1] } })).setCookie);
    expect((await http('GET', '/api/panel/sesion', { cookie })).json.acceso).toBeNull();
    const r = await http('PUT', '/api/panel/acceso', { cookie, cuerpo: { telefono: '3434123456', contrasena: 'primera-clave' } });
    expect(r.status).toBe(200);
    expect(r.json.acceso).toEqual({ telefono: '5493434123456' });
  });

  it('el alta pide Turnstile cuando hay secreto, y en producción sin secreto está cerrada', async () => {
    const datos = { nombre: 'Lavadero', rubro: 'Lavadero de autos', premio: 'Lavado gratis', metaSellos: 5, telefono: '3434123456', contrasena: 'espuma-2026' };
    const prod = clienteHttp(db, reloj, { ENTORNO: 'produccion' });
    expect((await prod('POST', '/api/acceso/alta', { cuerpo: datos })).status).toBe(409);
    // Con secreto y sin token de Turnstile: rechazado sin llamar a Cloudflare
    const conSecreto = clienteHttp(db, reloj, { TURNSTILE_SECRETO: 'x' });
    expect((await conSecreto('POST', '/api/acceso/alta', { cuerpo: datos })).status).toBe(401);
    expect((await db.execute(sql`select count(*)::int as n from comercio`)) as unknown as { rows: { n: number }[] }).toMatchObject({ rows: [{ n: 0 }] });
  });

  it('los videos se sirven por rangos para poder saltar a otro punto', async () => {
    const bytes = new Uint8Array(100).map((_, i) => i);
    const app = crearApp({ crearDb: () => db, reloj });
    const env = {
      DATABASE_URL: 'x',
      ENTORNO: 'produccion' as const,
      URL_PUBLICA,
      ASSETS: { fetch: async () => new Response(bytes, { headers: { 'Content-Type': 'video/mp4' } }) },
    };
    const ir = (rango?: string) => app.request(`${URL_PUBLICA}/reel.mp4`, { headers: rango ? { Range: rango } : {} }, env);

    const entero = await ir();
    expect(entero.status).toBe(200);
    expect(entero.headers.get('Accept-Ranges')).toBe('bytes');

    const parte = await ir('bytes=10-19');
    expect(parte.status).toBe(206);
    expect(parte.headers.get('Content-Range')).toBe('bytes 10-19/100');
    expect([...new Uint8Array(await parte.arrayBuffer())]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);

    expect((await ir('bytes=90-')).headers.get('Content-Range')).toBe('bytes 90-99/100');
    expect((await ir('bytes=-5')).headers.get('Content-Range')).toBe('bytes 95-99/100');
    expect((await ir('bytes=200-')).status).toBe(416);
  });

  it('dominios: la presentación en el sitio y todo lo demás en la app', async () => {
    const pedidos: string[] = [];
    const assets = {
      fetch: async (r: Request | URL) => {
        const camino = new URL(r instanceof Request ? r.url : r).pathname;
        pedidos.push(camino);
        return new Response(camino === '/app' ? '<html>app</html>' : '<html>home</html>', { headers: { 'Content-Type': 'text/html' } });
      },
    };
    const app = crearApp({ crearDb: () => db, reloj });
    const env = {
      DATABASE_URL: 'x',
      ENTORNO: 'produccion' as const,
      URL_PUBLICA: 'https://app.sitio.test',
      URL_SITIO: 'https://sitio.test',
      ASSETS: assets,
    };
    const ir = (url: string, metodo = 'GET') => app.request(url, { method: metodo, redirect: 'manual' }, env);

    // En el sitio: la home se sirve; las pantallas de la app redirigen con el mismo camino
    expect(await (await ir('https://sitio.test/')).text()).toContain('home');
    expect((await ir('https://sitio.test/robots.txt')).status).toBe(200);
    // Páginas por rubro y el mapa del sitio también viven en el sitio
    expect((await ir('https://sitio.test/barberias')).status).toBe(200);
    expect(pedidos.at(-1)).toBe('/barberias');
    expect((await ir('https://sitio.test/sitemap.xml')).status).toBe(200);
    const r = await ir('https://sitio.test/c/barber-bros?x=1');
    expect(r.status).toBe(301);
    expect(r.headers.get('Location')).toBe('https://app.sitio.test/c/barber-bros?x=1');
    expect((await ir('https://sitio.test/admin')).headers.get('Location')).toBe('https://app.sitio.test/admin');
    expect((await ir('https://sitio.test/api/acceso/alta', 'POST')).status).toBe(404);

    // En la app: la raíz es el panel, y el resto anda igual
    const raiz = await ir('https://app.sitio.test/');
    expect(raiz.status).toBe(302);
    expect(raiz.headers.get('Location')).toBe('/admin');
    expect((await ir('https://app.sitio.test/api/salud')).status).toBe(200);
    const tarjeta = await ir('https://app.sitio.test/c/barber-bros');
    expect(tarjeta.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    // Las pantallas de la app reciben el HTML de la app, no la presentación prearmada
    expect(await tarjeta.text()).toContain('app');
    expect(await (await ir('https://app.sitio.test/otra-pantalla')).text()).toContain('app');
  });

  it('admin de comercios: contraseña propia, lista con métricas, link de entrada y suspender', async () => {
    const claveHash = await hashContrasena('dueño-de-ritorna-2026');
    const admin = clienteHttp(db, reloj, { ADMIN_CLAVE_HASH: claveHash });
    const a = await alta(db, reloj, 'pelu');
    const cookiePanel = await entrar(a.link);

    // Sin sesión de gestión, nada
    expect((await admin('GET', '/api/gestion/comercios')).status).toBe(401);
    // Sin hash configurado, no hay admin
    expect((await http('POST', '/api/gestion/entrar', { cuerpo: { contrasena: 'x' } })).status).toBe(409);
    expect((await admin('POST', '/api/gestion/entrar', { cuerpo: { contrasena: 'otra' } })).status).toBe(401);
    const login = await admin('POST', '/api/gestion/entrar', { cuerpo: { contrasena: 'dueño-de-ritorna-2026' } });
    expect(login.status).toBe(200);
    expect(login.setCookie).toContain('HttpOnly');
    const cookie = cookieDe(login.setCookie);
    // La cookie del panel de un comercio no sirve en gestión, y la de gestión no sirve con otro hash
    expect((await admin('GET', '/api/gestion/comercios', { cookie: cookiePanel })).status).toBe(401);
    const otroHash = clienteHttp(db, reloj, { ADMIN_CLAVE_HASH: await hashContrasena('otra-clave-larga') });
    expect((await otroHash('GET', '/api/gestion/comercios', { cookie })).status).toBe(401);

    const lista = await admin('GET', '/api/gestion/comercios', { cookie });
    expect(lista.status).toBe(200);
    expect(lista.json).toHaveLength(1);
    expect(lista.json[0]).toMatchObject({ slug: 'pelu', activo: true, clientes: 0, visitas30: 0, canjes: 0 });
    expect(lista.json[0].ultimoUso).not.toBeNull();
    const id: string = lista.json[0].id;

    const det = await admin('GET', `/api/gestion/comercios/${id}`, { cookie });
    expect(det.json.urlTarjeta).toMatch(/\/c\/pelu$/);
    expect(det.json.sesiones).toHaveLength(1);
    expect((await admin('GET', '/api/gestion/comercios/00000000-0000-0000-0000-000000000000', { cookie })).status).toBe(404);

    // Link de entrada para un comercio que no puede entrar
    const link = await admin('POST', `/api/gestion/comercios/${id}/link`, { cookie });
    expect(link.status).toBe(201);
    const cookieNueva = await entrar(link.json.link);
    expect((await http('GET', '/api/panel/sesion', { cookie: cookieNueva })).status).toBe(200);

    // Suspender: sigue entrando, pero solo ve su sesión (marcada como suspendida); todo lo demás, bloqueado
    expect((await admin('POST', `/api/gestion/comercios/${id}/estado`, { cookie, cuerpo: { activo: false } })).status).toBe(200);
    const suspendida = await http('GET', '/api/panel/sesion', { cookie: cookieNueva });
    expect(suspendida.status).toBe(200);
    expect(suspendida.json.suspendido).toBe(true);
    for (const ruta of ['/api/panel/pendientes', '/api/panel/clientes', '/api/panel/configuracion']) {
      const r = await http('GET', ruta, { cookie: cookieNueva });
      expect([ruta, r.status, r.json.error]).toEqual([ruta, 403, 'suspendido']);
    }
    expect((await http('PUT', '/api/panel/acceso', { cookie: cookieNueva, cuerpo: { telefono: '3434123456', contrasena: 'una-clave-larga' } })).status).toBe(403);
    expect((await admin('POST', `/api/gestion/comercios/${id}/link`, { cookie })).status).toBe(409);
    expect((await http('GET', '/api/publico/comercios/pelu')).status).toBe(404);
    // Reactivar
    expect((await admin('POST', `/api/gestion/comercios/${id}/estado`, { cookie, cuerpo: { activo: true } })).status).toBe(200);
    expect((await http('GET', '/api/publico/comercios/pelu')).status).toBe(200);

    // Prueba gratis de 60 días; al marcarlo suscripto, el panel lo sabe
    const ses = (await http('GET', '/api/panel/sesion', { cookie: await entrar((await admin('POST', `/api/gestion/comercios/${id}/link`, { cookie })).json.link) })).json;
    expect(ses.suscripcion.suscripto).toBe(false);
    expect(Date.parse(ses.suscripcion.pruebaHasta) - Date.parse(lista.json[0].creadoEn)).toBe(60 * 86_400_000);
    expect((await admin('POST', `/api/gestion/comercios/${id}/estado`, { cookie, cuerpo: { suscripto: true } })).status).toBe(200);
    expect((await admin('GET', '/api/gestion/comercios', { cookie })).json[0]).toMatchObject({ suscripto: true, activo: true });

    // Alta desde la web: llega activa en prueba gratis (ya entra); al marcarla suscripta sigue activa
    const datos = { nombre: 'Uñas Lu', rubro: 'Manicuría / uñas', premio: 'Esmaltado gratis', metaSellos: 6, telefono: '3435000111', contrasena: 'esmalte-2026' };
    expect((await http('POST', '/api/acceso/alta', { cuerpo: datos })).status).toBe(201);
    const nuevo = (await admin('GET', '/api/gestion/comercios', { cookie })).json[0];
    expect(nuevo).toMatchObject({ slug: 'unas-lu', pendiente: false, activo: true, suscripto: false, telefono: '5493435000111' });
    expect((await admin('POST', `/api/gestion/comercios/${nuevo.id}/estado`, { cookie, cuerpo: { suscripto: true } })).status).toBe(200);
    expect((await admin('GET', `/api/gestion/comercios/${nuevo.id}`, { cookie })).json.comercio).toMatchObject({ pendiente: false, activo: true, suscripto: true });
    expect((await http('POST', '/api/acceso/contrasena', { cuerpo: { telefono: datos.telefono, contrasena: datos.contrasena } })).status).toBe(200);

    // Vence a las 12 horas
    reloj.avanzarHoras(13);
    expect((await admin('GET', '/api/gestion/comercios', { cookie })).status).toBe(401);
  });

  it('admin de comercios: solo vive en su dominio', async () => {
    const app = crearApp({ crearDb: () => db, reloj });
    const env = {
      DATABASE_URL: 'x',
      ENTORNO: 'produccion' as const,
      URL_PUBLICA: 'https://app.sitio.test',
      URL_SITIO: 'https://sitio.test',
      URL_ADMIN: 'https://admin.sitio.test',
      SECRETO_PANEL: 's',
      ADMIN_CLAVE_HASH: await hashContrasena('dueño-de-ritorna-2026'),
      ASSETS: { fetch: async () => new Response('<html>app</html>', { headers: { 'Content-Type': 'text/html' } }) },
    };
    const ir = (url: string, metodo = 'GET', origen?: string) =>
      app.request(url, {
        method: metodo,
        redirect: 'manual',
        headers: { 'Content-Type': 'application/json', ...(origen ? { Origin: origen } : {}) },
        body: metodo === 'POST' ? JSON.stringify({ contrasena: 'dueño-de-ritorna-2026' }) : undefined,
      }, env);
    // En el host del admin: la raíz lleva a /gestion, y la API de gestión acepta su propio origen
    expect((await ir('https://admin.sitio.test/')).headers.get('Location')).toBe('/gestion');
    expect((await ir('https://admin.sitio.test/gestion')).status).toBe(200);
    expect((await ir('https://admin.sitio.test/api/gestion/entrar', 'POST', 'https://admin.sitio.test')).status).toBe(200);
    expect((await ir('https://admin.sitio.test/api/gestion/entrar', 'POST', 'https://app.sitio.test')).status).toBe(403);
    // Lo demás no existe ahí
    expect((await ir('https://admin.sitio.test/admin')).status).toBe(404);
    expect((await ir('https://admin.sitio.test/api/salud')).status).toBe(404);
    // En la app y en el sitio, la gestión no existe
    expect((await ir('https://app.sitio.test/gestion')).status).toBe(404);
    expect((await ir('https://app.sitio.test/api/gestion/entrar', 'POST', 'https://app.sitio.test')).status).toBe(404);
  });

  it('push: el comercio recibe un aviso por cada pedido, solo en sus dispositivos con sesión abierta', async () => {
    const a = await alta(db, reloj, 'pelu');
    const b = await alta(db, reloj, 'otro');
    const cookieA = await entrar(a.link);
    const cookieB = await entrar(b.link);
    const sus = (n: number) => ({
      endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
      keys: { p256dh: 'B'.padEnd(87, 'x'), auth: 'a'.padEnd(22, 'y') },
    });
    expect((await http('POST', '/api/panel/push', { cookie: cookieA, cuerpo: sus(1) })).status).toBe(201);
    expect((await http('POST', '/api/panel/push', { cookie: cookieB, cuerpo: sus(2) })).status).toBe(201);
    // El Worker solo le pega a servicios de push conocidos
    const ajeno = { ...sus(3), endpoint: 'https://evil.test/x' };
    expect((await http('POST', '/api/panel/push', { cookie: cookieA, cuerpo: ajeno })).status).toBe(400);

    const enviados: string[] = [];
    const enviar = async (s: { endpoint: string }, aviso: unknown) => {
      enviados.push(`${s.endpoint.slice(-1)}:${(aviso as { cuerpo: string }).cuerpo}`);
      return s.endpoint.endsWith('2') ? ('vencida' as const) : ('enviado' as const);
    };
    const vapid = { publica: 'p', privada: 'q', contacto: URL_PUBLICA };
    const aviso = { titulo: 'Pedido de sello', cuerpo: 'Ana pidió su sello', url: '/admin' };
    expect(await avisarComercio(db, vapid, a.comercioId, aviso, reloj.ahora(), enviar)).toBe(1);
    expect(enviados).toEqual(['1:Ana pidió su sello']); // nada al otro comercio
    // Sin claves VAPID no se manda nada
    expect(await avisarComercio(db, null, a.comercioId, aviso, reloj.ahora(), enviar)).toBe(0);
    // Si el servicio dice que venció, se borra
    expect(await avisarComercio(db, vapid, b.comercioId, aviso, reloj.ahora(), enviar)).toBe(0);
    const quedan = (await db.execute(sql`select endpoint from suscripcion_push`)) as unknown as { rows: { endpoint: string }[] };
    expect(quedan.rows.map((r) => r.endpoint.slice(-1))).toEqual(['1']);
    // Al salir del panel en ese dispositivo deja de recibir
    await http('POST', '/api/panel/salir', { cookie: cookieA });
    enviados.length = 0;
    expect(await avisarComercio(db, vapid, a.comercioId, aviso, reloj.ahora(), enviar)).toBe(0);
    // El pedido de sello del cliente lleva el nombre (y sin claves no rompe el pedido)
    const { token } = (await http('POST', '/api/publico/comercios/pelu/registro', { cuerpo: { nombre: 'Ana', telefono: '3434123456' } })).json;
    expect((await http('POST', '/api/publico/comercios/pelu/sello', { token })).status).toBe(201);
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
    expect(lista.json[0]).toMatchObject({ nombre: 'Ana', dias: 33, mensaje: 'Hola Ana, hace 33 días que no venís a Comercio pelu: te faltan 2 visitas para corte gratis' });
    expect(lista.json[0]).not.toHaveProperty('disponibles');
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

  it('entrar de nuevo desde el mismo navegador reemplaza la sesión: el dispositivo no se duplica', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const otro = await alta(db, reloj, 'otro');
    const primera = await entrar(link);
    const cookieOtro = await entrar(otro.link);
    const { json } = await http('POST', '/api/panel/links', { cookie: primera });

    // El mismo navegador entra con un link nuevo
    const r = await http('POST', '/api/acceso/entrar', { cookie: primera, cuerpo: { token: tokenDe(json.link) } });
    expect(r.status).toBe(200);
    const segunda = cookieDe(r.setCookie);
    const sesiones = (await http('GET', '/api/panel/sesiones', { cookie: segunda })).json;
    expect(sesiones).toHaveLength(1);
    expect((await http('GET', '/api/panel/sesion', { cookie: primera })).status).toBe(401);

    // Una cookie de otro comercio no se toca
    const link2 = (await http('POST', '/api/panel/links', { cookie: segunda })).json.link;
    await http('POST', '/api/acceso/entrar', { cookie: cookieOtro, cuerpo: { token: tokenDe(link2) } });
    expect((await http('GET', '/api/panel/sesion', { cookie: cookieOtro })).status).toBe(200);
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

  it('el logo se sube como imagen PNG, JPG o WebP; nunca SVG ni archivos enormes', async () => {
    const { link } = await alta(db, reloj, 'pelu');
    const cookie = await entrar(link);
    const conf = (await http('GET', '/api/panel/configuracion', { cookie })).json;
    const guardar = (logoUrl: string | null) =>
      http('PUT', '/api/panel/configuracion', { cookie, cuerpo: { ...conf, comercio: { ...conf.comercio, logoUrl } } });

    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    expect((await guardar(png)).status).toBe(200);
    expect((await http('GET', '/api/publico/comercios/pelu')).json.logoUrl).toBe(png);

    expect((await guardar('data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pjwvc2NyaXB0Pjwvc3ZnPg==')).status).toBe(400);
    expect((await guardar(`data:image/png;base64,${'A'.repeat(160_000)}`)).status).toBe(400);
    expect((await guardar(`data:image/png;base64,${'A'.repeat(250_000)}`)).json.mensaje).toMatch(/pesados/);
    expect((await guardar('https://ejemplo.com/logo.png')).status).toBe(200);
    expect((await guardar(null)).status).toBe(200);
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

    // La peluquería trae los cuatro casos: cerca del premio, premio disponible, sello pendiente y sin venir hace tiempo
    const cookie = await entrar(links['peluqueria-demo']!);
    const clientes = (await http('GET', '/api/panel/clientes', { cookie })).json as { sellos: number }[];
    const sellos = clientes.map((c) => c.sellos);
    expect(sellos).toContain(7);
    expect(Math.max(...sellos)).toBeGreaterThanOrEqual(8);
    expect((await http('GET', '/api/panel/pendientes', { cookie })).json.visitas).toHaveLength(1);
    expect((await http('GET', '/api/panel/recordatorios', { cookie })).json.length).toBeGreaterThan(0);

    await expect(sembrar(db, reloj, URL_PUBLICA, 'produccion')).rejects.toThrow(/bloqueado/);
    await db.execute(sql`create table _entorno (nombre text primary key)`);
    await expect(sembrar(db, reloj, URL_PUBLICA, 'desarrollo')).rejects.toThrow(/marcada como producción/);
  });
});
