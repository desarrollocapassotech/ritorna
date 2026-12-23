import { defineConfig } from 'drizzle-kit';

// Solo se usa para generar las migraciones SQL a partir de src/datos/esquema.ts.
// Para aplicarlas: pnpm db:migrar (scripts/migrar.ts).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/datos/esquema.ts',
  out: './migraciones',
  casing: 'snake_case',
});
