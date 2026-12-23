import type { ComercioPublico, RespuestaRegistro, Tarjeta } from '@ritorna/shared/web';
import { pedir } from './http.ts';

// Repositorio de las pantallas del cliente final (/c/:slug).

const clave = (slug: string) => `ritorna.cliente.${slug}`;

export const tokenCliente = {
  leer: (slug: string) => localStorage.getItem(clave(slug)) ?? undefined,
  guardar: (slug: string, token: string) => localStorage.setItem(clave(slug), token),
  borrar: (slug: string) => localStorage.removeItem(clave(slug)),
};

const base = (slug: string) => `/publico/comercios/${encodeURIComponent(slug)}`;

export const clienteFinalRepo = {
  comercio: (slug: string) => pedir<ComercioPublico>('GET', base(slug)),

  async registrar(slug: string, datos: { nombre: string; telefono: string; aceptaMensajes: boolean }) {
    const r = await pedir<RespuestaRegistro>('POST', `${base(slug)}/registro`, { cuerpo: datos });
    tokenCliente.guardar(slug, r.token);
    return r;
  },

  async recuperar(slug: string, telefono: string) {
    const r = await pedir<RespuestaRegistro>('POST', `${base(slug)}/recuperacion`, { cuerpo: { telefono } });
    tokenCliente.guardar(slug, r.token);
    return r;
  },

  tarjeta: (slug: string, token: string) => pedir<Tarjeta>('GET', `${base(slug)}/tarjeta`, { token }),
  pedirSello: (slug: string, token: string) => pedir<{ ok: true }>('POST', `${base(slug)}/sello`, { token }),
  mensajes: (slug: string, token: string, acepta: boolean) =>
    pedir<{ ok: true }>('PUT', `${base(slug)}/mensajes`, { token, cuerpo: { acepta } }),
};
