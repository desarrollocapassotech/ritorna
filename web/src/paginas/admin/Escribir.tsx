import { useEffect, useState } from 'react';
import type { Recordable } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso } from '../../componentes/ui.tsx';

export function Escribir() {
  const [lista, setLista] = useState<Recordable[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    panelRepo.paraEscribir().then(setLista, (e) => setError(mensajeDeError(e)));
  }, []);

  function alEscribir(r: Recordable) {
    // El link se abre ya (sin esperar a la API, para que el navegador no lo bloquee)
    // y el recordatorio se registra en paralelo.
    setLista((l) => l?.filter((x) => x.clienteId !== r.clienteId) ?? null);
    panelRepo.registrarRecordatorio(r.clienteId).catch((e) => setError(mensajeDeError(e)));
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">A quién escribirle hoy</h1>
        <p className="text-sm text-stone-500">Clientes que aceptaron mensajes y hace un tiempo que no vuelven.</p>
      </div>
      {error && <Aviso>{error}</Aviso>}
      {!lista ? (
        <p className="text-stone-500">Cargando…</p>
      ) : lista.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-stone-500 ring-1 ring-stone-200">Hoy no hay a quién escribirle.</p>
      ) : (
        <ul className="space-y-3">
          {lista.map((r) => (
            <li key={r.clienteId} className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
              <p className="text-lg font-semibold">{r.nombre}</p>
              <p className="text-sm text-stone-500">Hace {r.dias} días de su última visita</p>
              <p className="mt-2 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">{r.mensaje}</p>
              <a
                href={r.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => alEscribir(r)}
                className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Escribir por WhatsApp
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
