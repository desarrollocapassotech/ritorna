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

## Cloudflare (lo hacés vos)

1. El dominio `ritorna.com.ar` tiene que estar en la cuenta de Cloudflare como zona activa.
2. `pnpm --filter @ritorna/api exec wrangler login`.
3. `pnpm --filter @ritorna/api exec wrangler secret put DATABASE_URL --env produccion` y pegar la cadena con pooling.
   `pnpm --filter @ritorna/api exec wrangler secret put SECRETO_PANEL --env produccion` y pegar un texto largo al azar (por ejemplo, la salida de `openssl rand -base64 32`).
4. Cargar el celular de contacto de la home en `env.produccion.vars.WHATSAPP_CONTACTO` (formato `549...`), si querés el botón.
5. `pnpm --filter @ritorna/api deploy:produccion`. La ruta con `custom_domain: true` crea el DNS y el certificado de `ritorna.com.ar`, y wrangler crea el namespace de KV `NOVEDADES` la primera vez.

Plan gratis de Workers: 100.000 solicitudes por día y 10 ms de CPU por solicitud. Solo `/api/*`, `/admin`, `/entrar` y `/c/*` pasan por el Worker (para agregar `X-Robots-Tag`); el resto se sirve como archivo estático. Los límites de pedidos usan el binding `ratelimits` de Workers, que cuenta por ubicación de Cloudflare y es aproximado.

## Primer comercio

Con `api/.env.produccion` (copiá `api/.env.ejemplo`, `ENTORNO=produccion`, la cadena de Neon y `URL_PUBLICA=https://ritorna.com.ar`):

```bash
ENTORNO=produccion pnpm --filter @ritorna/api alta-comercio -- --slug <slug> --nombre "<nombre>" --rubro "<rubro>" \
  --color "#7c3aed" --meta 8 --premio "<premio>" --dias 30
```

El link que imprime vence en 24 horas y sirve una sola vez. Al abrirlo, el botón "Entrar a mi panel" crea la sesión (90 días, se renueva con el uso). Desde Ajustes se suman otros dispositivos.
