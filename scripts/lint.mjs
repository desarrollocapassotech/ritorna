// Reglas del proyecto que el compilador no controla. Sin dependencias: se corre con `pnpm lint`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const raiz = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (n === 'node_modules' || n === 'dist') return [];
    if (statSync(p).isDirectory()) return archivos(p);
    return /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

const reglas = [
  {
    nombre: 'Las pantallas acceden a la API solo por web/src/repos (nunca fetch directo)',
    dirs: ['web/src'],
    excepto: (r) => r.startsWith('web/src/repos/'),
    patron: /\bfetch\s*\(/,
  },
  {
    nombre: 'Sin logs en la API salvo los revisados (marcados "log-seguro"): no registrar teléfonos ni tokens',
    dirs: ['api/src'],
    patron: /\bconsole\.\w+\s*\(/,
    permitido: (linea) => linea.includes('log-seguro'),
  },
  {
    nombre: 'La URL pública sale de URL_PUBLICA, nunca escrita en el código',
    dirs: ['api/src', 'web/src', 'shared/src'],
    patron: /ritorna\.com\.ar/,
  },
];

let errores = 0;
for (const regla of reglas) {
  for (const dir of regla.dirs) {
    for (const archivo of archivos(join(raiz, dir))) {
      const rel = relative(raiz, archivo).split(sep).join('/');
      if (regla.excepto?.(rel) || /\.test\.tsx?$/.test(rel)) continue;
      readFileSync(archivo, 'utf8')
        .split('\n')
        .forEach((linea, i) => {
          if (regla.patron.test(linea) && !regla.permitido?.(linea)) {
            console.error(`${rel}:${i + 1}  ${regla.nombre}`);
            errores++;
          }
        });
    }
  }
}

if (errores) {
  console.error(`\n${errores} problema(s).`);
  process.exit(1);
}
console.log('lint: sin problemas');
