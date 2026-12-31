// Datos del sitio que define el dueño de Ritorna. Mientras una parte esté vacía, no se muestra:
// no se inventan precios, comercios, frases ni redes.

/** Precio mensual en pesos (por ejemplo 14900). null = no se muestra el monto. */
export const PRECIO_MENSUAL: number | null = null;

/** Quién está detrás (pie de la presentación). */
export const EMPRESA = { nombre: 'CapassoTech', ciudad: 'Paraná, Entre Ríos', url: 'https://capasso.tech' } as const;

/** Redes de Ritorna con contenido real. */
export const REDES: { red: 'instagram' | 'tiktok' | 'facebook'; url: string }[] = [];

/** Comercios que usan Ritorna y aceptaron aparecer. logo: archivo en web/public/comercios/. */
export const COMERCIOS: { nombre: string; rubro: string; logo?: string }[] = [];

/** Frases de dueños, con su permiso. foto: archivo en web/public/comercios/. */
export const TESTIMONIOS: { frase: string; nombre: string; comercio: string; foto?: string }[] = [];

/** Link a una tarjeta real de prueba (la app, /c/…) para escanear desde la home. Vacío = no se muestra. */
export const TARJETA_EJEMPLO = '';

/** Términos y privacidad: párrafos de cada página. Vacíos = sin links en el pie. */
export const LEGALES: { terminos: string[]; privacidad: string[] } = { terminos: [], privacidad: [] };

export const precioTexto = (p: number) => `$${p.toLocaleString('es-AR')}`;
