# Entornos

Hay **una sola base de datos: producción**. No hay base ni Worker de prueba.

| Entorno | Dónde corre | Base | Comando |
| --- | --- | --- | --- |
| local | tu máquina (`pnpm dev`) | la que pongas en `api/.dev.vars` (ver abajo) | `pnpm dev` |
| produccion | `ritorna.com.ar` (presentación) y `app.ritorna.com.ar` (app) | proyecto `ritorna` de Neon, rama `produccion` | `pnpm --filter @ritorna/api deploy:produccion` |

Todo se configura en `api/wrangler.jsonc`: el nivel de arriba es el local y `env.produccion` el de producción, cada uno con sus variables (`ENTORNO`, `URL_PUBLICA`, `URL_SITIO`, `WHATSAPP_CONTACTO`, `TURNSTILE_SITEKEY`), sus límites de pedidos y su secreto `DATABASE_URL`. El frontend toma `WHATSAPP_CONTACTO` del mismo archivo al compilar (`vite build --mode produccion`). La URL pública nunca está escrita en el código: sale de `URL_PUBLICA`.

## Dominios

- `ritorna.com.ar` (`URL_SITIO`): solo la página de presentación. Cualquier otra ruta redirige (301) al mismo camino en la app.
- `app.ritorna.com.ar` (`URL_PUBLICA`): tarjetas de clientes (`/c/...`), panel (`/admin`), alta (`/alta`), entrada (`/entrar`) y la API. La raíz lleva al panel. Los QR y los links de acceso usan este dominio.
- `admin.ritorna.com.ar` (`URL_ADMIN`): admin de comercios del dueño de Ritorna (`/gestion` y `/api/gestion`), con contraseña propia (`ADMIN_CLAVE_HASH`). Fuera de ese host, `/gestion` no existe. Lista los comercios con sus métricas y días de prueba, muestra el detalle, genera links de entrada de un solo uso y suspende o reactiva.

Los tres dominios los atiende el mismo Worker (`routes` en `env.produccion`), que decide por el host. En local todo corre en `localhost:5173` (el admin, en `/gestion`).

## Neon (ya creado)

- Organización CapassoTech, proyecto `ritorna`, región AWS São Paulo (`sa-east-1`), PostgreSQL 17.
- Una sola rama, `produccion`, con la base `ritorna` y el rol `ritorna_owner`.
- Cómputo fijo en 0,25 CU (mínimo y máximo) y se duerme a los 5 minutos sin uso.
- Migración `0000_inicial.sql` aplicada (tabla `_migraciones`).
- La base tiene la tabla `_entorno` con el valor `produccion`: el seed se niega a correr sobre ella, aunque un entorno local apunte ahí por error.
- No agregar tareas programadas, monitores ni pings: mantendrían la base despierta.

### Cuánto cuesta y cómo se mantiene bajo

Plan Launch: USD 0,106 por CU-hora de cómputo despierto, USD 0,35 por GB-mes de almacenamiento, 500 GB de transferencia por proyecto incluidos, sin mínimo mensual. La base es de 0,25 CU, así que cada hora despierta cuesta USD 0,0265, y se duerme a los 5 minutos sin consultas (en Launch ese tiempo no se puede bajar).

Lo que más gasta es que algo consulte la base seguido, porque nunca llega a dormirse. Por eso:

- **El panel no consulta la base cada 15 s.** Pregunta a `/api/novedades`, que lee una marca en Workers KV (`NOVEDADES`) con un ticket firmado (`SECRETO_PANEL`, dura 12 horas). La marca se actualiza cuando un cliente pide un sello o recuperar su tarjeta. Solo cuando hay algo nuevo el panel pide la lista a la base. El botón "Actualizar" la pide al instante.
- **La tarjeta del cliente deja de consultar a los 10 minutos** de espera y muestra un botón "Actualizar".
- **Todo lo demás consulta la base solo cuando alguien hace algo** (escanear, pedir sello, aprobar, canjear, abrir una pantalla del panel).

### Qué puede despertar la base (y qué no)

Revisado contra el mismo arreglo de Vialto, Faktia y EFE:

- **Health check:** `/api/salud` responde sin tocar la base. Si se agrega un monitor, apuntarlo ahí o a `/` (estático), nunca a un endpoint de datos.
- **Tareas programadas:** el Worker no tiene crons (`triggers`). No agregar ninguno que consulte la base más seguido que cada hora.
- **Conexiones:** el driver HTTP de Neon abre una consulta por pedido; no hay pool ni keep-alive que la mantenga despierta.
- **Sondeos:** el panel sondea KV, no la base; sin ticket o sin KV en producción no sondea la base. La tarjeta del cliente sondea la base solo mientras espera una aprobación y como mucho 10 minutos.
- **Uso real:** cada vez que un cliente escanea, pide un sello o un comercio usa el panel, la base despierta y se vuelve a dormir 5 minutos después de la última consulta.

**No correr la app local contra producción salvo a propósito:** `pnpm dev`, los scripts o un cliente SQL abierto (DBeaver, psql, la consola de Neon) contra producción la despiertan y, si consultan seguido, no la dejan dormir. Cerrarlos al terminar. Verificación: en la consola de Neon, el cómputo de la rama `produccion` tiene que figurar "Idle" unos 5 minutos después del último uso.

Con KV la marca puede tardar hasta un minuto en verse si el cliente y el comercio entran por distintas ubicaciones de Cloudflare; en la misma ciudad suele ser al instante.

Límites del plan gratis de Workers que esto usa: KV permite 100.000 lecturas y 1.000 escrituras por día (un panel abierto 12 horas lee unas 2.900 veces; cada sello pedido escribe una vez), y cada sondeo cuenta como una de las 100.000 solicitudes diarias del Worker.

La organización está en el plan Launch (se cobra por uso), así que este proyecto no está dentro de las 100 CU-hora gratis del plan Free.

La cadena de conexión con pooling (host terminado en `-pooler`) se copia desde la consola de Neon: proyecto `ritorna` → Connect → rama `produccion`, base `ritorna`, "Connection pooling" activado.

Migraciones nuevas: `pnpm --filter @ritorna/api db:generar` y después `ENTORNO=produccion pnpm --filter @ritorna/api db:migrar` (con `api/.env.produccion`).

## Desarrollo local

- Los tests no usan Neon: corren con PGlite, un PostgreSQL en memoria (`pnpm test`).
- Para probar la app completa en local con `pnpm dev`, `api/.dev.vars` necesita una `DATABASE_URL`. No la apuntes a producción salvo a propósito: todo lo que hagas queda en los datos reales y la base se mantiene despierta mientras la uses. Si querés aislarlo, creá en Neon una rama temporal desde `produccion` (solo cuesta mientras se usa), borrá ahí la tabla `_entorno` para poder sembrar datos de ejemplo, y borrá la rama al terminar.

## Previa en workers.dev

Mientras el dominio propio no está activo, la app entera se puede publicar en `https://ritorna-previa.capassoelias.workers.dev` (entorno `previa` de `api/wrangler.jsonc`): Actions → Publicar → entorno `previa`. Usa la misma base y los mismos secretos que producción, y todo vive en un solo host: la presentación en `/`, la app y el admin en `/gestion`. Para que el alta funcione, ese hostname tiene que estar en el widget de Turnstile.

## Cloudflare: publicar

Se publica con el workflow **Publicar** de GitHub Actions (`.github/workflows/publicar.yml`), a mano y solo desde `main`. Corre los tests, compila la web, publica el Worker con `wrangler deploy --env produccion`, sube los secretos del Worker y comprueba que `https://app.ritorna.com.ar/api/salud` y `https://ritorna.com.ar/` respondan. La primera vez wrangler crea el namespace de KV `NOVEDADES` y los tres dominios (`ritorna.com.ar`, `app.` y `admin.`) con sus registros DNS y certificados.

Antes de la primera vez:

1. `ritorna.com.ar` tiene que ser una zona activa en la cuenta de Cloudflare, sin registros en `ritorna.com.ar`, `app.ritorna.com.ar` ni `admin.ritorna.com.ar` (los crea el deploy).
2. En Cloudflare, crear un token de API con la plantilla "Edit Cloudflare Workers", elegir la cuenta y la zona `ritorna.com.ar`, y sumarle el permiso Zone · DNS · Edit.
3. En GitHub, repo `ritorna` → Settings → Secrets and variables → Actions, cargar:
   - `CLOUDFLARE_API_TOKEN`: el token.
   - `CLOUDFLARE_ACCOUNT_ID`: el id de la cuenta (panel de Cloudflare, columna derecha de la zona o en Workers).
   - `DATABASE_URL`: la cadena con pooling de Neon (proyecto `ritorna` → Connect → rama `produccion`, base `ritorna`).
   - `SECRETO_PANEL`: un texto largo al azar, por ejemplo la salida de `openssl rand -base64 32`.
4. Para que los comercios se den de alta solos: en Cloudflare → Turnstile, crear un widget para `app.ritorna.com.ar` (sin `localhost`). Su sitekey va en `env.produccion.vars.TURNSTILE_SITEKEY` de `api/wrangler.jsonc` y su secreto en el secreto de GitHub `TURNSTILE_SECRETO`. Sin el secreto, `/alta` responde que no está disponible.
5. Avisos push del panel: correr `pnpm --filter @ritorna/api vapid` y cargar las dos líneas como secretos de GitHub `VAPID_PUBLICA` y `VAPID_PRIVADA`. Sin ellas el panel funciona igual, pero no manda avisos. No cambiarlas después: los dispositivos ya suscritos tendrían que volver a activar los avisos.
6. Admin de comercios (`admin.ritorna.com.ar`, en desarrollo `/gestion`): correr `pnpm --filter @ritorna/api clave-admin`, escribir la contraseña (mínimo 12 caracteres) y cargar el resultado como secreto de GitHub `ADMIN_CLAVE_HASH`. Para desarrollo va en `api/.dev.vars` entre comillas simples. Sin él, el admin responde que no está configurado. Cambiar la contraseña cierra las sesiones abiertas del admin.
7. Opcional: el celular de contacto de la home en `env.produccion.vars.WHATSAPP_CONTACTO` de `api/wrangler.jsonc` (formato `549...`).

También se puede publicar desde una máquina con `wrangler login`, `wrangler secret put DATABASE_URL --env produccion`, `wrangler secret put SECRETO_PANEL --env produccion` y `pnpm --filter @ritorna/api deploy:produccion`.

Plan gratis de Workers: 100.000 solicitudes por día y 10 ms de CPU por solicitud. Todo pasa por el Worker (decide por dominio y agrega `X-Robots-Tag`) salvo `/assets/*` y `/marca/*`, que se sirven directo como archivos estáticos. Los límites de pedidos usan el binding `ratelimits` de Workers, que cuenta por ubicación de Cloudflare y es aproximado.

## Primer comercio

Con `api/.env.produccion` (copiá `api/.env.ejemplo`, `ENTORNO=produccion`, la cadena de Neon y `URL_PUBLICA=https://app.ritorna.com.ar`). Los comercios ya pueden darse de alta solos en `/alta`; el script queda para casos especiales:

```bash
ENTORNO=produccion pnpm --filter @ritorna/api alta-comercio -- --slug <slug> --nombre "<nombre>" --rubro "<rubro>" \
  --color "#7c3aed" --meta 8 --premio "<premio>" --dias 30
```

El link que imprime vence en 24 horas y sirve una sola vez. Al abrirlo, el botón "Entrar a mi panel" crea la sesión (90 días, se renueva con el uso). Desde Ajustes se suman otros dispositivos.
