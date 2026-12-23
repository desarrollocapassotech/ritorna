// Genera un link de acceso nuevo para un comercio: pnpm --filter @ritorna/api nuevo-link -- --slug peluqueria-x
import { generarLinkAcceso } from '../src/dominio/acceso.ts';
import { idPorSlug } from '../src/dominio/comercios.ts';
import { argumentos, correr, entorno } from './_comun.ts';

await correr(async () => {
  const { slug } = argumentos({ slug: { type: 'string' } });
  const { db, reloj, urlPublica } = entorno();
  const id = await idPorSlug(db, slug ?? '');
  console.log(`Link de acceso (24 h, un solo uso):\n${await generarLinkAcceso(db, reloj, id, urlPublica)}`);
});
