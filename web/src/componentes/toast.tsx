// Avisos temporales ("toasts"): aparecen arriba, no tapan los botones y se van solos.
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Icono } from './iconos.tsx';

type Tipo = 'ok' | 'error';
interface Toast {
  id: number;
  tipo: Tipo;
  texto: string;
}

const Contexto = createContext<(texto: string, tipo?: Tipo) => void>(() => {});

/** Devuelve la función para mostrar un aviso: avisar('Cambios guardados') o avisar(mensaje, 'error'). */
export const useAvisar = () => useContext(Contexto);

const DURACION: Record<Tipo, number> = { ok: 2800, error: 5000 };

export function ProveedorToasts({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const siguiente = useRef(1);

  const quitar = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const avisar = useCallback(
    (texto: string, tipo: Tipo = 'ok') => {
      const id = siguiente.current++;
      // Como mucho tres a la vez: el más viejo se va.
      setToasts((t) => [...t.slice(-2), { id, tipo, texto }]);
      setTimeout(() => quitar(id), DURACION[tipo]);
    },
    [quitar],
  );

  return (
    <Contexto.Provider value={avisar}>
      {children}
      <div
        aria-live="polite"
        className="no-imprimir pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]"
      >
        {toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            role={t.tipo === 'error' ? 'alert' : 'status'}
            onClick={() => quitar(t.id)}
            className={`pointer-events-auto flex max-w-sm animate-[bajar_200ms_ease-out] items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-sm font-semibold shadow-lg shadow-black/15 ring-1 ${
              t.tipo === 'ok' ? 'bg-tinta text-white ring-black/10' : 'bg-red-600 text-white ring-red-700/20'
            }`}
          >
            <Icono nombre={t.tipo === 'ok' ? 'check' : 'alerta'} className="h-5 w-5" />
            {t.texto}
          </button>
        ))}
      </div>
    </Contexto.Provider>
  );
}
