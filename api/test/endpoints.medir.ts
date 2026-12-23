// Mide el tiempo de CPU de los endpoints principales, sin contar la espera de la base
// (en Workers el límite de 10 ms es de CPU: la espera de red a Neon no cuenta).
// Corre con: pnpm --filter @ritorna/api medir
import { expect, it } from 'vitest';
import type { Db } from '../src/datos/db.ts';
import { darDeAlta } from '../src/dominio/comercios.ts';
import { crearApp } from '../src/http/app.ts';
import { baseDePrueba, cookieDe, RelojFijo, URL_PUBLICA } from './ayudas.ts';

it('endpoints principales por debajo de 10 ms de CPU', async () => {
  const base = await baseDePrueba();
  let esperaDb = 0;
  // Envuelve la base para descontar el tiempo de las consultas.
  const db = new Proxy(base, {
    get(obj, prop, recv) {
      const v = Reflect.get(obj, prop, recv);
      if (prop !== 'execute' || typeof v !== 'function') return v;
      return async (...args: unknown[]) => {
        const t = performance.now();
        try {
          return await v.apply(obj, args);
        } finally {
          esperaDb += performance.now() - t;
        }
      };
    },
  }) as Db;
  const reloj = new RelojFijo('2026-12-23T15:00:00Z');
  const app = crearApp({ crearDb: () => db, reloj });
  const env = { DATABASE_URL: 'x', URL_PUBLICA, ENTORNO: 'desarrollo' as const };
  const pedir = (metodo: string, ruta: string, extra: { cuerpo?: unknown; cookie?: string; token?: string } = {}) => {
    const h = new Headers({ 'Content-Type': 'application/json', Origin: URL_PUBLICA });
    if (extra.cookie) h.set('Cookie', extra.cookie);
    if (extra.token) h.set('Authorization', `Bearer ${extra.token}`);
    return app.request(ruta, { method: metodo, headers: h, body: extra.cuerpo ? JSON.stringify(extra.cuerpo) : undefined }, env);
  };

  const { link } = await darDeAlta(
    base,
    reloj,
    {
      slug: 'pelu',
      comercio: { nombre: 'Pelu', rubro: 'Peluquería', colorPrimario: '#111111', colorSecundario: null, logoUrl: null },
      programa: { metaSellos: 8, premio: 'Corte', diasParaRecordar: 30, mensajeRecordatorio: 'Hola {nombre}' },
    },
    URL_PUBLICA,
  );
  const entrar = await pedir('POST', '/api/acceso/entrar', { cuerpo: { token: link.split('#')[1] } });
  const cookie = cookieDe(entrar.headers.get('Set-Cookie'));
  const tokens: string[] = [];
  for (let i = 0; i < 60; i++) {
    const r = await pedir('POST', '/api/publico/comercios/pelu/registro', {
      cuerpo: { nombre: `Cliente ${i}`, telefono: `34340${String(i).padStart(5, '0')}`, aceptaMensajes: true },
    });
    tokens.push(((await r.json()) as { token: string }).token);
  }

  const casos: [string, () => Response | Promise<Response>][] = [
    ['GET comercio público', () => pedir('GET', '/api/publico/comercios/pelu')],
    ['GET tarjeta', () => pedir('GET', '/api/publico/comercios/pelu/tarjeta', { token: tokens[0] })],
    ['POST pedir sello', () => pedir('POST', '/api/publico/comercios/pelu/sello', { token: tokens[1] })],
    ['GET pendientes (panel)', () => pedir('GET', '/api/panel/pendientes', { cookie })],
    ['GET clientes (panel, 60)', () => pedir('GET', '/api/panel/clientes', { cookie })],
    ['GET resumen (panel)', () => pedir('GET', '/api/panel/resumen', { cookie })],
  ];

  const filas: Record<string, { p50: string; p95: string }> = {};
  for (const [nombre, fn] of casos) {
    const muestras: number[] = [];
    for (let i = 0; i < 150; i++) {
      esperaDb = 0;
      const t = performance.now();
      const r = await fn();
      await r.arrayBuffer();
      if (i >= 20) muestras.push(performance.now() - t - esperaDb); // descarta el calentamiento
    }
    muestras.sort((a, b) => a - b);
    const p = (q: number) => muestras[Math.floor(q * (muestras.length - 1))]!;
    filas[nombre] = { p50: `${p(0.5).toFixed(2)} ms`, p95: `${p(0.95).toFixed(2)} ms` };
    expect(p(0.95)).toBeLessThan(10);
  }
  console.table(filas);
});
