# Sitio de presentación (ritorna.com.ar)

## Datos que se completan a mano

Todo en `web/src/utiles/sitio.ts`. Mientras un dato esté vacío, su parte no aparece en el sitio:

- `PRECIO_MENSUAL`: monto en pesos. Sale en la home, en el alta, en las preguntas y en el aviso de prueba del panel.
- `REDES`: Instagram, TikTok o Facebook (íconos en el pie).
- `COMERCIOS` y `TESTIMONIOS`: comercios reales y frases de dueños, con su permiso. Logos y fotos en `web/public/comercios/`.
- `TARJETA_EJEMPLO`: link a una tarjeta real de prueba; la home muestra su QR para escanear.
- `LEGALES`: párrafos de términos y de privacidad. Con texto, aparecen `/terminos` y `/privacidad` y sus links en el pie.

## Cómo se arma

`pnpm --filter @ritorna/web build --mode produccion` corre `web/scripts/construir.mjs`:

1. Compila la app (Vite).
2. Renderiza en el servidor la home y las páginas por rubro (`PAGINAS_RUBRO` en `shared/src/marca.ts`) y escribe `index.html`, `barberias.html`, … con el contenido, el título y la vista previa para WhatsApp (`/marca/compartir.jpg`).
3. Deja `app.html` (contenedor vacío) para todas las pantallas de la app, y `sitemap.xml`.

El navegador hidrata el HTML prearmado (`web/src/main.tsx`). `web/src/prerender.test.tsx` verifica que lo prearmado coincida con lo que dibuja el navegador.

El Worker sirve en el dominio del sitio solo los caminos de `CAMINOS_SITIO` y sus archivos; el resto redirige a la app.

## Alta y prueba gratis

El alta (`/alta`) crea la cuenta activa y entra directo al QR del panel. El panel avisa los días de prueba que quedan (Ajustes siempre, Inicio en las últimas dos semanas). Si termina la prueba sin estar marcado como suscripto en el admin, el panel queda en pausa con el link de Mercado Pago; las tarjetas de los clientes siguen funcionando.
