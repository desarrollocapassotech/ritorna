import type { ComercioGestion, DetalleGestion } from '@ritorna/shared';
import * as gestion from '../datos/gestion.ts';
import * as accesos from '../datos/accesos.ts';
import * as comercios from '../datos/comercios.ts';
import type { Db } from '../datos/db.ts';
import { verificarContrasena } from '../seguridad/contrasena.ts';
import { firmarTicket, verificarTicket } from '../seguridad/ticket.ts';
import { generarLinkAcceso } from './acceso.ts';
import { ErrorDominio } from './errores.ts';
import { momento, sumarDias, type Reloj } from './reloj.ts';

// Admin de comercios: una sola persona (el dueño de Ritorna), con contraseña propia.
// La sesión es una cookie firmada sin estado: no hay tabla de sesiones de gestión.

export const HORAS_SESION_GESTION = 12;
const SUJETO = 'gestion';
/** Tope de contraseñas mal seguidas antes de bloquear 15 minutos (cuenta en KV). */
export const TOPE_FALLOS_GESTION = 10;

export interface ConfigGestion {
  /** Hash PBKDF2 de la contraseña (secreto ADMIN_CLAVE_HASH). */
  claveHash: string | undefined;
  /** Secreto para firmar la cookie (SECRETO_PANEL). */
  secreto: string | undefined;
}

/** La firma depende también del hash: cambiar la contraseña cierra las sesiones abiertas. */
const claveFirma = (c: ConfigGestion) => `${c.secreto}|gestion|${c.claveHash}`;

function configurada(c: ConfigGestion): asserts c is { claveHash: string; secreto: string } {
  if (!c.claveHash || !c.secreto) throw new ErrorDominio('conflicto', 'El admin no está configurado en este entorno');
}

export async function entrar(config: ConfigGestion, reloj: Reloj, contrasena: string): Promise<string> {
  configurada(config);
  if (!(await verificarContrasena(contrasena, config.claveHash))) throw new ErrorDominio('no_autorizado', 'Contraseña incorrecta');
  return firmarTicket(claveFirma(config), { comercioId: SUJETO, vence: reloj.ahora().getTime() + HORAS_SESION_GESTION * 3_600_000 });
}

export async function sesionValida(config: ConfigGestion, reloj: Reloj, cookie: string | undefined): Promise<boolean> {
  if (!config.claveHash || !config.secreto) return false;
  const t = await verificarTicket(claveFirma(config), cookie, reloj.ahora().getTime());
  return t?.comercioId === SUJETO;
}

const desde30 = (reloj: Reloj) => sumarDias(new Date(`${momento(reloj).hoy}T00:00:00Z`), -30).slice(0, 10);

export async function listar(db: Db, reloj: Reloj): Promise<ComercioGestion[]> {
  return gestion.listar(db, desde30(reloj));
}

export async function detalle(db: Db, reloj: Reloj, id: string, urlPublica: string): Promise<DetalleGestion> {
  const comercio = await gestion.buscar(db, id, desde30(reloj));
  const conf = comercio && (await comercios.obtenerConfiguracion(db, id));
  if (!comercio || !conf) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  const [sesiones, clientes] = await Promise.all([accesos.listarSesiones(db, id, momento(reloj).ahora, ''), gestion.clientes(db, id)]);
  return {
    comercio,
    programa: {
      metaSellos: conf.programa.metaSellos,
      premio: conf.programa.premio,
      premiosParciales: conf.programa.premiosParciales,
      diasParaRecordar: conf.programa.diasParaRecordar,
    },
    urlTarjeta: `${urlPublica.replace(/\/$/, '')}/c/${comercio.slug}`,
    sesiones,
    clientes,
  };
}

/** Link de entrada de un solo uso (24 h) para un comercio que no puede entrar. Solo comercios activos. */
export async function linkDeEntrada(db: Db, reloj: Reloj, id: string, urlPublica: string): Promise<string> {
  const c = await gestion.buscar(db, id, momento(reloj).hoy);
  if (!c) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  if (c.pendiente) throw new ErrorDominio('conflicto', 'Todavía espera la suscripción: marcalo como suscripto para activarlo');
  if (!c.activo) throw new ErrorDominio('conflicto', 'El comercio está suspendido: reactivalo antes de mandarle un link');
  return generarLinkAcceso(db, reloj, id, urlPublica);
}

export async function cambiarEstado(db: Db, reloj: Reloj, id: string, cambios: { activo?: boolean | undefined; suscripto?: boolean | undefined }) {
  if (cambios.activo !== undefined && !(await gestion.cambiarActivo(db, id, cambios.activo, momento(reloj).ahora)))
    throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  if (cambios.suscripto !== undefined && !(await gestion.marcarSuscripto(db, id, cambios.suscripto)))
    throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
}
