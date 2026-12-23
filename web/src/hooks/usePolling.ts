import { useEffect, useRef } from 'react';

const NORMAL_MS = 15_000;
const INACTIVO_MS = 60_000;
const INACTIVIDAD_MS = 10 * 60_000;

/**
 * Llama a `fn` cada 15 s solo con la pestaña visible, y enseguida al volver a ella.
 * Con 10 minutos sin interacción baja a 60 s.
 */
export function usePolling(fn: () => void | Promise<void>, activo = true) {
  const ref = useRef(fn);
  ref.current = fn;

  useEffect(() => {
    if (!activo) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ultimaInteraccion = Date.now();

    const programar = () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      const inactivo = Date.now() - ultimaInteraccion > INACTIVIDAD_MS;
      timer = setTimeout(tick, inactivo ? INACTIVO_MS : NORMAL_MS);
    };
    const tick = async () => {
      try {
        await ref.current();
      } finally {
        programar();
      }
    };
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') void tick();
      else clearTimeout(timer);
    };
    const alInteractuar = () => {
      const estabaInactivo = Date.now() - ultimaInteraccion > INACTIVIDAD_MS;
      ultimaInteraccion = Date.now();
      if (estabaInactivo) void tick();
    };

    const eventos = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    for (const e of eventos) window.addEventListener(e, alInteractuar, { passive: true });
    programar();
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      for (const e of eventos) window.removeEventListener(e, alInteractuar);
    };
  }, [activo]);
}
