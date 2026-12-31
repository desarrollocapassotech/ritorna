import { conRango } from './rangos.ts';
import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import {
  canjeLinkSchema,
  canjeSchema,
  altaPublicaSchema,
  entrarSchema,
  accesoSchema,
  entrarGestionSchema,
  estadoComercioSchema,
  suscripcionPushSchema,
  bajaPushSchema,
  configuracionSchema,
  mensajesSchema,
  recuperacionSchema,
  registroSchema,
  uuidSchema,
  validar,
  SLUG_REGEX,
  CAMINOS_SITIO,
  type SesionPanel,
} from '@ritorna/shared';
import { crearDb, type Db } from '../datos/db.ts';
import * as acceso from '../dominio/acceso.ts';
import { verificarTurnstile } from '../seguridad/turnstile.ts';
import { endpointValido } from '../seguridad/webpush.ts';
import { avisarComercio, type Aviso } from '../dominio/avisos.ts';
import * as push from '../datos/push.ts';
import * as clientes from '../dominio/clientes.ts';
import * as comercios from '../dominio/comercios.ts';
import * as gestion from '../dominio/gestion.ts';
import { ErrorDominio, type CodigoError } from '../dominio/errores.ts';
import { relojSistema, type Reloj } from '../dominio/reloj.ts';
import type { Bindings, Entorno, Limitador } from './entorno.ts';
import { leerNovedad, marcarNovedad } from './novedades.ts';
import { firmarTicket, verificarTicket } from '../seguridad/ticket.ts';

/** Caminos de la presentación (prearmados al compilar) y archivos que también se sirven en el dominio del sitio. */
const CAMINOS = new Set<string>(CAMINOS_SITIO);
const ARCHIVOS_SITIO = new Set(['/robots.txt', '/sitemap.xml', '/ritorna-reel.mp4']);
/** HTML de la app (web/dist/app.html; los assets lo sirven sin la extensión). */
const SHELL_APP = '/app';

export const COOKIE_SESION = '__Host-ritorna_sesion';
export const COOKIE_GESTION = '__Host-ritorna_gestion';
const SEGUNDOS_SESION = acceso.DIAS_SESION * 86_400;
/** El ticket de novedades dura 12 horas: la base solo despierta cuando hay un pedido de verdad. */
const MS_TICKET = 12 * 3_600_000;

const ESTADO_HTTP: Record<CodigoError, 400 | 401 | 403 | 404 | 409 | 429> = {
  datos_invalidos: 400,
  no_autorizado: 401,
  no_encontrado: 404,
  conflicto: 409,
  insuficiente: 409,
  limite: 429,
  pendiente: 403,
  suspendido: 403,
};

export interface Dependencias {
  crearDb?: (env: Bindings) => Db;
  reloj?: Reloj;
}

export function crearApp(dep: Dependencias = {}) {
  const fabricaDb = dep.crearDb ?? ((env: Bindings) => crearDb(env.DATABASE_URL));
  const app = new Hono<Entorno>();

  app.onError((e, c) => {
    if (e instanceof ErrorDominio) return c.json({ error: e.codigo, mensaje: e.message }, ESTADO_HTTP[e.codigo]);
    // Nunca se registran teléfonos ni tokens: solo el tipo de error y la ruta.
    console.error('error', c.req.method, c.req.path.replace(/[0-9a-f-]{36}/g, ':id'), e instanceof Error ? e.name : typeof e); // log-seguro: método, ruta sin ids y tipo de error
    return c.json({ error: 'interno', mensaje: 'Algo salió mal. Probá de nuevo en un rato.' }, 500);
  });

  // ---------- Dominios: la presentación en URL_SITIO, todo lo demás en URL_PUBLICA ----------
  app.use('*', async (c, next) => {
    const url = new URL(c.req.url);
    const deApp = new URL(c.env.URL_PUBLICA);
    const sitio = c.env.URL_SITIO ? new URL(c.env.URL_SITIO) : null;
    const admin = c.env.URL_ADMIN ? new URL(c.env.URL_ADMIN) : null;
    // El admin de comercios vive solo en su host (en desarrollo, en /gestion del mismo).
    if (admin && admin.host !== deApp.host) {
      const esGestion = /^\/(gestion(\/|$)|api\/gestion(\/|$))/.test(url.pathname);
      if (url.host === admin.host) {
        if (url.pathname === '/') return c.redirect('/gestion', 302);
        // Además del admin, solo archivos (assets, íconos, robots.txt).
        if (esGestion || /\.[a-z0-9]+$/i.test(url.pathname)) return next();
        return c.json({ error: 'no_encontrado', mensaje: 'No encontrado' }, 404);
      }
      if (esGestion) return c.json({ error: 'no_encontrado', mensaje: 'No encontrado' }, 404);
    }
    if (sitio && url.host === sitio.host && url.host !== deApp.host) {
      // En el sitio solo vive la home (y sus archivos); el resto se va a la app con el mismo camino.
      if (CAMINOS.has(url.pathname) || ARCHIVOS_SITIO.has(url.pathname)) return next();
      if (c.req.method === 'GET' || c.req.method === 'HEAD') return c.redirect(`${deApp.origin}${url.pathname}${url.search}`, 301);
      return c.json({ error: 'no_encontrado', mensaje: 'No encontrado' }, 404);
    }
    // La raíz de la app es el panel; la presentación queda en el sitio.
    if (sitio && url.host === deApp.host && url.pathname === '/') return c.redirect('/admin', 302);
    return next();
  });

  // ---------- Páginas que no se indexan ----------
  const sinIndexar = async (c: Context<Entorno>) => {
    const assets = c.env.ASSETS;
    if (!assets) return c.notFound();
    // La app es una sola página: siempre el mismo HTML (sin la presentación prearmada ni su vista previa).
    const res = await assets.fetch(new Request(new URL(SHELL_APP, c.req.url), c.req.raw));
    const r = new Response(res.body, res);
    r.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return r;
  };
  app.get('/admin', sinIndexar);
  app.get('/admin/*', sinIndexar);
  app.get('/entrar', sinIndexar);
  app.get('/alta', sinIndexar);
  app.get('/gestion', sinIndexar);
  app.get('/gestion/*', sinIndexar);
  app.get('/c/*', sinIndexar);

  // ---------- API ----------
  const api = new Hono<Entorno>();

  api.use('*', async (c, next) => {
    c.set('db', fabricaDb(c.env));
    c.set('reloj', dep.reloj ?? relojSistema);
    await next();
    c.header('Cache-Control', 'no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Robots-Tag', 'noindex');
  });

  // Toda operación que modifica datos tiene que venir de la propia URL pública.
  api.use('*', async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      // El admin de comercios llama a la API desde su propio dominio.
      const deGestion = c.req.path.startsWith('/api/gestion/') && c.env.URL_ADMIN;
      const esperado = new URL(deGestion ? c.env.URL_ADMIN! : c.env.URL_PUBLICA).origin;
      if (c.req.header('Origin') !== esperado) {
        return c.json({ error: 'origen_invalido', mensaje: 'Origen no permitido' }, 403);
      }
    }
    return next();
  });

  // Para monitores: responde sin tocar la base. Nunca apuntar un monitor a un endpoint que la consulte.
  api.get('/salud', (c) => c.json({ ok: true }));

  const limitar = async (c: Context<Entorno>, limitador: Limitador | undefined, clave: string) => {
    if (!limitador) return;
    const ip = c.req.header('CF-Connecting-IP') ?? 'local';
    const { success } = await limitador.limit({ key: `${clave}:${ip}` });
    if (!success) throw new ErrorDominio('limite', 'Demasiados pedidos. Esperá un minuto y probá de nuevo.');
  };

  // Tope para cualquier cuerpo JSON (el más grande es la configuración con el logo, ~150 KB).
  const MAX_CUERPO = 200_000;
  const leer = async <T>(c: Context<Entorno>, schema: Parameters<typeof validar<T>>[0]): Promise<T> => {
    let cuerpo: unknown;
    try {
      const texto = await c.req.text();
      if (texto.length > MAX_CUERPO) throw new ErrorDominio('datos_invalidos', 'Los datos son muy pesados');
      cuerpo = JSON.parse(texto);
    } catch (e) {
      if (e instanceof ErrorDominio) throw e;
      throw new ErrorDominio('datos_invalidos', 'Datos inválidos');
    }
    const r = validar(schema, cuerpo);
    if (!r.ok) throw new ErrorDominio('datos_invalidos', r.mensaje);
    return r.datos;
  };

  const slugValido = (c: Context<Entorno>) => {
    const slug = c.req.param('slug') ?? '';
    if (!SLUG_REGEX.test(slug)) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
    return slug;
  };

  const tokenCliente = (c: Context<Entorno>) => c.req.header('Authorization')?.replace(/^Bearer\s+/i, '');

  // ----- Públicos: cliente final -----
  api.get('/publico/comercios/:slug', async (c) => {
    await limitar(c, c.env.LIMITE_LECTURA, 'comercio');
    const { id: _id, ...publico } = await clientes.comercioPublico(c.var.db, slugValido(c));
    return c.json(publico);
  });

  api.post('/publico/comercios/:slug/registro', async (c) => {
    await limitar(c, c.env.LIMITE_ESCRITURA, 'registro');
    const datos = await leer(c, registroSchema);
    const r = await clientes.registrar(c.var.db, c.var.reloj, slugValido(c), datos);
    if (r.respuesta.estado === 'pendiente') await enSegundoPlano(c, novedad(c, r.comercioId, AVISO_RECUPERACION));
    return c.json(r.respuesta, 201);
  });

  api.post('/publico/comercios/:slug/recuperacion', async (c) => {
    await limitar(c, c.env.LIMITE_ESCRITURA, 'recuperacion');
    const { telefono } = await leer(c, recuperacionSchema);
    const r = await clientes.pedirRecuperacion(c.var.db, c.var.reloj, slugValido(c), telefono);
    await enSegundoPlano(c, novedad(c, r.comercioId, AVISO_RECUPERACION));
    return c.json(r.respuesta, 201);
  });

  api.get('/publico/comercios/:slug/tarjeta', async (c) => {
    await limitar(c, c.env.LIMITE_LECTURA, 'tarjeta');
    return c.json(await clientes.verTarjeta(c.var.db, c.var.reloj, slugValido(c), tokenCliente(c)));
  });

  api.post('/publico/comercios/:slug/sello', async (c) => {
    await limitar(c, c.env.LIMITE_ESCRITURA, 'sello');
    const r = await clientes.pedirSello(c.var.db, c.var.reloj, slugValido(c), tokenCliente(c));
    if (!r.automatico)
      await enSegundoPlano(c, novedad(c, r.comercioId, { titulo: 'Pedido de sello', cuerpo: `${r.nombre} pidió su sello`, url: '/admin' }));
    return c.json({ ok: true }, 201);
  });

  api.put('/publico/comercios/:slug/mensajes', async (c) => {
    await limitar(c, c.env.LIMITE_ESCRITURA, 'mensajes');
    const { acepta } = await leer(c, mensajesSchema);
    await clientes.cambiarMensajes(c.var.db, c.var.reloj, slugValido(c), tokenCliente(c), acepta);
    return c.json({ ok: true });
  });

  // ----- Público: canje del link de acceso del comercio -----
  api.post('/acceso/entrar', async (c) => {
    await limitar(c, c.env.LIMITE_ACCESO, 'acceso');
    const { token } = await leer(c, canjeLinkSchema);
    const r = await acceso.entrarConLink(
      c.var.db,
      c.var.reloj,
      token,
      acceso.nombreDeDispositivo(c.req.header('User-Agent')),
      getCookie(c, COOKIE_SESION),
    );
    ponerCookie(c, r.sesionToken);
    return c.json({ ok: true });
  });

  // ----- Público: el comercio se da de alta solo -----
  api.post('/acceso/alta', async (c) => {
    await limitar(c, c.env.LIMITE_ACCESO, 'alta');
    const datos = await leer(c, altaPublicaSchema);
    const secreto = c.env.TURNSTILE_SECRETO;
    if (secreto) {
      if (!(await verificarTurnstile(secreto, datos.turnstile, c.req.header('CF-Connecting-IP'))))
        throw new ErrorDominio('no_autorizado', 'No pudimos verificar que no seas un robot. Probá de nuevo.');
    } else if (c.env.ENTORNO === 'produccion') {
      throw new ErrorDominio('conflicto', 'El alta no está disponible por ahora');
    }
    // Queda activa y entra al panel en el momento: la suscripción se pide antes de que termine la prueba.
    const { comercioId } = await comercios.altaPublica(c.var.db, datos);
    const { sesionToken } = await acceso.abrirSesion(c.var.db, c.var.reloj, comercioId, acceso.nombreDeDispositivo(c.req.header('User-Agent')));
    ponerCookie(c, sesionToken);
    return c.json({ ok: true }, 201);
  });

  // ----- Público: entrar con WhatsApp + contraseña -----
  api.post('/acceso/contrasena', async (c) => {
    await limitar(c, c.env.LIMITE_ACCESO, 'acceso');
    const { telefono, contrasena } = await leer(c, entrarSchema);
    const r = await acceso.entrarConContrasena(
      c.var.db,
      c.var.reloj,
      telefono,
      contrasena,
      acceso.nombreDeDispositivo(c.req.header('User-Agent')),
      getCookie(c, COOKIE_SESION),
    );
    ponerCookie(c, r.sesionToken);
    return c.json({ ok: true });
  });

  // ----- Novedades del panel: sin sesión ni base, con ticket firmado -----
  api.get('/novedades', async (c) => {
    await limitar(c, c.env.LIMITE_LECTURA, 'novedades');
    const secreto = c.env.SECRETO_PANEL;
    const t = secreto ? await verificarTicket(secreto, c.req.header('X-Ticket'), c.var.reloj.ahora().getTime()) : null;
    if (!t) return c.json({ error: 'ticket_vencido', mensaje: 'Actualizá el panel' }, 401);
    return c.json({ ultima: await leerNovedad(c.env, c.var.db, t.comercioId) });
  });

  // ----- Panel del comercio -----
  const panel = new Hono<Entorno>();

  panel.use('*', async (c, next) => {
    let s;
    try {
      s = await acceso.validarSesion(c.var.db, c.var.reloj, getCookie(c, COOKIE_SESION));
    } catch (e) {
      deleteCookie(c, COOKIE_SESION, { path: '/', secure: true });
      throw e;
    }
    c.set('sesion', s);
    // Suspendido: entra, pero solo ve su sesión (con el aviso) y puede salir. Todo lo demás, bloqueado.
    const ruta = c.req.path.replace(/^\/api\/panel/, '');
    if (s.suspendido && ruta !== '/sesion' && ruta !== '/salir')
      throw new ErrorDominio('suspendido', 'Tu cuenta está suspendida. Actualizá tu suscripción para seguir usando Ritorna.');
    if (s.renovar) {
      // Renueva uso y vencimiento como máximo una vez por día.
      await acceso.renovarSesion(c.var.db, c.var.reloj, s.sesionId);
      const token = getCookie(c, COOKIE_SESION);
      if (token) ponerCookie(c, token);
    }
    await next();
  });

  const comercioId = (c: Context<Entorno>) => c.var.sesion.comercioId;
  const idParam = (c: Context<Entorno>, nombre: string) => {
    const r = validar(uuidSchema, c.req.param(nombre));
    if (!r.ok) throw new ErrorDominio('no_encontrado', 'No encontrado');
    return r.datos;
  };

  panel.get('/sesion', async (c) => {
    const [conf, datosAcceso, suscripcion] = await Promise.all([
      comercios.configuracion(c.var.db, comercioId(c)),
      acceso.leerAcceso(c.var.db, comercioId(c)),
      acceso.leerSuscripcion(c.var.db, comercioId(c)),
    ]);
    const r: SesionPanel = {
      comercio: {
        slug: conf.comercio.slug,
        nombre: conf.comercio.nombre,
        colorPrimario: conf.comercio.colorPrimario,
        colorSecundario: conf.comercio.colorSecundario,
        logoUrl: conf.comercio.logoUrl,
      },
      programa: { metaSellos: conf.programa.metaSellos, premio: conf.programa.premio, premiosParciales: conf.programa.premiosParciales },
      urlPublica: c.env.URL_PUBLICA,
      acceso: datosAcceso,
      suscripcion,
      suspendido: c.var.sesion.suspendido,
    };
    return c.json(r);
  });

  panel.post('/salir', async (c) => {
    await acceso.cerrarSesion(c.var.db, c.var.reloj, comercioId(c), c.var.sesion.sesionId);
    deleteCookie(c, COOKIE_SESION, { path: '/', secure: true });
    return c.json({ ok: true });
  });

  panel.get('/pendientes', async (c) => {
    const id = comercioId(c);
    // Primero la marca de novedades y después la lista: si entra un pedido en el medio,
    // la marca queda más nueva y el próximo sondeo vuelve a pedir la lista.
    const ultima = await leerNovedad(c.env, c.var.db, id);
    const p = await clientes.pendientes(c.var.db, id);
    const secreto = c.env.SECRETO_PANEL;
    const ticket = secreto ? await firmarTicket(secreto, { comercioId: id, vence: c.var.reloj.ahora().getTime() + MS_TICKET }) : '';
    return c.json({ ...p, ultima, ticket });
  });
  panel.get('/resumen', async (c) => c.json(await clientes.resumen(c.var.db, c.var.reloj, comercioId(c))));

  panel.post('/visitas/:id/:accion{aprobar|rechazar}', async (c) => {
    await clientes.resolverVisita(c.var.db, c.var.reloj, comercioId(c), idParam(c, 'id'), c.req.param('accion') === 'aprobar');
    return c.json({ ok: true });
  });

  panel.post('/dispositivos/:id/:accion{aprobar|rechazar}', async (c) => {
    await clientes.resolverDispositivo(c.var.db, comercioId(c), idParam(c, 'id'), c.req.param('accion') === 'aprobar');
    return c.json({ ok: true });
  });

  panel.get('/clientes', async (c) => {
    const q = c.req.query('q')?.slice(0, 80);
    return c.json(await clientes.clientes(c.var.db, c.var.reloj, comercioId(c), q));
  });

  panel.post('/clientes/:id/visitas', async (c) => {
    await clientes.visitaManual(c.var.db, c.var.reloj, comercioId(c), idParam(c, 'id'));
    return c.json({ ok: true }, 201);
  });

  // Sin cuerpo: premio final. Con { hito }: el premio parcial de esa cantidad de sellos.
  panel.post('/clientes/:id/canjes', async (c) => {
    const { hito } = (await c.req.text()).trim() === '' ? { hito: undefined } : await leer(c, canjeSchema);
    return c.json(await clientes.canjear(c.var.db, c.var.reloj, comercioId(c), idParam(c, 'id'), hito ?? null), 201);
  });

  panel.delete('/clientes/:id', async (c) => {
    await clientes.eliminarCliente(c.var.db, comercioId(c), idParam(c, 'id'));
    return c.json({ ok: true });
  });

  panel.get('/recordatorios', async (c) => c.json(await clientes.aQuienEscribir(c.var.db, c.var.reloj, comercioId(c))));

  panel.post('/clientes/:id/recordatorios', async (c) =>
    c.json(await clientes.registrarRecordatorio(c.var.db, c.var.reloj, comercioId(c), idParam(c, 'id')), 201),
  );

  panel.get('/configuracion', async (c) => c.json(await comercios.configuracion(c.var.db, comercioId(c))));

  panel.put('/configuracion', async (c) => {
    const datos = await leer(c, configuracionSchema);
    return c.json(await comercios.guardarConfiguracion(c.var.db, comercioId(c), datos));
  });

  panel.get('/sesiones', async (c) =>
    c.json(await acceso.listarSesiones(c.var.db, c.var.reloj, comercioId(c), c.var.sesion.sesionId)),
  );

  panel.delete('/sesiones/:id', async (c) => {
    await acceso.cerrarSesion(c.var.db, c.var.reloj, comercioId(c), idParam(c, 'id'));
    return c.json({ ok: true });
  });

  panel.post('/links', async (c) =>
    c.json({ link: await acceso.generarLinkAcceso(c.var.db, c.var.reloj, comercioId(c), c.env.URL_PUBLICA) }, 201),
  );

  // ----- Notificaciones push de este dispositivo -----
  panel.get('/push', (c) => c.json({ clave: c.env.VAPID_PUBLICA ?? null }));

  panel.post('/push', async (c) => {
    const { endpoint, keys } = await leer(c, suscripcionPushSchema);
    if (!endpointValido(endpoint)) throw new ErrorDominio('datos_invalidos', 'Este navegador no es compatible con los avisos');
    await push.guardar(c.var.db, comercioId(c), c.var.sesion.sesionId, { endpoint, ...keys }, c.var.reloj.ahora().toISOString());
    return c.json({ ok: true }, 201);
  });

  panel.post('/push/baja', async (c) => {
    const { endpoint } = await leer(c, bajaPushSchema);
    await push.borrar(c.var.db, comercioId(c), endpoint);
    return c.json({ ok: true });
  });

  panel.post('/push/prueba', async (c) => {
    const enviados = await avisarComercio(
      c.var.db,
      vapid(c.env),
      comercioId(c),
      { titulo: 'Avisos activados', cuerpo: 'Así te vamos a avisar de cada pedido nuevo', url: '/admin' },
      c.var.reloj.ahora(),
      undefined,
      c.var.sesion.sesionId,
    );
    return c.json({ enviados });
  });

  panel.put('/acceso', async (c) => {
    await limitar(c, c.env.LIMITE_ACCESO, 'cambio-acceso');
    await acceso.cambiarAcceso(c.var.db, comercioId(c), await leer(c, accesoSchema));
    return c.json({ acceso: await acceso.leerAcceso(c.var.db, comercioId(c)) });
  });

  api.route('/panel', panel);

  // ----- Admin de comercios (dueño de Ritorna) -----
  const gestionApi = new Hono<Entorno>();
  const configGestion = (c: Context<Entorno>): gestion.ConfigGestion => ({ claveHash: c.env.ADMIN_CLAVE_HASH, secreto: c.env.SECRETO_PANEL });
  const CLAVE_FALLOS = 'gestion:fallos';

  gestionApi.post('/entrar', async (c) => {
    await limitar(c, c.env.LIMITE_ACCESO, 'gestion');
    const { contrasena } = await leer(c, entrarGestionSchema);
    const kv = c.env.NOVEDADES;
    const fallos = Number((kv && (await kv.get(CLAVE_FALLOS))) ?? 0);
    if (fallos >= gestion.TOPE_FALLOS_GESTION) throw new ErrorDominio('limite', 'Demasiados intentos. Esperá 15 minutos.');
    let token: string;
    try {
      token = await gestion.entrar(configGestion(c), c.var.reloj, contrasena);
    } catch (e) {
      if (kv && e instanceof ErrorDominio && e.codigo === 'no_autorizado') await kv.put(CLAVE_FALLOS, String(fallos + 1), { expirationTtl: 900 });
      throw e;
    }
    setCookie(c, COOKIE_GESTION, token, {
      path: '/',
      secure: true,
      httpOnly: true,
      sameSite: 'Strict',
      maxAge: gestion.HORAS_SESION_GESTION * 3600,
    });
    return c.json({ ok: true });
  });

  gestionApi.use('*', async (c, next) => {
    if (c.req.path.endsWith('/gestion/entrar')) return next();
    if (!(await gestion.sesionValida(configGestion(c), c.var.reloj, getCookie(c, COOKIE_GESTION))))
      throw new ErrorDominio('no_autorizado', 'Entrá con la contraseña del admin');
    return next();
  });

  gestionApi.get('/sesion', (c) => c.json({ ok: true }));
  gestionApi.post('/salir', (c) => {
    deleteCookie(c, COOKIE_GESTION, { path: '/', secure: true });
    return c.json({ ok: true });
  });
  gestionApi.get('/comercios', async (c) => c.json(await gestion.listar(c.var.db, c.var.reloj)));
  gestionApi.get('/comercios/:id', async (c) =>
    c.json(await gestion.detalle(c.var.db, c.var.reloj, idParam(c, 'id'), c.env.URL_PUBLICA)),
  );
  gestionApi.post('/comercios/:id/link', async (c) =>
    c.json({ link: await gestion.linkDeEntrada(c.var.db, c.var.reloj, idParam(c, 'id'), c.env.URL_PUBLICA) }, 201),
  );
  gestionApi.post('/comercios/:id/estado', async (c) => {
    await gestion.cambiarEstado(c.var.db, idParam(c, 'id'), await leer(c, estadoComercioSchema));
    return c.json({ ok: true });
  });

  api.route('/gestion', gestionApi);
  api.all('*', (c) => c.json({ error: 'no_encontrado', mensaje: 'No encontrado' }, 404));
  app.route('/api', api);

  // Lo que no es de la API ni de las páginas de arriba (la home, robots.txt): archivos estáticos.
  // Las páginas de la presentación vienen prearmadas (index.html, barberias.html, …); cualquier otro camino
  // sin extensión es una pantalla de la app y recibe el HTML de la app.
  app.get('*', async (c) => {
    if (!c.env.ASSETS) return c.notFound();
    const camino = new URL(c.req.url).pathname;
    const esPantallaApp = !CAMINOS.has(camino) && !/\.[a-z0-9]+$/i.test(camino);
    const pedido = esPantallaApp ? new Request(new URL(SHELL_APP, c.req.url), c.req.raw) : c.req.raw;
    return conRango(c.req.raw, await c.env.ASSETS.fetch(pedido));
  });
  return app;
}

/** Corre la promesa después de responder (waitUntil); en tests, la espera. */
async function enSegundoPlano(c: Context<Entorno>, p: Promise<unknown>) {
  const segura = p.catch((e) => console.error('novedades', e instanceof Error ? e.name : typeof e)); // log-seguro
  try {
    c.executionCtx.waitUntil(segura);
  } catch {
    await segura;
  }
}

const AVISO_RECUPERACION: Aviso = { titulo: 'Recuperar tarjeta', cuerpo: 'Un cliente pide entrar desde otro teléfono', url: '/admin' };

function vapid(env: Bindings) {
  return env.VAPID_PUBLICA && env.VAPID_PRIVADA
    ? { publica: env.VAPID_PUBLICA, privada: env.VAPID_PRIVADA, contacto: env.URL_PUBLICA }
    : null;
}

/** Pedido nuevo: marca la novedad para el panel abierto y manda el push a los dispositivos. */
async function novedad(c: Context<Entorno>, comercioId: string, aviso: Aviso) {
  await Promise.all([
    marcarNovedad(c.env, comercioId, c.var.reloj.ahora().getTime()),
    avisarComercio(c.var.db, vapid(c.env), comercioId, aviso, c.var.reloj.ahora()).catch(
      (e) => console.error('push', e instanceof Error ? e.name : typeof e), // log-seguro
    ),
  ]);
}

function ponerCookie(c: Context<Entorno>, token: string) {
  setCookie(c, COOKIE_SESION, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SEGUNDOS_SESION,
  });
}
