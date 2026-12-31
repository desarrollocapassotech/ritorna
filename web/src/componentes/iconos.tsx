// Íconos propios (SVG en línea, trazo fino y redondeado): sin dependencias.
import type { ReactNode } from 'react';

const trazos = {
  check: <path d="M4 12.5l5 5L20 6.5" />,
  cruz: <path d="M6 6l12 12M18 6L6 18" />,
  ayuda: <path d="M12 21a9 9 0 1 0 0-18a9 9 0 1 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.6M12 17h.01" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  inicio: <path d="M3 10.5L12 3l9 7.5M5 9v12h14V9M10 21v-6h4v6" />,
  clientes: (
    <>
      <path d="M5 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0" />
      <path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 4.5a3.5 3.5 0 0 1 0 7M19 14.5a5 5 0 0 1 3 4.5v2" />
    </>
  ),
  mensaje: <path d="M3 4h18v13H9l-6 4z" />,
  qr: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h1M20 14h1" />,
  ajustes: <path d="M3 6h9M18 6h3M3 12h3M12 12h9M3 18h11M20 18h1M12 4h6v4h-6zM6 10h6v4H6zM14 16h6v4h-6z" />,
  refrescar: <path d="M20 12a8 8 0 1 1-2.4-5.7M20 3v6h-6" />,
  mas: <path d="M12 4v16M4 12h16" />,
  play: <path d="M7 4l13 8-13 8z" />,
  pausa: <path d="M7 4h3v16H7zM14 4h3v16h-3z" />,
  sonido: <path d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />,
  silencio: <path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6" />,
  campana: <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  premio: <path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8c-1-3-3-5-5-4s0 4 5 4zM12 8c1-3 3-5 5-4s0 4-5 4z" />,
  basura: <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />,
  imprimir: <path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z" />,
  descargar: <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />,
  celular: <path d="M6 2h12v20H6zM10 18h4" />,
  salir: <path d="M14 3h7v18h-7M10 7l-5 5 5 5M5 12h11" />,
  copiar: <path d="M8 8h13v13H8zM16 8V3H3v13h5" />,
  buscar: <path d="M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M15.5 15.5L21 21" />,
  reloj: <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 3" />,
  alerta: <path d="M12 3L2 21h20zM12 10v5M12 17.5v1" />,
  flecha: <path d="M4 12h16M14 6l6 6-6 6" />,
  tienda: <path d="M3 9l2-6h14l2 6M3 9h18v12H3zM9 21v-6h6v6" />,
  escanear: <path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M7 12h10" />,
  sello: <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" />,
  candado: <path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2" />,
  whatsapp: <path d="M3 21l1.6-4.7A9 9 0 1 1 7.7 19.4zM9 8.5c0 3.5 3 6.5 6.5 6.5l1-2-2.5-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2.5z" />,
  subir: <path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  ojo: <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0" />,
  ojoTachado: <path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  link: <path d="M10 14l4-4M9 7l2-2a4 4 0 0 1 6 6l-2 2M15 17l-2 2a4 4 0 0 1-6-6l2-2" />,
  instagram: <path d="M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M17 7h.01" />,
  tiktok: <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.5 2.5 4.5 5 4.5" />,
  facebook: <path d="M14 21v-8h3l.5-3.5H14V7.5c0-1 .5-1.5 1.5-1.5H18V3h-3c-2.5 0-4 1.5-4 4v2.5H8V13h3v8" />,
} satisfies Record<string, ReactNode>;

export type NombreIcono = keyof typeof trazos;

export function Icono({ nombre, className = 'h-5 w-5', titulo }: { nombre: NombreIcono; className?: string; titulo?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden={titulo ? undefined : true}
      role={titulo ? 'img' : undefined}
    >
      {titulo && <title>{titulo}</title>}
      {trazos[nombre]}
    </svg>
  );
}
