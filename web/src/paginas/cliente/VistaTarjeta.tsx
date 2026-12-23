import { useState } from 'react';
import type { Tarjeta } from '@ritorna/shared/web';
import { clienteFinalRepo, tokenCliente } from '../../repos/clienteFinal.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, Boton } from '../../componentes/ui.tsx';

type TarjetaActiva = Extract<Tarjeta, { estado: 'activo' }>;

export function VistaTarjeta({ slug, tarjeta, alCambiar }: { slug: string; tarjeta: TarjetaActiva; alCambiar: () => void }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const token = tokenCliente.leer(slug) ?? '';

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

  const sellos = Array.from({ length: tarjeta.metaSellos }, (_, i) => i < tarjeta.obtenidos);

  return (
    <div className="space-y-5">
      <p className="text-lg">
        Hola, <strong>{tarjeta.nombre}</strong>
      </p>

      {tarjeta.premioDisponible ? (
        <div className="rounded-2xl bg-[var(--marca)] p-6 text-center text-white">
          <p className="text-3xl font-black">¡Premio disponible!</p>
          <p className="mt-2 text-xl font-semibold">{tarjeta.premio}</p>
          <p className="mt-4 rounded-xl bg-white/15 p-3 text-base">Mostrale esta pantalla al comercio</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
          <p className="text-sm text-stone-500">Tu premio</p>
          <p className="text-xl font-bold">{tarjeta.premio}</p>
          <p className="mt-1 text-sm text-stone-600">
            {tarjeta.obtenidos} de {tarjeta.metaSellos} sellos · te {tarjeta.faltantes === 1 ? 'falta 1' : `faltan ${tarjeta.faltantes}`}
          </p>
        </div>
      )}

      <ul
        aria-label={`${tarjeta.obtenidos} de ${tarjeta.metaSellos} sellos`}
        className={`grid gap-3 ${tarjeta.metaSellos > 10 ? 'grid-cols-6' : 'grid-cols-5'}`}
      >
        {sellos.map((lleno, i) => (
          <li
            key={i}
            className={`flex aspect-square items-center justify-center rounded-full text-lg font-bold ${
              lleno ? 'bg-[var(--marca)] text-white' : 'border-2 border-dashed border-stone-300 text-stone-300'
            }`}
          >
            {lleno ? '✓' : i + 1}
          </li>
        ))}
      </ul>

      {tarjeta.visitaHoy === 'pendiente' ? (
        <Aviso tipo="info">Pediste tu sello de hoy. Esperá a que el comercio lo apruebe: esta pantalla se actualiza sola.</Aviso>
      ) : tarjeta.visitaHoy === 'aprobada' ? (
        <Aviso tipo="ok">Ya sumaste tu sello de hoy. ¡Gracias por venir!</Aviso>
      ) : (
        <Boton grande className="w-full" disabled={enviando} onClick={() => accion(() => clienteFinalRepo.pedirSello(slug, token))}>
          {enviando ? 'Enviando…' : 'Pedir mi sello'}
        </Boton>
      )}
      {tarjeta.visitaHoy === 'rechazada' && <Aviso tipo="info">El comercio no aprobó tu último pedido. Podés pedirlo de nuevo.</Aviso>}
      {error && <Aviso>{error}</Aviso>}

      <label className="flex items-start gap-3 rounded-xl bg-white p-4 ring-1 ring-stone-200">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 accent-[var(--marca)]"
          checked={tarjeta.aceptaMensajes}
          disabled={enviando}
          onChange={(e) => accion(() => clienteFinalRepo.mensajes(slug, token, e.target.checked))}
        />
        <span className="text-sm text-stone-700">Quiero que me escriban por WhatsApp para recordarme volver.</span>
      </label>
    </div>
  );
}
