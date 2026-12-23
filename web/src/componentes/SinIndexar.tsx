import { useEffect } from 'react';

/** Agrega <meta name="robots" content="noindex"> mientras la pantalla esté montada. */
export function useSinIndexar() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}
