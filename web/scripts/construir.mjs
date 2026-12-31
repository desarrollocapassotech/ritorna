// Compila la web y arma el HTML de la presentación:
//   dist/app.html           la app (contenedor vacío; el Worker lo sirve en todas sus pantallas)
//   dist/index.html, …      la home y las páginas por rubro con su contenido ya renderizado
//   dist/sitemap.xml        para Google
// Uso: node scripts/construir.mjs [--mode produccion]
import { readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const i = process.argv.indexOf('--mode');
const mode = i > -1 ? process.argv[i + 1] : undefined;

await build({ root: raiz, mode });
const ssr = `${raiz}dist-ssr`;
await build({ root: raiz, mode, logLevel: 'warn', build: { ssr: 'src/prerender.tsx', outDir: ssr, emptyOutDir: true, copyPublicDir: false } });

const { paginas, urls } = await import(pathToFileURL(`${ssr}/prerender.js`).href);
const { URL_SITIO, URL_APP } = urls();
await rm(ssr, { recursive: true, force: true });

const dist = `${raiz}dist`;
const plantilla = await readFile(`${dist}/index.html`, 'utf8');
await writeFile(`${dist}/app.html`, plantilla);

const sitio = (URL_SITIO || URL_APP || '').replace(/\/$/, '');
const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const lista = paginas();
for (const p of lista) {
  if (!p.html) {
    await writeFile(`${dist}/${p.archivo}`, plantilla);
    continue;
  }
  const url = `${sitio}${p.camino}`;
  const cabecera = [
    `<title>${esc(p.titulo)}</title>`,
    `<meta name="description" content="${esc(p.descripcion)}" />`,
    sitio && `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="es_AR" />`,
    `<meta property="og:site_name" content="Ritorna" />`,
    `<meta property="og:title" content="${esc(p.titulo)}" />`,
    `<meta property="og:description" content="${esc(p.descripcion)}" />`,
    sitio && `<meta property="og:url" content="${url}" />`,
    sitio && `<meta property="og:image" content="${sitio}/marca/compartir.jpg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ]
    .filter(Boolean)
    .join('\n    ');
  // React deja al principio los avisos de precarga de imágenes: van al <head>, no dentro de #root (que se hidrata).
  const precargas = p.html.match(/^(<link rel="preload"[^>]*\/>)+/)?.[0] ?? '';
  const contenido = p.html.slice(precargas.length);
  const html = plantilla
    .replace(/<title>[^<]*<\/title>\s*<meta name="description"[^>]*\/>/, `${cabecera}\n    ${precargas}`)
    .replace('<div id="root"></div>', `<div id="root">${contenido}</div>`);
  if (!html.includes(p.titulo.slice(0, 10)) || !html.includes('<div id="root"><')) throw new Error(`No se pudo armar ${p.archivo}`);
  await writeFile(`${dist}/${p.archivo}`, html);
}

if (sitio) {
  const urls = lista.filter((p) => p.html).map((p) => `  <url><loc>${sitio}${p.camino}</loc></url>`);
  await writeFile(`${dist}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  const robots = await readFile(`${dist}/robots.txt`, 'utf8');
  await writeFile(`${dist}/robots.txt`, `${robots.trimEnd()}\n\nSitemap: ${sitio}/sitemap.xml\n`);
}
console.log(`Prearmadas: ${lista.filter((p) => p.html).map((p) => p.archivo).join(', ')}`);
