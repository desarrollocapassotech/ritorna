import { parseArgs } from 'node:util';
import { crearDb } from '../src/datos/db.ts';
import { relojSistema } from '../src/dominio/reloj.ts';

// Carga api/.env.<ENTORNO> acá y no en package.json: así funciona igual en Windows (cmd no expande ${ENTORNO:-...}).
// Las variables ya definidas en el proceso tienen prioridad sobre el archivo.
{
  const archivo = new URL(`../.env.${process.env.ENTORNO ?? 'desarrollo'}`, import.meta.url);
  try {
    process.loadEnvFile(archivo);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
}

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
  // pnpm 10 pasa el `--` de `pnpm ... script -- --slug x` tal cual: se descarta.
  const args = process.argv.slice(2).filter((a, i) => !(i === 0 && a === '--'));
  return parseArgs({ args, options: opciones, allowPositionals: false }).values;
}

export async function correr(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
