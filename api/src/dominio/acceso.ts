import type { SesionDispositivo } from '@ritorna/shared';
import * as accesos from '../datos/accesos.ts';
import type { Db } from '../datos/db.ts';
import { generarClaveRescate, generarToken, hashToken, normalizarClaveRescate, pareceToken } from '../seguridad/tokens.ts';
import { ErrorDominio } from './errores.ts';
import { momento, sumarDias, sumarHoras, type Reloj } from './reloj.ts';

export const DIAS_SESION = 90;
export const HORAS_LINK = 24;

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

/** Entrar con la clave de rescate. Igual que con el link, cierra la sesión anterior de este navegador. */
export async function entrarConClave(db: Db, reloj: Reloj, clave: string, nombreDispositivo: string, sesionAnterior?: string) {
  const normal = normalizarClaveRescate(clave);
  if (!normal) throw new ErrorDominio('no_autorizado', 'La clave no es válida');
  const { ahora, fecha } = momento(reloj);
  const sesionToken = generarToken();
  const r = await accesos.crearSesionPorRescate(db, {
    rescateHash: await hashToken(normal),
    sesionHash: await hashToken(sesionToken),
    nombreDispositivo: nombreDispositivo.slice(0, 80),
    ahora,
    venceSesion: sumarDias(fecha, DIAS_SESION),
  });
  if (!r) throw new ErrorDominio('no_autorizado', 'La clave no es válida');
  if (pareceToken(sesionAnterior)) await accesos.revocarPorToken(db, r.comercioId, await hashToken(sesionAnterior), ahora);
  return { sesionToken, comercioId: r.comercioId };
}

/** Sesión nueva para un comercio (por ejemplo, recién dado de alta). */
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
  return sesionToken;
}

/** Clave de rescate nueva para el comercio (la anterior deja de servir). Devuelve la clave para mostrarla una vez. */
export async function nuevaClaveRescate(db: Db, comercioId: string): Promise<string> {
  const clave = generarClaveRescate();
  await accesos.guardarRescate(db, comercioId, await hashClave(clave));
  return clave;
}

export const hashClave = (clave: string) => hashToken(normalizarClaveRescate(clave)!);

export interface SesionActiva {
  sesionId: string;
  comercioId: string;
  /** true si se renovó y hay que reenviar la cookie con el nuevo vencimiento. */
  renovar: boolean;
}

export async function validarSesion(db: Db, reloj: Reloj, token: string | undefined): Promise<SesionActiva> {
  if (!pareceToken(token)) throw new ErrorDominio('no_autorizado', 'Pedí un nuevo link de acceso');
  const { ahora, fecha } = momento(reloj);
  const s = await accesos.buscarSesion(db, await hashToken(token), ahora);
  if (!s) throw new ErrorDominio('no_autorizado', 'Pedí un nuevo link de acceso');
  const renovar = fecha.getTime() - Date.parse(s.ultimoUsoEn) > 86_400_000;
  return { sesionId: s.sesionId, comercioId: s.comercioId, renovar };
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
