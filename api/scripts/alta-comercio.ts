// Alta de comercio con su programa. Imprime el primer link de acceso (vence en 24 h, un solo uso).
// pnpm --filter @ritorna/api alta-comercio -- --slug peluqueria-x --nombre "Peluquería X" --rubro Peluquería \
//   --color "#7c3aed" --meta 8 --premio "Un corte gratis" --dias 30 --mensaje "Hola {nombre}..."
import { darDeAlta } from '../src/dominio/comercios.ts';
import { argumentos, correr, entorno } from './_comun.ts';

await correr(async () => {
  const a = argumentos({
    slug: { type: 'string' },
    nombre: { type: 'string' },
    rubro: { type: 'string' },
    color: { type: 'string' },
    logo: { type: 'string' },
    meta: { type: 'string' },
    premio: { type: 'string' },
    dias: { type: 'string' },
    mensaje: { type: 'string' },
  });
  const { db, reloj, urlPublica } = entorno();
  const r = await darDeAlta(
    db,
    reloj,
    {
      slug: a.slug ?? '',
      comercio: { nombre: a.nombre ?? '', rubro: a.rubro ?? '', colorPrimario: a.color ?? '#7c3aed', logoUrl: a.logo ?? null },
      programa: {
        metaSellos: Number(a.meta ?? 10),
        premio: a.premio ?? '',
        diasParaRecordar: Number(a.dias ?? 30),
        mensajeRecordatorio: a.mensaje ?? 'Hola {nombre}! Hace {dias} días que no pasás por {comercio}. ¡Te esperamos!',
      },
    },
    urlPublica,
  );
  console.log(`Comercio creado. Link de acceso (24 h, un solo uso):\n${r.link}`);
});
