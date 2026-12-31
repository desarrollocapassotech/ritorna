import { DIAS_PRUEBA, type SesionDispositivo } from '@ritorna/shared';
import * as accesos from '../datos/accesos.ts';
import type { Db } from '../datos/db.ts';
import { generarToken, hashToken, pareceToken } from '../seguridad/tokens.ts';
import { hashContrasena, verificarContrasena } from '../seguridad/contrasena.ts';
import { codigoPg, UNICO_REPETIDO } from '../datos/db.ts';
import { ErrorDominio } from './errores.ts';
import { momento, sumarDias, sumarHoras, type Reloj } from './reloj.ts';

export const DIAS_SESION = 90;
export const HORAS_LINK = 24;
/** Tras 5 contraseñas mal seguidas, el WhatsApp queda bloqueado 15 minutos. */
export const TOPE_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

/** Genera un link de acceso de un solo uso que vence en 24 horas. */
export async function generarLinkAcceso(db: Db, reloj: Reloj, comercioId: string, urlPublica: string): Promise<string> {
  const token = generarToken();
  const { fecha } = momento(reloj);
  await accesos.crearLink(db, comercioId, await hashToken(token), sumarHoras(fecha, HORAS_LINK));
  return `${urlPublica.replace(/\/$/, '')}/entrar#${token}`;
}

/**
 * Consume el link (atómico) y crea la sesión. Devuelve el token de sesión para la cookie.
 * Si el navegador ya tenía una sesión del mismo comercio, la cierra: así el mismo dispositivo
 * no aparece dos veces en Ajustes.
 */
export async function entrarConLink(db: Db, reloj: Reloj, token: string, nombreDispositivo: string, sesionAnterior?: string) {
  if (!pareceToken(token)) throw new ErrorDominio('no_autorizado', 'El link no es válido o ya se usó');
  const { ahora, fecha } = momento(reloj);
  const sesionToken = generarToken();
  const r = await accesos.consumirLinkYCrearSesion(db, {
    linkHash: await hashToken(token),
    sesionHash: await hashToken(sesionToken),
    nombreDispositivo: nombreDispositivo.slice(0, 80),
    ahora,
    venceSesion: sumarDias(fecha, DIAS_SESION),
  });
  if (!r) throw new ErrorDominio('no_autorizado', 'El link no es válido, venció o ya se usó');
  if (pareceToken(sesionAnterior)) await accesos.revocarPorToken(db, r.comercioId, await hashToken(sesionAnterior), ahora);
  return { sesionToken, comercioId: r.comercioId };
}

/** Entrar con WhatsApp + contraseña. Igual que con el link, cierra la sesión anterior de este navegador. */
export async function entrarConContrasena(
  db: Db,
  reloj: Reloj,
  telefono: string,
  contrasena: string,
  nombreDispositivo: string,
  sesionAnterior?: string,
) {
  const { ahora, fecha } = momento(reloj);
  const c = await accesos.buscarPorTelefono(db, telefono, ahora);
  if (c?.bloqueado) throw new ErrorDominio('limite', `Demasiados intentos. Esperá ${MINUTOS_BLOQUEO} minutos y probá de nuevo.`);
  // Siempre se calcula el hash, exista o no el WhatsApp: así la demora no delata qué números están registrados.
  const ok = await verificarContrasena(contrasena, c?.claveHash ?? null);
  if (!c || !ok) {
    if (c) await accesos.registrarFallo(db, c.id, TOPE_INTENTOS, new Date(fecha.getTime() + MINUTOS_BLOQUEO * 60_000).toISOString());
    throw new ErrorDominio('no_autorizado', 'El WhatsApp o la contraseña no coinciden');
  }
  await accesos.registrarExito(db, c.id);
  // Solo con la contraseña correcta se cuenta que la cuenta espera la suscripción.
  if (c.pendiente) throw new ErrorDominio('pendiente', 'Tu cuenta se activa cuando confirmemos tu suscripción a Mercado Pago.');
  const sesionToken = generarToken();
  await accesos.crearSesion(db, {
    comercioId: c.id,
    sesionHash: await hashToken(sesionToken),
    nombreDispositivo: nombreDispositivo.slice(0, 80),
    ahora,
    venceSesion: sumarDias(fecha, DIAS_SESION),
  });
  if (pareceToken(sesionAnterior)) await accesos.revocarPorToken(db, c.id, await hashToken(sesionAnterior), ahora);
  return { sesionToken, comercioId: c.id };
}

/** Abre una sesión nueva para el comercio en este navegador (lo usa el alta, que entra directo al panel). */
export async function abrirSesion(db: Db, reloj: Reloj, comercioId: string, nombreDispositivo: string) {
  const { ahora, fecha } = momento(reloj);
  const sesionToken = generarToken();
  await accesos.crearSesion(db, {
    comercioId,
    sesionHash: await hashToken(sesionToken),
    nombreDispositivo: nombreDispositivo.slice(0, 80),
    ahora,
    venceSesion: sumarDias(fecha, DIAS_SESION),
  });
  return { sesionToken };
}

/** Hasta cuándo dura la prueba gratis y si ya está suscripto. */
export async function leerSuscripcion(db: Db, comercioId: string): Promise<{ pruebaHasta: string; suscripto: boolean }> {
  const a = await accesos.datosAcceso(db, comercioId);
  if (!a) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  return { pruebaHasta: sumarDias(new Date(a.creadoEn), DIAS_PRUEBA), suscripto: a.suscripto };
}

/** WhatsApp con el que entra el comercio, o null si todavía no cargó acceso. */
export async function leerAcceso(db: Db, comercioId: string): Promise<{ telefono: string } | null> {
  const a = await accesos.datosAcceso(db, comercioId);
  return a?.telefono && a.claveHash ? { telefono: a.telefono } : null;
}

/** Carga o cambia WhatsApp y contraseña. Si ya tenía contraseña, pide la actual. */
export async function cambiarAcceso(db: Db, comercioId: string, datos: { telefono: string; contrasena: string; actual?: string | undefined }) {
  const a = await accesos.datosAcceso(db, comercioId);
  if (!a) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  if (a.claveHash && !(await verificarContrasena(datos.actual ?? '', a.claveHash)))
    throw new ErrorDominio('no_autorizado', 'La contraseña actual no coincide');
  try {
    await accesos.guardarAcceso(db, comercioId, datos.telefono, await hashContrasena(datos.contrasena));
  } catch (e) {
    if (codigoPg(e) === UNICO_REPETIDO) throw new ErrorDominio('conflicto', 'Ese WhatsApp ya está en uso en otro comercio');
    throw e;
  }
}

export interface SesionActiva {
  sesionId: string;
  comercioId: string;
  /** true si se renovó y hay que reenviar la cookie con el nuevo vencimiento. */
  renovar: boolean;
  /** Comercio suspendido: solo puede ver el aviso para actualizar la suscripción. */
  suspendido: boolean;
}

export async function validarSesion(db: Db, reloj: Reloj, token: string | undefined): Promise<SesionActiva> {
  if (!pareceToken(token)) throw new ErrorDominio('no_autorizado', 'Pedí un nuevo link de acceso');
  const { ahora, fecha } = momento(reloj);
  const s = await accesos.buscarSesion(db, await hashToken(token), ahora);
  if (!s) throw new ErrorDominio('no_autorizado', 'Pedí un nuevo link de acceso');
  const renovar = fecha.getTime() - Date.parse(s.ultimoUsoEn) > 86_400_000;
  return { sesionId: s.sesionId, comercioId: s.comercioId, renovar, suspendido: !s.activo };
}

export async function renovarSesion(db: Db, reloj: Reloj, sesionId: string): Promise<boolean> {
  const { ahora, fecha } = momento(reloj);
  return accesos.renovarSesion(db, sesionId, ahora, sumarDias(fecha, DIAS_SESION));
}

export async function listarSesiones(db: Db, reloj: Reloj, comercioId: string, sesionActual: string): Promise<SesionDispositivo[]> {
  return accesos.listarSesiones(db, comercioId, momento(reloj).ahora, sesionActual);
}

export async function cerrarSesion(db: Db, reloj: Reloj, comercioId: string, sesionId: string): Promise<void> {
  const ok = await accesos.revocarSesion(db, comercioId, sesionId, momento(reloj).ahora);
  if (!ok) throw new ErrorDominio('no_encontrado', 'Esa sesión ya no está abierta');
}

export async function cerrarTodas(db: Db, reloj: Reloj, comercioId: string): Promise<number> {
  return accesos.revocarTodas(db, comercioId, momento(reloj).ahora);
}

/** Nombre legible del dispositivo a partir del User-Agent, sin guardarlo entero. */
export function nombreDeDispositivo(userAgent: string | undefined): string {
  const ua = userAgent ?? '';
  const so = /iPhone|iPad/.test(ua)
    ? 'iPhone o iPad'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'Mac'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Dispositivo';
  const nav = /Edg\//.test(ua)
    ? 'Edge'
    : /SamsungBrowser/.test(ua)
      ? 'Samsung Internet'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : '';
  return nav ? `${so} · ${nav}` : so;
}
