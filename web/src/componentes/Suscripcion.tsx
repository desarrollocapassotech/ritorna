import type { SesionPanel } from '@ritorna/shared/web';
import { Icono } from './iconos.tsx';

const URL_SUSCRIPCION = __SUSCRIPCION_URL__;
const DIA = 86_400_000;

/** Días de prueba que quedan (0 o menos: terminó). */
export const diasRestantes = (pruebaHasta: string, ahora = Date.now()) => Math.ceil((Date.parse(pruebaHasta) - ahora) / DIA);

/**
 * Aviso de la prueba gratis con el link de suscripción de Mercado Pago.
 * No se muestra si ya está suscripto (lo marca el dueño de Ritorna en el admin) o si no hay link configurado.
 * `siempre`: en Ajustes se muestra aunque falte mucho; en Inicio, solo en la última semana.
 */
export function AvisoSuscripcion({ suscripcion, siempre = false }: { suscripcion: SesionPanel['suscripcion']; siempre?: boolean }) {
  if (suscripcion.suscripto || !URL_SUSCRIPCION) return null;
  const dias = diasRestantes(suscripcion.pruebaHasta);
  if (!siempre && dias > 7) return null;
  const terminada = dias <= 0;
  const urgente = dias <= 7;

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ring-inset ${
        terminada ? 'bg-red-50 ring-red-200' : urgente ? 'bg-amber-50 ring-amber-200' : 'bg-white shadow-sm ring-black/5'
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          terminada ? 'bg-red-100 text-red-700' : urgente ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-600'
        }`}
      >
        <Icono nombre="reloj" className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">
          {terminada ? 'Tu prueba gratis terminó' : dias === 1 ? 'Último día de prueba gratis' : `Te quedan ${dias} días de prueba gratis`}
        </span>
        <span className="block text-xs text-stone-600">
          {terminada ? 'Suscribite para seguir usando Ritorna.' : 'Suscribite: el primer cobro es a los 60 días de suscribirte.'}
        </span>
      </span>
      <a
        href={URL_SUSCRIPCION}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-tinta px-4 text-sm font-semibold text-white hover:bg-stone-700"
      >
        Suscribirme
      </a>
    </div>
  );
}
