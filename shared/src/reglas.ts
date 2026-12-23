import { diasEntre, restarDias } from './fechas.ts';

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

/** Reemplaza {nombre}, {comercio} y {dias} en el mensaje de recordatorio. */
export function armarMensaje(
  plantilla: string,
  datos: { nombre: string; comercio: string; dias: number },
): string {
  return plantilla
    .replaceAll('{nombre}', datos.nombre)
    .replaceAll('{comercio}', datos.comercio)
    .replaceAll('{dias}', String(datos.dias));
}

export function linkWhatsApp(telefono: string, mensaje: string): string {
  return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
}

export function diasDesde(fecha: string, hoy: string): number {
  return diasEntre(fecha, hoy);
}
