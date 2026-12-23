# Entornos

Hay **una sola base de datos: producción**. No hay base ni Worker de prueba.

| Entorno | Dónde corre | Base | Comando |
| --- | --- | --- | --- |
| local | tu máquina (`pnpm dev`) | la que pongas en `api/.dev.vars` (ver abajo) | `pnpm dev` |
| produccion | `ritorna.com.ar` | proyecto `ritorna` de Neon, rama `produccion` | `pnpm --filter @ritorna/api deploy:produccion` |

Todo se configura en `api/wrangler.jsonc`: el nivel de arriba es el local y `env.produccion` el de producción, cada uno con sus variables (`ENTORNO`, `URL_PUBLICA`, `WHATSAPP_CONTACTO`), sus límites de pedidos y su secreto `DATABASE_URL`. El frontend toma `WHATSAPP_CONTACTO` del mismo archivo al compilar (`vite build --mode produccion`). La URL pública nunca está escrita en el código: sale de `URL_PUBLICA`.

## Neon (ya creado)

- Organización CapassoTech, proyecto `ritorna`, región AWS São Paulo (`sa-east-1`), PostgreSQL 17.
- Una sola rama, `produccion`, con la base `ritorna` y el rol `ritorna_owner`.
- Cómputo fijo en 0,25 CU (mínimo y máximo) y se duerme a los 5 minutos sin uso.
- Migración `0000_inicial.sql` aplicada (tabla `_migraciones`).
- La base tiene la tabla `_entorno` con el valor `produccion`: el seed se niega a correr sobre ella, aunque un entorno local apunte ahí por error.
- No agregar tareas programadas, monitores ni pings: mantendrían la base despierta. El panel solo consulta cada 15 s con la pestaña visible y baja a 60 s tras 10 minutos sin uso.

La organización está en el plan Launch (se cobra por uso), así que este proyecto no está dentro de las 100 CU-hora gratis del plan Free.

La cadena de conexión con pooling (host terminado en `-pooler`) se copia desde la consola de Neon: proyecto `ritorna` → Connect → rama `produccion`, base `ritorna`, "Connection pooling" activado.

Migraciones nuevas: `pnpm --filter @ritorna/api db:generar` y después `ENTORNO=produccion pnpm --filter @ritorna/api db:migrar` (con `api/.env.produccion`).

## Desarrollo local

- Los tests no usan Neon: corren con PGlite, un PostgreSQL en memoria (`pnpm test`).
- Para probar la app completa en local con `pnpm dev`, `api/.dev.vars` necesita una `DATABASE_URL`. Si apunta a producción, todo lo que hagas queda en los datos reales. Si querés aislarlo, creá en Neon una rama temporal desde `produccion` (solo cuesta mientras se usa), borrá ahí la tabla `_entorno` para poder sembrar datos de ejemplo, y borrá la rama al terminar.

## Cloudflare (lo hacés vos)

1. El dominio `ritorna.com.ar` tiene que estar en la cuenta de Cloudflare como zona activa.
2. `pnpm --filter @ritorna/api exec wrangler login`.
3. `pnpm --filter @ritorna/api exec wrangler secret put DATABASE_URL --env produccion` y pegar la cadena con pooling.
4. Cargar el celular de contacto de la home en `env.produccion.vars.WHATSAPP_CONTACTO` (formato `549...`), si querés el botón.
5. `pnpm --filter @ritorna/api deploy:produccion`. La ruta con `custom_domain: true` crea el DNS y el certificado de `ritorna.com.ar`.

Plan gratis de Workers: 100.000 solicitudes por día y 10 ms de CPU por solicitud. Solo `/api/*`, `/admin`, `/entrar` y `/c/*` pasan por el Worker (para agregar `X-Robots-Tag`); el resto se sirve como archivo estático. Los límites de pedidos usan el binding `ratelimits` de Workers, que cuenta por ubicación de Cloudflare y es aproximado.

## Primer comercio

Con `api/.env.produccion` (copiá `api/.env.ejemplo`, `ENTORNO=produccion`, la cadena de Neon y `URL_PUBLICA=https://ritorna.com.ar`):

```bash
ENTORNO=produccion pnpm --filter @ritorna/api alta-comercio -- --slug <slug> --nombre "<nombre>" --rubro "<rubro>" \
  --color "#7c3aed" --meta 8 --premio "<premio>" --dias 30
```

El link que imprime vence en 24 horas y sirve una sola vez. Al abrirlo, el botón "Entrar a mi panel" crea la sesión (90 días, se renueva con el uso). Desde Ajustes se suman otros dispositivos.
