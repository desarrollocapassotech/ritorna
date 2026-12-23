import { fechaLocal } from '@ritorna/shared';

/** Reloj inyectable, para que los tests controlen la fecha. */
export interface Reloj {
  ahora(): Date;
}

export const relojSistema: Reloj = { ahora: () => new Date() };

export function momento(reloj: Reloj) {
  const d = reloj.ahora();
  return { ahora: d.toISOString(), hoy: fechaLocal(d), fecha: d };
}

export function sumarDias(d: Date, dias: number): string {
  return new Date(d.getTime() + dias * 86_400_000).toISOString();
}

export function sumarHoras(d: Date, horas: number): string {
  return new Date(d.getTime() + horas * 3_600_000).toISOString();
}
