import { DIAS_PRUEBA, type ComercioGestion } from '@ritorna/shared/web';

const DIA = 86_400_000;

/** Días de prueba que le quedan (negativo: hace cuántos días terminó). */
export function diasDePrueba(creadoEn: string, ahora = Date.now()): number {
  return DIAS_PRUEBA - Math.floor((ahora - Date.parse(creadoEn)) / DIA);
}

export const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });

/** "hoy", "ayer", "hace 5 días", o la fecha si pasó más de un mes. */
export function haceCuanto(iso: string | null): string {
  if (!iso) return 'nunca';
  const dias = Math.floor((Date.now() - Date.parse(iso)) / DIA);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 31) return `hace ${dias} días`;
  return fecha(iso);
}

/** 5493434123456 → "343 412 3456". */
export const whatsapp = (t: string) => t.slice(3).replace(/^(\d+)(\d{3})(\d{4})$/, '$1 $2 $3');

export function Estado({ c }: { c: Pick<ComercioGestion, 'activo' | 'creadoEn' | 'suscripto' | 'pendiente'> }) {
  if (c.pendiente) return <Etiqueta clase="bg-amber-50 text-amber-800 ring-amber-200">Espera suscripción</Etiqueta>;
  if (!c.activo) return <Etiqueta clase="bg-red-50 text-red-700 ring-red-200">Suspendido</Etiqueta>;
  if (c.suscripto) return <Etiqueta clase="bg-sky-50 text-sky-800 ring-sky-200">Suscripto</Etiqueta>;
  const d = diasDePrueba(c.creadoEn);
  if (d > 7) return <Etiqueta clase="bg-emerald-50 text-emerald-800 ring-emerald-200">Prueba · {d} días</Etiqueta>;
  if (d > 0) return <Etiqueta clase="bg-amber-50 text-amber-800 ring-amber-200">Prueba · {d === 1 ? 'último día' : `${d} días`}</Etiqueta>;
  return <Etiqueta clase="bg-stone-100 text-stone-700 ring-stone-300">Prueba terminada {d === 0 ? 'hoy' : `hace ${-d} días`}</Etiqueta>;
}

function Etiqueta({ clase, children }: { clase: string; children: React.ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${clase}`}>{children}</span>;
}
