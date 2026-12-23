import { useEffect, useState } from 'react';
import type { Recordable } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, Caja, Cargando, Vacio } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';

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
      <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Icono nombre="whatsapp" className="h-5 w-5 text-[var(--acento-tinta)]" />
        A quién escribirle hoy
      </h1>
      {error && <Aviso>{error}</Aviso>}
      {!lista ? (
        <Cargando alto={false} />
      ) : lista.length === 0 ? (
        <Vacio icono="check">Hoy no hay a quién escribirle</Vacio>
      ) : (
        <ul className="space-y-3">
          {lista.map((r) => (
            <li key={r.clienteId}>
              <Caja className="p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-stone-600">
                    {r.nombre.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.nombre}</p>
                    <p className="flex items-center gap-1.5 text-sm text-stone-500">
                      <Icono nombre="reloj" className="h-3.5 w-3.5" />
                      hace {r.dias} días
                    </p>
                  </div>
                  <a
                    href={r.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => alEscribir(r)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25d366] px-4 text-sm font-semibold text-[#063d1c] shadow-sm shadow-black/10 transition hover:brightness-105 active:scale-[0.98]"
                  >
                    <Icono nombre="whatsapp" className="h-5 w-5" />
                    Enviar
                  </a>
                </div>
                <p className="mt-3 rounded-xl bg-stone-50 px-3 py-2.5 text-sm text-stone-600">{r.mensaje}</p>
              </Caja>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
