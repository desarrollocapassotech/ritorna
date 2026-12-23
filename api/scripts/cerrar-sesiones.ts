// Cierra todas las sesiones del panel de un comercio: pnpm --filter @ritorna/api cerrar-sesiones -- --slug peluqueria-x
import { cerrarTodas } from '../src/dominio/acceso.ts';
import { idPorSlug } from '../src/dominio/comercios.ts';
import { argumentos, correr, entorno } from './_comun.ts';

await correr(async () => {
  const { slug } = argumentos({ slug: { type: 'string' } });
  const { db, reloj } = entorno();
  const n = await cerrarTodas(db, reloj, await idPorSlug(db, slug ?? ''));
  console.log(`Sesiones cerradas: ${n}`);
});
