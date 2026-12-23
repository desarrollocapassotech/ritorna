import type {
  ClienteFila,
  Configuracion,
  Novedades,
  PendientesPanel,
  Recordable,
  Resumen,
  SesionDispositivo,
  SesionPanel,
} from '@ritorna/shared/web';
import { pedir } from './http.ts';

// Repositorio del panel del comercio. La sesión va en una cookie HttpOnly.

export const accesoRepo = {
  entrar: (token: string) => pedir<{ ok: true }>('POST', '/acceso/entrar', { cuerpo: { token } }),
};

export const panelRepo = {
  sesion: () => pedir<SesionPanel>('GET', '/panel/sesion'),
  salir: () => pedir<{ ok: true }>('POST', '/panel/salir'),

  pendientes: () => pedir<PendientesPanel>('GET', '/panel/pendientes'),
  /** Solo dice cuándo entró el último pedido. No despierta la base (usa el ticket, no la sesión). */
  novedades: (ticket: string) => pedir<Novedades>('GET', '/novedades', { ticket }),
  resumen: () => pedir<Resumen>('GET', '/panel/resumen'),
  resolverVisita: (id: string, aprobar: boolean) =>
    pedir<{ ok: true }>('POST', `/panel/visitas/${id}/${aprobar ? 'aprobar' : 'rechazar'}`),
  resolverDispositivo: (id: string, aprobar: boolean) =>
    pedir<{ ok: true }>('POST', `/panel/dispositivos/${id}/${aprobar ? 'aprobar' : 'rechazar'}`),

  clientes: (q: string) => pedir<ClienteFila[]>('GET', `/panel/clientes${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  sumarVisita: (id: string) => pedir<{ ok: true }>('POST', `/panel/clientes/${id}/visitas`),
  canjear: (id: string) => pedir<{ numero: number; premio: string }>('POST', `/panel/clientes/${id}/canjes`),
  eliminar: (id: string) => pedir<{ ok: true }>('DELETE', `/panel/clientes/${id}`),

  paraEscribir: () => pedir<Recordable[]>('GET', '/panel/recordatorios'),
  registrarRecordatorio: (id: string) => pedir<{ link: string }>('POST', `/panel/clientes/${id}/recordatorios`),

  configuracion: () => pedir<Configuracion>('GET', '/panel/configuracion'),
  guardarConfiguracion: (c: { comercio: Omit<Configuracion['comercio'], 'slug'>; programa: Configuracion['programa'] }) =>
    pedir<Configuracion>('PUT', '/panel/configuracion', { cuerpo: c }),

  sesiones: () => pedir<SesionDispositivo[]>('GET', '/panel/sesiones'),
  cerrarSesion: (id: string) => pedir<{ ok: true }>('DELETE', `/panel/sesiones/${id}`),
  nuevoLink: () => pedir<{ link: string }>('POST', '/panel/links'),
};
