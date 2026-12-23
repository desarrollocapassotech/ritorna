export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha local (YYYY-MM-DD) en Argentina para un instante UTC. */
export function fechaLocal(instante: Date = new Date()): string {
  return formato.format(instante);
}

/** Resta días a una fecha YYYY-MM-DD (calendario, sin horas). */
export function restarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

/** Días de calendario entre dos fechas YYYY-MM-DD (hasta - desde). */
export function diasEntre(desde: string, hasta: string): number {
  const a = Date.parse(`${desde}T00:00:00Z`);
  const b = Date.parse(`${hasta}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Primer día del mes (YYYY-MM-01) de una fecha YYYY-MM-DD. */
export function inicioDeMes(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}
