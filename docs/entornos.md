# Entornos

| Entorno | Dónde corre | Base | Comando |
| --- | --- | --- | --- |
| desarrollo | local (`pnpm dev`) | rama `desarrollo` de Neon | `pnpm dev` |
| prueba | `ritorna-prueba.<subdominio>.workers.dev` | rama `prueba` de Neon | `pnpm --filter @ritorna/api deploy:prueba` |
| produccion | `ritorna.com.ar` | rama principal (`produccion`) de Neon | `pnpm --filter @ritorna/api deploy:produccion` |

Todo se configura en `api/wrangler.jsonc`: el nivel de arriba es desarrollo y `env.prueba` / `env.produccion` los otros dos. Cada entorno tiene sus propias variables (`ENTORNO`, `URL_PUBLICA`, `WHATSAPP_CONTACTO`), sus límites de pedidos y su secreto `DATABASE_URL`. El frontend toma `WHATSAPP_CONTACTO` del mismo archivo al compilar (`vite build --mode prueba`), así que hay un solo lugar para cada valor. La URL pública nunca está escrita en el código: sale de `URL_PUBLICA`.

## Neon

Un proyecto `ritorna` con tres ramas: `produccion` (la principal), `prueba` y `desarrollo`, las dos últimas creadas desde la principal.

1. Crear el proyecto (región `sa-east-1`, São Paulo, la más cercana) y renombrar la rama principal a `produccion`.
2. Crear las ramas `prueba` y `desarrollo`.
3. En cada cómputo: tamaño fijo 0,25 CU (mínimo y máximo 0,25) y "scale to zero" activado (en el plan gratis viene así: se duerme a los 5 minutos sin uso).
4. No agregar tareas programadas, monitores ni pings: cualquier consulta periódica mantendría la base despierta y gastaría las 100 CU-hora del mes, que se comparten entre las tres ramas. El panel solo consulta cada 15 s con la pestaña visible y baja a 60 s tras 10 minutos sin uso.
5. Copiar de cada rama la cadena de conexión **con pooling** (el host termina en `-pooler`).

Migrar cada base: `ENTORNO=<entorno> pnpm --filter @ritorna/api db:migrar` (con `api/.env.<entorno>`).

## Cloudflare

1. `pnpm --filter @ritorna/api exec wrangler login`.
2. Prueba: `pnpm --filter @ritorna/api exec wrangler secret put DATABASE_URL --env prueba` y pegar la cadena de la rama `prueba`.
3. `pnpm --filter @ritorna/api deploy:prueba`. La primera vez muestra la URL `https://ritorna-prueba.<subdominio>.workers.dev`: ponerla en `env.prueba.vars.URL_PUBLICA` de `api/wrangler.jsonc` y publicar de nuevo (el chequeo de `Origin` y los QR dependen de ese valor).
4. Producción: el dominio `ritorna.com.ar` tiene que estar en la cuenta de Cloudflare (zona activa). `wrangler secret put DATABASE_URL --env produccion` y `pnpm --filter @ritorna/api deploy:produccion`; la ruta con `custom_domain: true` crea el DNS y el certificado.

Plan gratis de Workers: 100.000 solicitudes por día y 10 ms de CPU por solicitud. Los archivos estáticos no cuentan como solicitudes del Worker; solo `/api/*`, `/admin`, `/entrar` y `/c/*` pasan por él (para agregar `X-Robots-Tag`). Los límites de pedidos usan el binding `ratelimits` de Workers, que cuenta por ubicación de Cloudflare y es aproximado.

## Primer comercio

```bash
ENTORNO=prueba pnpm --filter @ritorna/api alta-comercio -- --slug <slug> --nombre "<nombre>" --rubro "<rubro>" \
  --color "#7c3aed" --meta 8 --premio "<premio>" --dias 30
```

El link que imprime vence en 24 horas y sirve una sola vez. Al abrirlo, el botón "Entrar a mi panel" crea la sesión (90 días, se renueva con el uso). Desde Ajustes se suman otros dispositivos.
