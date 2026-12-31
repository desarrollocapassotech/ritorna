// Arma al compilar el HTML de las páginas de la presentación (ver scripts/construir.mjs),
// así Google y la vista previa de WhatsApp leen el título, los pasos y las preguntas sin JavaScript.
import { renderToString } from 'react-dom/server';
import { StrictMode, type ReactNode } from 'react';
import { MARCA, PAGINAS_RUBRO, PROPUESTA } from '@ritorna/shared/web';
import { Home } from './paginas/Home.tsx';
import { Legales } from './paginas/Legales.tsx';
import { ProveedorToasts } from './componentes/toast.tsx';
import { LEGALES } from './utiles/sitio.ts';

export interface PaginaPrearmada {
  /** Archivo de salida dentro de dist (index.html, barberias.html, …). */
  archivo: string;
  /** Camino público ('/', '/barberias'). */
  camino: string;
  titulo: string;
  descripcion: string;
  /** null: no hay contenido (queda el HTML de la app y la pantalla de 404). */
  html: string | null;
}

const envolver = (n: ReactNode) =>
  renderToString(
    <StrictMode>
      <ProveedorToasts>{n}</ProveedorToasts>
    </StrictMode>,
  );

const DESCRIPCION = 'Tus clientes escanean un QR, suman sellos en el celular y vuelven por su premio. Sin app y sin tarjetas de cartón. 60 días gratis.';

export function paginas(): PaginaPrearmada[] {
  return [
    {
      archivo: 'index.html',
      camino: '/',
      titulo: `${MARCA.nombre} · ${PROPUESTA}`,
      descripcion: DESCRIPCION,
      html: envolver(<Home />),
    },
    ...PAGINAS_RUBRO.map((p) => ({
      archivo: `${p.camino}.html`,
      camino: `/${p.camino}`,
      titulo: `Tarjeta de sellos digital para ${p.para} · ${MARCA.nombre}`,
      descripcion: `Tarjeta de fidelización para ${p.para}: tus clientes suman sellos con un QR y vuelven por su ${p.premio.toLowerCase()}. Sin app. 60 días gratis.`,
      html: envolver(<Home pagina={p} />),
    })),
    ...(['terminos', 'privacidad'] as const).map((tipo) => ({
      archivo: `${tipo}.html`,
      camino: `/${tipo}`,
      titulo: `${tipo === 'terminos' ? 'Términos y condiciones' : 'Política de privacidad'} · ${MARCA.nombre}`,
      descripcion: DESCRIPCION,
      html: LEGALES[tipo].length ? envolver(<Legales tipo={tipo} />) : null,
    })),
  ];
}

/** Dominios del entorno compilado (para canonical, vista previa y sitemap). */
export const urls = () => ({ URL_SITIO: __URL_SITIO__, URL_APP: __URL_APP__ });
