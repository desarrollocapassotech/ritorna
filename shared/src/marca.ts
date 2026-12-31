// Único lugar con el nombre y el slogan visibles de la marca.
// La URL pública NO va acá: sale de la variable de entorno URL_PUBLICA de cada entorno.
export const MARCA = {
  nombre: 'Ritorna',
  slogan: 'Que tus clientes vuelvan.',
  hechoCon: 'Hecho con Ritorna',
} as const;

/** Qué es Ritorna, en una línea: título de la home y de la vista previa al compartir. */
export const PROPUESTA = 'Tarjeta de sellos digital para comercios';

/** Páginas de la presentación por rubro (/barberias, …), cada una con su premio típico. */
export const PAGINAS_RUBRO = [
  { camino: 'barberias', para: 'barberías', rubro: 'Barbería', premio: 'Corte gratis', comercio: 'Barbería Don Juan' },
  { camino: 'peluquerias', para: 'peluquerías', rubro: 'Peluquería', premio: 'Brushing gratis', comercio: 'Peluquería Sol' },
  { camino: 'lavaderos-de-autos', para: 'lavaderos de autos', rubro: 'Lavadero de autos', premio: 'Lavado gratis', comercio: 'Lavadero El Puente' },
  { camino: 'centros-de-estetica', para: 'centros de estética', rubro: 'Centro de estética', premio: 'Limpieza facial gratis', comercio: 'Estética Luna' },
  { camino: 'unas', para: 'manicuría y uñas', rubro: 'Manicuría / uñas', premio: 'Esmaltado gratis', comercio: 'Sol Uñas' },
  { camino: 'peluquerias-caninas', para: 'peluquerías caninas', rubro: 'Peluquería canina', premio: 'Baño gratis', comercio: 'Peluquería canina Toby' },
] as const;

export type PaginaRubro = (typeof PAGINAS_RUBRO)[number];

/** Caminos que sirve el sitio de presentación (además de sus archivos). */
export const CAMINOS_SITIO = ['/', ...PAGINAS_RUBRO.map((p) => `/${p.camino}`), '/terminos', '/privacidad'] as const;

/** Comercio de ejemplo para probar una tarjeta real desde la home: sus pedidos de sello se aprueban solos. */
export const SLUG_EJEMPLO = 'ejemplo';
