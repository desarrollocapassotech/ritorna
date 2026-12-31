import type { SesionPanel } from '@ritorna/shared/web';
import { Icono } from './iconos.tsx';
import { PRECIO_MENSUAL, precioTexto } from '../utiles/sitio.ts';

const URL_SUSCRIPCION = __SUSCRIPCION_URL__;
const DIA = 86_400_000;

/** Días de prueba que quedan (0 o menos: terminó). */
export const diasRestantes = (pruebaHasta: string, ahora = Date.now()) => Math.ceil((Date.parse(pruebaHasta) - ahora) / DIA);

/** Días antes del fin de la prueba en que Inicio empieza a mostrar el aviso. */
const DIAS_AVISO_INICIO = 15;

/**
 * Aviso de la prueba gratis con el link de suscripción de Mercado Pago.
 * No se muestra si ya está suscripto (lo marca el dueño de Ritorna en el admin) o si no hay link configurado.
 * `siempre`: en Ajustes se muestra aunque falte mucho; en Inicio, en las últimas dos semanas.
 */
export function AvisoSuscripcion({ suscripcion, siempre = false }: { suscripcion: SesionPanel['suscripcion']; siempre?: boolean }) {
  if (suscripcion.suscripto || !URL_SUSCRIPCION) return null;
  const dias = diasRestantes(suscripcion.pruebaHasta);
  if (!siempre && dias > DIAS_AVISO_INICIO) return null;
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
          {terminada
            ? 'Suscribite para seguir usando Ritorna.'
            : `Suscribite antes para que no se corte${PRECIO_MENSUAL ? ` · ${precioTexto(PRECIO_MENSUAL)}/mes` : ''}.`}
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

const WHATSAPP_CONTACTO = __WHATSAPP_CONTACTO__;

/**
 * Cuenta recién creada que espera la suscripción. Muestra su propia tarjeta con un sello de
 * "falta activar", cuándo se cobra y el link de Mercado Pago. La activa el dueño de Ritorna desde el admin.
 */
export function CuentaPendiente({
  nombre,
  premio,
  meta = 8,
  diasPrueba,
}: {
  nombre?: string;
  premio?: string;
  meta?: number;
  diasPrueba: number;
}) {
  const aviso = WHATSAPP_CONTACTO
    ? `https://wa.me/${WHATSAPP_CONTACTO}?text=${encodeURIComponent(`¡Hola! Ya me suscribí a Ritorna${nombre ? `. Mi comercio es ${nombre}` : ''}.`)}`
    : '';
  return (
    <div className="space-y-6">
      <TarjetaSellada titulo={nombre || 'Tu comercio'} bajada={premio ? `${meta} sellos → ${premio}` : 'Tu tarjeta de sellos'} meta={meta} sello="Falta activar" />

      <h1 className="text-center text-xl font-bold tracking-tight">
        {nombre ? 'Tu tarjeta está lista.' : 'Tu cuenta está lista.'}
        <br />
        <span className="text-stone-500">Activala con Mercado Pago.</span>
      </h1>

      {/* Cuándo se cobra */}
      <div className="flex items-start">
        <div className="w-20 shrink-0 text-center">
          <p className="text-2xl font-black text-emerald-600">$0</p>
          <p className="text-xs font-semibold text-stone-500">hoy</p>
        </div>
        <div className="relative mt-4 h-1 flex-1 rounded-full bg-gradient-to-r from-emerald-400 to-stone-300">
          <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-semibold whitespace-nowrap text-emerald-700">{diasPrueba} días gratis</span>
        </div>
        <div className="w-20 shrink-0 text-center">
          <p className="text-2xl font-black text-stone-400">día {diasPrueba}</p>
          <p className="text-xs font-semibold text-stone-500">primer cobro</p>
        </div>
      </div>

      {URL_SUSCRIPCION ? (
        <a
          href={URL_SUSCRIPCION}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#009ee3] px-5 text-lg font-bold text-white shadow-lg shadow-sky-500/25 transition hover:bg-[#008ccb]"
        >
          Suscribirme con Mercado Pago
          <Icono nombre="flecha" className="h-5 w-5" />
        </a>
      ) : (
        <p className="text-center text-sm text-stone-500">Escribinos y te pasamos el link.</p>
      )}
      {aviso && (
        <a href={aviso} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 text-sm font-semibold text-stone-600 underline">
          <Icono nombre="whatsapp" className="h-4 w-4" />
          Ya me suscribí
        </a>
      )}
    </div>
  );
}

/** La tarjeta del comercio con un sello de goma encima (falta activar, suspendida). */
function TarjetaSellada({ titulo, bajada, meta, sello }: { titulo: string; bajada: string; meta: number; sello: string }) {
  const circulos = Math.min(Math.max(meta, 4), 10);
  return (
    <div className="relative mx-auto w-full max-w-[16rem]">
      <div className="overflow-hidden rounded-3xl bg-stone-50 shadow-xl ring-1 ring-black/5">
        <div className="bg-gradient-to-br from-ladrillo to-ladrillo-oscuro px-4 py-3 text-white">
          <p className="truncate font-bold">{titulo}</p>
          <p className="truncate text-xs text-white/75">{bajada}</p>
        </div>
        <div className="grid grid-cols-5 gap-1.5 p-4">
          {Array.from({ length: circulos }, (_, i) => (
            <span key={i} className="aspect-square rounded-full border-2 border-dashed border-stone-300" />
          ))}
        </div>
      </div>
      <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/4 -rotate-12 animate-[sellar_0.5s_0.3s_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-lg border-[3px] border-ladrillo-oscuro/80 bg-white/70 px-2.5 py-0.5 text-lg font-black tracking-widest whitespace-nowrap text-ladrillo-oscuro/90 uppercase backdrop-blur-[1px]">
        {sello}
      </span>
    </div>
  );
}

/** true si terminó la prueba gratis y todavía no está suscripto: el panel queda en pausa hasta que se suscriba. */
export const pruebaVencida = (s: SesionPanel['suscripcion']) => !s.suscripto && diasRestantes(s.pruebaHasta) <= 0;

/**
 * Comercio suspendido, o con la prueba gratis terminada sin suscribirse: entra, pero el panel muestra solo esto.
 * Suscribirse o avisar el pago por WhatsApp; lo marca el dueño de Ritorna desde el admin.
 * Sus clientes siguen viendo la tarjeta mientras tanto.
 */
export function CuentaSuspendida({ sesion, alSalir, motivo = 'suspendida' }: { sesion: SesionPanel; alSalir: () => void; motivo?: 'suspendida' | 'prueba' }) {
  const { comercio, programa } = sesion;
  const prueba = motivo === 'prueba';
  const informar = WHATSAPP_CONTACTO
    ? `https://wa.me/${WHATSAPP_CONTACTO}?text=${encodeURIComponent(`¡Hola! Ya ${prueba ? 'me suscribí a' : 'pagué la suscripción de'} Ritorna. Mi comercio es ${comercio.nombre}.`)}`
    : '';
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 py-6">
      <TarjetaSellada
        titulo={comercio.nombre}
        bajada={`${programa.metaSellos} sellos → ${programa.premio}`}
        meta={programa.metaSellos}
        sello={prueba ? 'Fin de la prueba' : 'Suspendida'}
      />
      <h1 className="text-center text-xl font-bold tracking-tight">
        {prueba ? 'Terminó tu prueba gratis.' : 'Tu tarjeta está en pausa.'}
        <br />
        <span className="text-stone-500">
          {prueba ? `Suscribite para seguir${PRECIO_MENSUAL ? ` · ${precioTexto(PRECIO_MENSUAL)}/mes` : ''}.` : 'Actualizá tu suscripción para seguir.'}
        </span>
      </h1>
      <div className="space-y-3">
        {URL_SUSCRIPCION && (
          <a
            href={URL_SUSCRIPCION}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#009ee3] px-5 text-lg font-bold text-white shadow-lg shadow-sky-500/25 transition hover:bg-[#008ccb]"
          >
            {prueba ? 'Suscribirme con Mercado Pago' : 'Actualizar suscripción'}
            <Icono nombre="flecha" className="h-5 w-5" />
          </a>
        )}
        {informar && (
          <a
            href={informar}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 font-bold text-tinta shadow-sm ring-1 ring-black/10 transition hover:bg-stone-50"
          >
            <Icono nombre="whatsapp" className="h-5 w-5 text-[#1f9d55]" />
            {prueba ? 'Ya me suscribí' : 'Informar pago por WhatsApp'}
          </a>
        )}
      </div>
      <button type="button" onClick={alSalir} className="mx-auto text-sm text-stone-400 underline">
        Salir
      </button>
    </main>
  );
}
