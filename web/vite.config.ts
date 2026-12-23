import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Las variables públicas de cada entorno viven en un solo lugar: api/wrangler.jsonc.
// "vite build --mode produccion" toma env.produccion.vars; el modo de desarrollo toma las de arriba.
function varsDelEntorno(modo: string): Record<string, string> {
  const texto = sinComentarios(readFileSync(new URL('../api/wrangler.jsonc', import.meta.url), 'utf8'));
  const conf = JSON.parse(texto.replace(/,(\s*[}\]])/g, '$1'));
  // "vite" y "vite build" sin --mode usan las variables de desarrollo.
  if (modo === 'development' || modo === 'production' || modo === 'test') return conf.vars ?? {};
  const env = conf.env?.[modo];
  if (!env) throw new Error(`No hay entorno "${modo}" en api/wrangler.jsonc`);
  return env.vars ?? {};
}

function sinComentarios(s: string): string {
  let r = '';
  let enTexto = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (enTexto) {
      r += ch;
      if (ch === '\\') r += s[++i] ?? '';
      else if (ch === '"') enTexto = false;
    } else if (ch === '"') {
      enTexto = true;
      r += ch;
    } else if (ch === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
      r += '\n';
    } else if (ch === '/' && s[i + 1] === '*') {
      i = s.indexOf('*/', i + 2) + 1;
    } else r += ch;
  }
  return r;
}

export default defineConfig(({ mode }) => {
  const vars = varsDelEntorno(mode);
  return {
    plugins: [react(), tailwindcss()],
    define: {
      __WHATSAPP_CONTACTO__: JSON.stringify(vars.WHATSAPP_CONTACTO ?? ''),
      __SUSCRIPCION_URL__: JSON.stringify(vars.SUSCRIPCION_URL ?? ''),
      __URL_APP__: JSON.stringify(vars.URL_PUBLICA ?? ''),
      __URL_SITIO__: JSON.stringify(vars.URL_SITIO ?? ''),
      __TURNSTILE_SITEKEY__: JSON.stringify(vars.TURNSTILE_SITEKEY ?? ''),
    },
    server: {
      port: 5173,
      strictPort: true,
      // En desarrollo, /api va al Worker local (wrangler dev en el 8787).
      proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false } },
    },
    build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
  };
});
