import type { ComercioGestion, DetalleGestion } from '@ritorna/shared/web';
import { pedir } from './http.ts';

// Admin de comercios. La sesión va en una cookie HttpOnly propia.
export const gestionRepo = {
  sesion: () => pedir<{ ok: true }>('GET', '/gestion/sesion'),
  entrar: (contrasena: string) => pedir<{ ok: true }>('POST', '/gestion/entrar', { cuerpo: { contrasena } }),
  salir: () => pedir<{ ok: true }>('POST', '/gestion/salir'),
  comercios: () => pedir<ComercioGestion[]>('GET', '/gestion/comercios'),
  detalle: (id: string) => pedir<DetalleGestion>('GET', `/gestion/comercios/${id}`),
  link: (id: string) => pedir<{ link: string }>('POST', `/gestion/comercios/${id}/link`),
  cambiarEstado: (id: string, cambios: { activo?: boolean; suscripto?: boolean }) =>
    pedir<{ ok: true }>('POST', `/gestion/comercios/${id}/estado`, { cuerpo: cambios }),
};
