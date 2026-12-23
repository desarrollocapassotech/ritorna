// Datos de ejemplo (peluquería y lavadero). Bloqueado en producción.
import { sembrar } from '../src/datos/seed.ts';
import { correr, entorno } from './_comun.ts';

await correr(async () => {
  const e = entorno();
  if (e.entorno === 'produccion' || e.urlPublica.includes('ritorna.com.ar')) {
    throw new Error('El seed está bloqueado en producción');
  }
  const links = await sembrar(e.db, e.reloj, e.urlPublica, e.entorno);
  for (const [slug, link] of Object.entries(links)) console.log(`${slug}: ${e.urlPublica}/c/${slug}\n  panel: ${link}`);
});
