# Ritorna

**Que tus clientes vuelvan.** Tarjeta de fidelización digital multitenant para comercios: el cliente escanea un QR en el mostrador, pide un sello por visita, el comercio lo aprueba y al llegar a la meta gana un premio. Sirve para cualquier rubro cambiando solo la configuración.

Prioridades: que un comercio nunca vea datos de otro, costo fijo cero y que sea simple de usar en el mostrador.

## Estructura

```
shared/  Tipos, esquemas (zod/mini) y reglas de dominio puras. Nombre y slogan en src/marca.ts.
api/     Cloudflare Worker: Hono (src/http) → dominio (src/dominio) → datos con Drizzle (src/datos).
         También sirve el frontend estático (web/dist). Scripts de administración en scripts/.
web/     React + Vite + Tailwind. Las pantallas usan solo src/repos/ (nunca fetch directo).
docs/    Entornos y puesta en marcha.
```

- El dominio y el acceso a datos no dependen de Hono: se pueden mover a otro servidor sin reescribir reglas.
- Las reglas se validan en el backend. El frontend nunca decide sellos ni canjes.
- IDs UUID, instantes en UTC (`timestamptz`), días calculados en `America/Argentina/Buenos_Aires`.

## Rutas

| Ruta | Qué es |
| --- | --- |
| `/` | Home: nombre, slogan, cómo funciona y contacto por WhatsApp (`WHATSAPP_CONTACTO`) |
| `/c/:slug` | Tarjeta del cliente (registro, recuperación, sellos, premio) |
| `/entrar#token` | Acceso del comercio con link de un solo uso |
| `/admin` | Panel del comercio: pendientes, clientes, a quién escribirle, QR y ajustes |
| `/api/*` | API |

`/admin`, `/entrar`, `/c` y `/api` no se indexan (`robots.txt`, `X-Robots-Tag` y `<meta name="robots">`).

## Desarrollo

Requisitos: Node 22.18 o más nuevo y pnpm 10.

```bash
pnpm install
cp api/.dev.vars.ejemplo api/.dev.vars        # DATABASE_URL de la rama "desarrollo" de Neon
cp api/.env.ejemplo api/.env.desarrollo       # lo mismo, para los scripts
pnpm --filter @ritorna/api db:migrar          # crea las tablas
pnpm --filter @ritorna/api seed               # peluquería y lavadero de ejemplo; imprime los links
pnpm dev                                      # web en http://localhost:5173 y Worker en :8787
```

Tests: `pnpm test` (usan PGlite, un PostgreSQL en memoria: no hace falta base). Tipos: `pnpm typecheck`.
Medición de CPU de los endpoints principales: `pnpm --filter @ritorna/api medir`.

## Scripts de administración

Se corren contra el entorno de `ENTORNO` (por defecto `desarrollo`), con las variables de `api/.env.<entorno>`:

```bash
# Alta de comercio con su programa: imprime el primer link de acceso (vence en 24 h, un solo uso)
ENTORNO=prueba pnpm --filter @ritorna/api alta-comercio -- --slug peluqueria-x --nombre "Peluquería X" \
  --rubro "Peluquería" --color "#7c3aed" --meta 8 --premio "Un corte gratis" --dias 30 \
  --mensaje "Hola {nombre}! Hace {dias} días que no pasás por {comercio}."

ENTORNO=prueba pnpm --filter @ritorna/api nuevo-link -- --slug peluqueria-x       # link nuevo
ENTORNO=prueba pnpm --filter @ritorna/api cerrar-sesiones -- --slug peluqueria-x  # cierra todas las sesiones
ENTORNO=prueba pnpm --filter @ritorna/api seed                                    # bloqueado en producción
```

El slug no se puede cambiar desde el panel: rompería los QR ya impresos.

## Entornos y publicación

Ver [docs/entornos.md](docs/entornos.md).

## Dependencias

Las del stack pedido (React, Vite, Tailwind, React Router, qrcode.react, Hono, Drizzle, driver serverless de Neon, Zod, Vitest, Wrangler) más:

- `@electric-sql/pglite` (solo desarrollo): PostgreSQL en memoria para que los tests prueben el SQL real (índices únicos parciales, claves foráneas compuestas, canjes simultáneos) sin depender de una base en la nube.
- `drizzle-kit` (solo desarrollo): genera las migraciones SQL desde el esquema.
- `@cloudflare/workers-types` y `@types/node` (solo desarrollo): tipos.

Se usa `zod/mini` en lugar del Zod clásico: el Worker pasa de 1,3 MB a 314 KB.
