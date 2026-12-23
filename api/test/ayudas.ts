import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as esquema from '../src/datos/esquema.ts';
import type { Db } from '../src/datos/db.ts';
import { crearApp } from '../src/http/app.ts';
import type { Bindings } from '../src/http/entorno.ts';
import type { Reloj } from '../src/dominio/reloj.ts';

export const URL_PUBLICA = 'https://ritorna.test';

export async function baseDePrueba(): Promise<Db> {
  const pg = new PGlite();
  const dir = new URL('../migraciones/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(new URL(f, dir), 'utf8').replaceAll('--> statement-breakpoint', ''));
  }
  return drizzle({ client: pg, schema: esquema }) as unknown as Db;
}

export class RelojFijo implements Reloj {
  actual: Date;
  constructor(iso: string) {
    this.actual = new Date(iso);
  }
  ahora() {
    return new Date(this.actual);
  }
  avanzarHoras(h: number) {
    this.actual = new Date(this.actual.getTime() + h * 3_600_000);
  }
}

export class KvDePrueba {
  datos = new Map<string, string>();
  async get(k: string) {
    return this.datos.get(k) ?? null;
  }
  async put(k: string, v: string) {
    this.datos.set(k, v);
  }
}

export function clienteHttp(db: Db, reloj: Reloj, extra: Partial<Bindings> = {}) {
  const app = crearApp({ crearDb: () => db, reloj });
  const env: Bindings = { DATABASE_URL: 'x', URL_PUBLICA, ENTORNO: 'desarrollo', SECRETO_PANEL: 'secreto-de-prueba', ...extra };
  return async (
    metodo: string,
    ruta: string,
    opciones: { cuerpo?: unknown; cookie?: string; token?: string; origen?: string | null; ticket?: string } = {},
  ) => {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (metodo !== 'GET' && opciones.origen !== null) headers.set('Origin', opciones.origen ?? URL_PUBLICA);
    if (opciones.cookie) headers.set('Cookie', opciones.cookie);
    if (opciones.token) headers.set('Authorization', `Bearer ${opciones.token}`);
    if (opciones.ticket) headers.set('X-Ticket', opciones.ticket);
    const res = await app.request(
      ruta,
      { method: metodo, headers, body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo) },
      env,
    );
    const texto = await res.text();
    const json = texto ? JSON.parse(texto) : null;
    const setCookie = res.headers.get('Set-Cookie');
    return { status: res.status, json, setCookie, headers: res.headers };
  };
}

/** Extrae "nombre=valor" del Set-Cookie para reenviarlo. */
export function cookieDe(setCookie: string | null): string {
  if (!setCookie) throw new Error('Sin Set-Cookie');
  return setCookie.split(';')[0]!;
}
