import { useEffect, useRef, useState } from 'react';
import { useAvisar } from '../../componentes/toast.tsx';
import type { Tarjeta } from '@ritorna/shared/web';
import { clienteFinalRepo, tokenCliente } from '../../repos/clienteFinal.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, BarraAccion, Boton, Caja, Interruptor } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';

const faltan = (n: number) => (n === 1 ? 'falta 1' : `faltan ${n}`);

type TarjetaActiva = Extract<Tarjeta, { estado: 'activo' }>;

export function VistaTarjeta({ slug, tarjeta, alCambiar }: { slug: string; tarjeta: TarjetaActiva; alCambiar: () => void }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const token = tokenCliente.leer(slug) ?? '';
  const avisar = useAvisar();

  // Cuando el comercio aprueba el sello, se avisa una vez y se va solo.
  const anterior = useRef(tarjeta.visitaHoy);
  useEffect(() => {
    if (anterior.current !== 'aprobada' && tarjeta.visitaHoy === 'aprobada') avisar('Sello sumado');
    anterior.current = tarjeta.visitaHoy;
  }, [tarjeta.visitaHoy, avisar]);

  async function accion(fn: () => Promise<unknown>) {
    setEnviando(true);
    setError('');
    try {
      await fn();
      alCambiar();
    } catch (e) {
      setError(mensajeDeError(e));
      alCambiar();
    } finally {
      setEnviando(false);
    }
  }

  const listos = tarjeta.hitos.filter((h) => h.estado === 'disponible');
  const listo = listos.at(-1);
  const sellos = Array.from({ length: tarjeta.metaSellos }, (_, i) => i < tarjeta.obtenidos);

  return (
    <div className="space-y-4">
      {listo && (
        <div className="flex flex-col items-center gap-2 rounded-3xl bg-[var(--marca)] px-6 py-8 text-center text-[var(--marca-texto)] shadow-lg shadow-black/10">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--marca-texto)]/15">
            <Icono nombre="premio" className="h-8 w-8" />
          </span>
          <p className="mt-2 text-sm font-semibold opacity-80">¡Premio disponible!</p>
          <p className="text-3xl font-bold tracking-tight">{listo.premio}</p>
          {listos.length > 1 && <p className="text-sm font-semibold opacity-80">y {listos.slice(0, -1).map((h) => h.premio).join(', ')}</p>}
          <p className="mt-4 w-full rounded-xl bg-[var(--marca-texto)]/15 px-4 py-3 text-sm font-semibold">Mostrale esta pantalla al comercio</p>
        </div>
      )}
      {!tarjeta.premioDisponible && (
        <Caja className="p-5">
          <div className="flex items-baseline justify-between">
            <p className="text-sm text-stone-500">
              Hola, <span className="font-semibold text-tinta">{tarjeta.nombre}</span>
            </p>
            <p className="text-sm tabular-nums text-stone-500">
              <span className="text-2xl font-bold text-tinta">{tarjeta.obtenidos}</span> / {tarjeta.metaSellos}
            </p>
          </div>
          <ul
            aria-label={`${tarjeta.obtenidos} de ${tarjeta.metaSellos} sellos`}
            className={`mt-4 grid gap-2.5 ${tarjeta.metaSellos > 10 ? 'grid-cols-6' : 'grid-cols-5'}`}
          >
            {sellos.map((lleno, i) => {
              const conPremio = tarjeta.hitos.some((h) => h.sellos === i + 1);
              return (
                <li
                  key={i}
                  className={`relative flex aspect-square items-center justify-center rounded-full text-sm font-semibold transition ${
                    lleno ? 'bg-[var(--marca)] text-[var(--marca-texto)] shadow-sm' : 'bg-stone-100 text-stone-400'
                  }`}
                >
                  {lleno ? <Icono nombre="check" className="h-1/2 w-1/2" /> : conPremio ? <Icono nombre="premio" className="h-2/5 w-2/5" /> : i + 1}
                  {lleno && conPremio && (
                    <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[var(--acento-tinta)] shadow ring-1 ring-black/5">
                      <Icono nombre="premio" className="h-3 w-3" />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <ul className="mt-5 space-y-3 border-t border-stone-100 pt-4">
            {tarjeta.hitos.map((h) => (
              <li key={h.sellos} className={`flex items-center gap-3 ${h.estado === 'usado' ? 'text-stone-400' : ''}`}>
                <Icono nombre={h.estado === 'usado' ? 'check' : 'premio'} className={`h-5 w-5 shrink-0 ${h.estado === 'usado' ? '' : 'text-[var(--acento-tinta)]'}`} />
                <p className={`min-w-0 flex-1 truncate font-semibold ${h.estado === 'usado' ? 'line-through' : ''}`}>{h.premio}</p>
                <p className="shrink-0 text-sm text-stone-500">
                  {h.estado === 'usado'
                    ? 'usado'
                    : h.estado === 'disponible'
                      ? '¡listo!'
                      : faltan(h.sellos - tarjeta.obtenidos)}
                </p>
              </li>
            ))}
          </ul>
        </Caja>
      )}

      {error && <Aviso>{error}</Aviso>}

      <Interruptor
        icono="whatsapp"
        texto="Avisos por WhatsApp"
        activo={tarjeta.aceptaMensajes}
        disabled={enviando}
        alCambiar={(v) => accion(() => clienteFinalRepo.mensajes(slug, token, v))}
      />

      <BarraAccion>
        {tarjeta.visitaHoy === 'aprobada' ? (
          <p className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-stone-100 text-lg font-semibold text-stone-600">
            <Icono nombre="check" className="h-5 w-5 text-[var(--marca-tinta)]" />
            Ya sumaste el sello de hoy
          </p>
        ) : tarjeta.visitaHoy === 'pendiente' ? (
          <Aviso tipo="info">Esperando que el comercio lo apruebe</Aviso>
        ) : (
          <Boton grande icono="sello" className="w-full" disabled={enviando} onClick={() => accion(() => clienteFinalRepo.pedirSello(slug, token))}>
            {enviando ? 'Enviando…' : 'Pedir mi sello'}
          </Boton>
        )}
        {tarjeta.visitaHoy === 'rechazada' && (
          <Aviso tipo="info" icono="cruz">
            No se aprobó. Podés pedirlo de nuevo.
          </Aviso>
        )}
      </BarraAccion>
    </div>
  );
}
