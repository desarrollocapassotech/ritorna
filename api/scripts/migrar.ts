// Aplica las migraciones de ./migraciones que falten, cada una en una transacción.
// ENTORNO=produccion pnpm --filter @ritorna/api db:migrar
import { readdir, readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';
import { correr } from './_comun.ts';

await correr(async () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  const sql = neon(url);
  await sql.query('create table if not exists _migraciones (nombre text primary key, aplicada_en timestamptz not null default now())');
  const hechas = new Set(((await sql.query('select nombre from _migraciones')) as { nombre: string }[]).map((f) => f.nombre));
  const dir = new URL('../migraciones/', import.meta.url);
  const archivos = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const archivo of archivos) {
    if (hechas.has(archivo)) continue;
    const sentencias = (await readFile(new URL(archivo, dir), 'utf8'))
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean);
    await sql.transaction([...sentencias.map((s) => sql.query(s)), sql.query('insert into _migraciones (nombre) values ($1)', [archivo])]);
    console.log(`Aplicada ${archivo}`);
  }
  console.log('Base al día');
});
