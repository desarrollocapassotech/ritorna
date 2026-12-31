import {
  armarMensaje,
  SLUG_EJEMPLO,
  diasDesde,
  finalTelefono,
  inicioDeMes,
  linkWhatsApp,
  hitosTarjeta,
  progresoTarjeta,
  type ClienteFila,
  type Configuracion,
  type ComercioPublico,
  type Pendientes,
  type Recordable,
  type RegistroEntrada,
  type RespuestaRegistro,
  type Resumen,
  type Tarjeta,
} from '@ritorna/shared';
import * as comercios from '../datos/comercios.ts';
import type { Db } from '../datos/db.ts';
import * as fid from '../datos/fidelizacion.ts';
import { generarToken, hashToken, pareceToken } from '../seguridad/tokens.ts';
import { ErrorDominio } from './errores.ts';
import { momento, type Reloj } from './reloj.ts';

// ---------- Cliente final (endpoints públicos) ----------

export async function comercioPublico(db: Db, slug: string): Promise<ComercioPublico & { id: string }> {
  const c = await comercios.buscarPublicoPorSlug(db, slug);
  if (!c) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  return c;
}

/**
 * Registro. Si el teléfono ya existe, no se muestra ningún dato: se crea un
 * dispositivo pendiente que el comercio aprueba con la persona presente.
 */
export interface ResultadoRegistro {
  respuesta: RespuestaRegistro;
  comercioId: string;
}

export async function registrar(db: Db, reloj: Reloj, slug: string, datos: RegistroEntrada): Promise<ResultadoRegistro> {
  const c = await comercioPublico(db, slug);
  const { ahora } = momento(reloj);
  const token = generarToken();
  const hash = await hashToken(token);
  const nuevo = await fid.crearClienteConDispositivo(db, c.id, datos, hash, ahora);
  if (nuevo) return { respuesta: { estado: 'activo', token }, comercioId: c.id };
  return { respuesta: await pedirRecuperacionInterna(db, c.id, datos.telefono, token, hash, ahora), comercioId: c.id };
}

export async function pedirRecuperacion(db: Db, reloj: Reloj, slug: string, telefono: string): Promise<ResultadoRegistro> {
  const c = await comercioPublico(db, slug);
  const token = generarToken();
  const respuesta = await pedirRecuperacionInterna(db, c.id, telefono, token, await hashToken(token), momento(reloj).ahora);
  return { respuesta, comercioId: c.id };
}

async function pedirRecuperacionInterna(
  db: Db,
  comercioId: string,
  telefono: string,
  token: string,
  hash: string,
  ahora: string,
): Promise<RespuestaRegistro> {
  const r = await fid.crearDispositivoPendiente(db, comercioId, telefono, hash, ahora);
  if (r === 'no_existe') throw new ErrorDominio('no_encontrado', 'No encontramos ese celular. Registrate para empezar.');
  if (r === 'demasiados')
    throw new ErrorDominio('limite', 'Ya hay pedidos pendientes para este teléfono. Pedile al comercio que los apruebe.');
  return { estado: 'pendiente', token };
}

async function dispositivoActivo(db: Db, comercioId: string, token: string | undefined) {
  if (!pareceToken(token)) throw new ErrorDominio('no_autorizado', 'Tarjeta no encontrada');
  const d = await fid.buscarDispositivo(db, comercioId, await hashToken(token));
  if (!d) throw new ErrorDominio('no_autorizado', 'Tarjeta no encontrada');
  return d;
}

export async function verTarjeta(db: Db, reloj: Reloj, slug: string, token: string | undefined): Promise<Tarjeta> {
  const c = await comercioPublico(db, slug);
  const d = await dispositivoActivo(db, c.id, token);
  if (d.estado !== 'activo') return { estado: d.estado };
  const t = await fid.datosTarjeta(db, c.id, d.clienteId, momento(reloj).hoy);
  if (!t) throw new ErrorDominio('no_autorizado', 'Tarjeta no encontrada');
  const progreso = progresoTarjeta(t.disponibles, c.metaSellos);
  return {
    estado: 'activo',
    nombre: t.nombre,
    aceptaMensajes: t.aceptaMensajes,
    ...progreso,
    metaSellos: c.metaSellos,
    premio: c.premio,
    hitos: hitosTarjeta(t.disponibles, c.metaSellos, c.premio, c.premiosParciales, t.hitosUsados),
    visitaHoy: t.visitaHoy,
  };
}

/**
 * Pedir sello: crea una visita pendiente. Suma recién cuando el comercio la aprueba. Devuelve el comercioId.
 * En la tarjeta de ejemplo (SLUG_EJEMPLO) el sello se suma solo: nadie atiende ese comercio.
 */
export async function pedirSello(
  db: Db,
  reloj: Reloj,
  slug: string,
  token: string | undefined,
): Promise<{ comercioId: string; nombre: string; automatico: boolean }> {
  const c = await comercioPublico(db, slug);
  const d = await dispositivoActivo(db, c.id, token);
  if (d.estado !== 'activo') throw new ErrorDominio('no_autorizado', 'Este teléfono todavía no está aprobado');
  const { ahora, hoy } = momento(reloj);
  if (slug === SLUG_EJEMPLO) {
    const r = await fid.sumarVisitaManual(db, c.id, d.clienteId, hoy, ahora);
    if (r === 'ya_tiene') throw new ErrorDominio('conflicto', 'Ya sumaste tu sello de hoy');
    if (r === 'no_encontrado') throw new ErrorDominio('no_autorizado', 'Este teléfono todavía no está aprobado');
    return { comercioId: c.id, nombre: '', automatico: true };
  }
  const r = await fid.crearVisitaPendiente(db, c.id, d.clienteId, hoy, ahora);
  if (r === 'ya_pedido') throw new ErrorDominio('conflicto', 'Ya pediste tu sello de hoy');
  return { comercioId: c.id, nombre: r.nombre, automatico: false };
}

export async function cambiarMensajes(db: Db, reloj: Reloj, slug: string, token: string | undefined, acepta: boolean): Promise<void> {
  const c = await comercioPublico(db, slug);
  const d = await dispositivoActivo(db, c.id, token);
  if (d.estado !== 'activo') throw new ErrorDominio('no_autorizado', 'Este teléfono todavía no está aprobado');
  await fid.actualizarMensajes(db, c.id, d.clienteId, acepta, momento(reloj).ahora);
}

// ---------- Panel del comercio (comercioId siempre sale de la sesión) ----------

export async function pendientes(db: Db, comercioId: string): Promise<Pendientes> {
  const p = await fid.listarPendientes(db, comercioId);
  return {
    visitas: p.visitas.map(({ telefono, ...v }) => ({ ...v, finalTelefono: finalTelefono(telefono) })),
    dispositivos: p.dispositivos.map(({ telefono, ...d }) => ({ ...d, finalTelefono: finalTelefono(telefono) })),
  };
}

export async function resolverVisita(db: Db, reloj: Reloj, comercioId: string, visitaId: string, aprobar: boolean) {
  const ok = await fid.resolverVisita(db, comercioId, visitaId, aprobar, momento(reloj).ahora);
  if (!ok) throw new ErrorDominio('no_encontrado', 'Ese pedido ya no está pendiente');
}

export async function resolverDispositivo(db: Db, comercioId: string, dispositivoId: string, aprobar: boolean) {
  const ok = await fid.resolverDispositivo(db, comercioId, dispositivoId, aprobar);
  if (!ok) throw new ErrorDominio('no_encontrado', 'Ese pedido ya no está pendiente');
}

export async function resumen(db: Db, reloj: Reloj, comercioId: string): Promise<Resumen> {
  return fid.resumen(db, comercioId, inicioDeMes(momento(reloj).hoy));
}

export async function clientes(db: Db, reloj: Reloj, comercioId: string, q?: string): Promise<ClienteFila[]> {
  const conf = await comercios.obtenerConfiguracion(db, comercioId);
  if (!conf) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  const { metaSellos, premio, premiosParciales } = conf.programa;
  const lista = await fid.listarClientes(db, comercioId, q, momento(reloj).hoy);
  return lista.map(({ hitosUsados, ...f }) => ({ ...f, hitos: hitosTarjeta(f.sellos, metaSellos, premio, premiosParciales, hitosUsados) }));
}

export async function visitaManual(db: Db, reloj: Reloj, comercioId: string, clienteId: string) {
  const { ahora, hoy } = momento(reloj);
  const r = await fid.sumarVisitaManual(db, comercioId, clienteId, hoy, ahora);
  if (r === 'no_encontrado') throw new ErrorDominio('no_encontrado', 'Cliente no encontrado');
  if (r === 'ya_tiene') throw new ErrorDominio('conflicto', 'Ya tiene la visita de hoy');
}

/** Canjea el premio final (hito null) o el parcial de `hito` sellos. */
export async function canjear(db: Db, reloj: Reloj, comercioId: string, clienteId: string, hito: number | null = null) {
  const r = await fid.canjear(db, comercioId, clienteId, momento(reloj).ahora, hito);
  if (r.estado === 'no_encontrado') throw new ErrorDominio('no_encontrado', 'Cliente no encontrado');
  if (r.estado === 'insuficiente') throw new ErrorDominio('insuficiente', 'No le alcanzan los sellos para el premio');
  if (r.estado === 'ya_usado') throw new ErrorDominio('conflicto', 'Ya usó ese premio en esta tarjeta');
  if (r.estado === 'sin_premio') throw new ErrorDominio('no_encontrado', 'Ese premio ya no existe');
  return { numero: r.numero, premio: r.premio };
}

export async function eliminarCliente(db: Db, comercioId: string, clienteId: string) {
  const ok = await fid.eliminarCliente(db, comercioId, clienteId);
  if (!ok) throw new ErrorDominio('no_encontrado', 'Cliente no encontrado');
}

function datosMensaje(conf: Configuracion, nombre: string, dias: number, disponibles: number, hitosUsados: number[]) {
  const { metaSellos, premio, premiosParciales: parciales } = conf.programa;
  return { nombre, comercio: conf.comercio.nombre, dias, disponibles, metaSellos, premio, parciales, hitosUsados };
}

export async function aQuienEscribir(db: Db, reloj: Reloj, comercioId: string): Promise<Recordable[]> {
  const { hoy } = momento(reloj);
  const conf = await comercios.obtenerConfiguracion(db, comercioId);
  if (!conf) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  const filas = await fid.listarParaRecordar(db, comercioId, hoy);
  return filas.map(({ disponibles, hitosUsados, ...f }) => {
    const dias = diasDesde(f.ultimaVisita, hoy);
    const mensaje = armarMensaje(conf.programa.mensajeRecordatorio, datosMensaje(conf, f.nombre, dias, disponibles, hitosUsados));
    return { ...f, dias, mensaje, link: linkWhatsApp(f.telefono, mensaje) };
  });
}

/** Registra el recordatorio y devuelve el link de wa.me con el mensaje precargado. */
export async function registrarRecordatorio(db: Db, reloj: Reloj, comercioId: string, clienteId: string): Promise<{ link: string }> {
  const { ahora, hoy } = momento(reloj);
  const conf = await comercios.obtenerConfiguracion(db, comercioId);
  if (!conf) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  const c = await fid.registrarRecordatorio(db, comercioId, clienteId, ahora);
  if (!c) throw new ErrorDominio('no_encontrado', 'Cliente no encontrado o no acepta mensajes');
  const dias = c.ultimaVisita ? diasDesde(c.ultimaVisita, hoy) : 0;
  const mensaje = armarMensaje(conf.programa.mensajeRecordatorio, datosMensaje(conf, c.nombre, dias, c.disponibles, c.hitosUsados));
  return { link: linkWhatsApp(c.telefono, mensaje) };
}
