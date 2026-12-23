import { createContext, useContext } from 'react';
import type { SesionPanel } from '@ritorna/shared/web';

export const ContextoPanel = createContext<{ sesion: SesionPanel; recargar: () => void } | null>(null);

export function usePanel() {
  const c = useContext(ContextoPanel);
  if (!c) throw new Error('usePanel fuera del panel');
  return c;
}
