import { parseArgs } from 'node:util';
import { crearDb } from '../src/datos/db.ts';
import { relojSistema } from '../src/dominio/reloj.ts';

export function entorno() {
  const DATABASE_URL = process.env.DATABASE_URL;
  const URL_PUBLICA = process.env.URL_PUBLICA;
  const ENTORNO = process.env.ENTORNO ?? 'desarrollo';
  if (!DATABASE_URL || !URL_PUBLICA) {
    console.error(`Faltan DATABASE_URL o URL_PUBLICA en api/.env.${ENTORNO} (ver api/.env.ejemplo).`);
    process.exit(1);
  }
  return { db: crearDb(DATABASE_URL), urlPublica: URL_PUBLICA, entorno: ENTORNO, reloj: relojSistema };
}

export function argumentos<T extends Record<string, { type: 'string' | 'boolean' }>>(opciones: T) {
  return parseArgs({ options: opciones, allowPositionals: false }).values;
}

export async function correr(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
