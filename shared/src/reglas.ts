import { diasEntre, restarDias } from './fechas.ts';
import type { Hito, PremioParcial } from './tipos.ts';

/** Sellos disponibles = visitas aprobadas - suma de sellos usados en canjes. */
export function sellosDisponibles(visitasAprobadas: number, sellosUsados: number): number {
  return Math.max(0, visitasAprobadas - sellosUsados);
}

export function puedeCanjear(disponibles: number, metaSellos: number): boolean {
  return metaSellos > 0 && disponibles >= metaSellos;
}

/** Sellos que se muestran en la tarjeta (no pasa de la meta). */
export function progresoTarjeta(disponibles: number, metaSellos: number) {
  const obtenidos = Math.min(disponibles, metaSellos);
  return { obtenidos, faltantes: metaSellos - obtenidos, premioDisponible: puedeCanjear(disponibles, metaSellos) };
}

/**
 * ¿Hay que escribirle hoy? Acepta mensajes, su última visita aprobada fue hace
 * diasParaRecordar o más, y no tiene un recordatorio posterior a esa visita.
 */
export function debeRecordar(args: {
  aceptaMensajes: boolean;
  ultimaVisita: string | null; // YYYY-MM-DD
  ultimaVisitaEn: string | null; // instante ISO de la visita
  ultimoRecordatorioEn: string | null; // instante ISO
  hoy: string; // YYYY-MM-DD
  diasParaRecordar: number;
}): boolean {
  if (!args.aceptaMensajes || !args.ultimaVisita || !args.ultimaVisitaEn) return false;
  if (args.ultimaVisita > restarDias(args.hoy, args.diasParaRecordar)) return false;
  if (args.ultimoRecordatorioEn && args.ultimoRecordatorioEn > args.ultimaVisitaEn) return false;
  return true;
}

/** Variables que se pueden usar en el mensaje de recordatorio. */
export const VARIABLES_MENSAJE = ['{nombre}', '{comercio}', '{dias}', '{progreso}', '{premio}'] as const;

/** "Un corte gratis" → "un corte gratis", para usarlo dentro de una frase (respeta siglas). */
function enFrase(texto: string): string {
  return /^\p{Lu}\p{Ll}/u.test(texto) ? texto[0]!.toLowerCase() + texto.slice(1) : texto;
}

/** Cuántos premios puede tener un programa en total (los parciales más el final). */
export const MAX_PREMIOS = 3;

/**
 * Los premios de la tarjeta, de menor a mayor. Los parciales son hitos: no gastan sellos y se usan
 * una vez por tarjeta (hitosUsados = los ya canjeados en la tarjeta actual). El final gasta la meta
 * y empieza una tarjeta nueva.
 */
export function hitosTarjeta(
  disponibles: number,
  metaSellos: number,
  premio: string,
  parciales: readonly PremioParcial[] = [],
  hitosUsados: readonly number[] = [],
): Hito[] {
  const hitos: Hito[] = parciales
    .filter((p) => p.sellos < metaSellos)
    .map((p) => ({
      sellos: p.sellos,
      premio: p.premio,
      final: false,
      estado: hitosUsados.includes(p.sellos) ? 'usado' : disponibles >= p.sellos ? 'disponible' : 'bloqueado',
    }));
  hitos.push({ sellos: metaSellos, premio, final: true, estado: puedeCanjear(disponibles, metaSellos) ? 'disponible' : 'bloqueado' });
  return hitos.sort((a, b) => a.sellos - b.sellos);
}

/**
 * "te faltan 2 visitas para un 15% de descuento" (el próximo premio) o
 * "ya tenés un corte gratis esperándote" (si hay uno para usar).
 */
export function textoProgreso(
  disponibles: number,
  metaSellos: number,
  premio: string,
  parciales: readonly PremioParcial[] = [],
  hitosUsados: readonly number[] = [],
): string {
  const hitos = hitosTarjeta(disponibles, metaSellos, premio, parciales, hitosUsados);
  const listo = hitos.filter((h) => h.estado === 'disponible').at(-1);
  if (listo) return `ya tenés ${enFrase(listo.premio)} esperándote`;
  const proximo = hitos.find((h) => h.estado === 'bloqueado')!;
  const faltan = proximo.sellos - Math.min(disponibles, metaSellos);
  return `te ${faltan === 1 ? 'falta 1 visita' : `faltan ${faltan} visitas`} para ${enFrase(proximo.premio)}`;
}

/** Reemplaza las variables de VARIABLES_MENSAJE en el mensaje de recordatorio. */
export function armarMensaje(
  plantilla: string,
  datos: {
    nombre: string;
    comercio: string;
    dias: number;
    disponibles: number;
    metaSellos: number;
    premio: string;
    parciales?: readonly PremioParcial[];
    hitosUsados?: readonly number[];
  },
): string {
  return plantilla
    .replaceAll('{nombre}', datos.nombre)
    .replaceAll('{comercio}', datos.comercio)
    .replaceAll('{dias}', String(datos.dias))
    .replaceAll('{progreso}', textoProgreso(datos.disponibles, datos.metaSellos, datos.premio, datos.parciales, datos.hitosUsados))
    .replaceAll('{premio}', enFrase(datos.premio));
}

/** Mensaje que trae un comercio nuevo. */
export const MENSAJE_POR_DEFECTO = '¡Hola {nombre}! Te esperamos en {comercio}: {progreso}.';

export function linkWhatsApp(telefono: string, mensaje: string): string {
  return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
}

export function diasDesde(fecha: string, hoy: string): number {
  return diasEntre(fecha, hoy);
}
