import { useEffect, useRef } from 'react';

// Cloudflare Turnstile con render explícito (lo que recomienda Cloudflare para SPAs).
// El script se carga una sola vez, desde la URL oficial (no se puede servir desde otro lado).
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface ApiTurnstile {
  render(el: HTMLElement, opciones: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: ApiTurnstile;
  }
}

let cargando: Promise<ApiTurnstile> | null = null;
function cargar(): Promise<ApiTurnstile> {
  cargando ??= new Promise((resolver, rechazar) => {
    if (window.turnstile) return resolver(window.turnstile);
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolver(window.turnstile) : rechazar(new Error('Turnstile')));
    s.onerror = () => {
      cargando = null;
      rechazar(new Error('Turnstile'));
    };
    document.head.appendChild(s);
  });
  return cargando;
}

/**
 * Chequeo anti-robots. Llama a alToken con el token (dura 5 minutos y sirve una vez) o con ''
 * cuando vence o falla. Sin sitekey no muestra nada.
 */
export function Turnstile({ sitekey, alToken, reiniciar }: { sitekey: string; alToken: (t: string) => void; reiniciar: number }) {
  const caja = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: ApiTurnstile; id: string } | null>(null);
  const callback = useRef(alToken);
  callback.current = alToken;

  useEffect(() => {
    if (!sitekey) return;
    let vivo = true;
    cargar()
      .then((api) => {
        if (!vivo || !caja.current) return;
        const id = api.render(caja.current, {
          sitekey,
          language: 'es',
          callback: (t: string) => callback.current(t),
          'expired-callback': () => callback.current(''),
          'error-callback': () => callback.current(''),
        });
        widget.current = { api, id };
      })
      .catch(() => callback.current(''));
    return () => {
      vivo = false;
      if (widget.current) widget.current.api.remove(widget.current.id);
      widget.current = null;
    };
  }, [sitekey]);

  // Después de un intento fallido, el token ya se usó: pedir otro.
  useEffect(() => {
    if (reiniciar && widget.current) {
      callback.current('');
      widget.current.api.reset(widget.current.id);
    }
  }, [reiniciar]);

  return <div ref={caja} className="flex min-h-[65px] justify-center" />;
}
