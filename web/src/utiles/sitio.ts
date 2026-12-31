import { SLUG_EJEMPLO } from '@ritorna/shared/web';
import { urlApp } from './dominios.ts';

// Datos del sitio que define el dueño de Ritorna. Mientras una parte esté vacía, no se muestra:
// no se inventan precios, comercios, frases ni redes.

/** Precio mensual en pesos (por ejemplo 14900). null = no se muestra el monto. */
export const PRECIO_MENSUAL: number | null = 10_400;

/** Quién está detrás (pie de la presentación). */
export const EMPRESA = { nombre: 'CapassoTech', ciudad: 'Paraná, Entre Ríos', url: 'https://capasso.tech' } as const;

/** Redes de Ritorna con contenido real. */
export const REDES: { red: 'instagram' | 'tiktok' | 'facebook'; url: string }[] = [];

/** Comercios que usan Ritorna y aceptaron aparecer. logo: archivo en web/public/comercios/. */
export const COMERCIOS: { nombre: string; rubro: string; logo?: string }[] = [];

/** Frases de dueños, con su permiso. foto: archivo en web/public/comercios/. */
export const TESTIMONIOS: { frase: string; nombre: string; comercio: string; foto?: string }[] = [];

/** Link a una tarjeta real de prueba (la app, /c/…) para escanear desde la home. Vacío = no se muestra. */
export const TARJETA_EJEMPLO = urlApp(`/c/${SLUG_EJEMPLO}`);

/** Términos y privacidad: párrafos de cada página. Vacíos = sin links en el pie. */
export const LEGALES: { terminos: string[]; privacidad: string[] } = {
  terminos: [
    'Ritorna es una tarjeta de sellos digital para comercios, hecha por CapassoTech, de Paraná, Entre Ríos. Al crear una cuenta, el comercio acepta estos términos.',
    'Cuenta. El comercio da datos reales y cuida su contraseña. Lo que se haga con su cuenta es su responsabilidad.',
    'Prueba y precio. Los primeros 60 días desde el alta son gratis y no piden tarjeta. Para seguir, el comercio se suscribe por Mercado Pago a $10.400 por mes. Si cambia el precio, lo avisamos con al menos 30 días antes de que se aplique.',
    'Fin de la prueba y falta de pago. Si termina la prueba o falla el pago, el panel queda en pausa hasta que la suscripción esté al día. La tarjeta de sus clientes sigue funcionando.',
    'Cancelación. El comercio cancela cuando quiera desde su cuenta de Mercado Pago. No hay permanencia mínima ni devolución de meses ya pagados.',
    'Premios. El premio, la cantidad de sellos y su entrega los define y los cumple el comercio. Ritorna solo lleva la cuenta de los sellos que el comercio aprueba.',
    'Uso correcto. No se puede usar Ritorna para mandar mensajes que el cliente no aceptó, ni para nada ilegal o engañoso. Podemos suspender una cuenta que lo haga.',
    'Servicio. Hacemos lo posible para que Ritorna funcione siempre, pero puede haber cortes o errores. No respondemos por ventas o premios que el comercio deje de dar por esos cortes.',
    'Cambios. Podemos actualizar estos términos y lo avisamos en el panel. Se rigen por las leyes de la República Argentina y, ante un conflicto, por los tribunales de Paraná, Entre Ríos.',
  ],
  privacidad: [
    'Esta política explica qué datos guarda Ritorna y para qué. La aplicamos según la Ley 25.326 de Protección de Datos Personales.',
    'Del comercio: nombre, rubro, logo, colores, WhatsApp y contraseña (guardada cifrada, nadie puede leerla). Los usamos para darle el servicio y comunicarnos con él.',
    'De sus clientes: nombre, celular, si aceptan avisos por WhatsApp y sus visitas y premios. Los carga cada cliente al crear su tarjeta.',
    'Los datos de los clientes son del comercio. Ritorna los guarda por cuenta del comercio, solo para que funcione su tarjeta, y no los vende ni los pasa a otros.',
    'Para funcionar usamos proveedores: Cloudflare (servidores), Neon (base de datos) y Mercado Pago (cobro de la suscripción). Solo reciben lo necesario para su parte.',
    'Usamos una cookie para mantener abierta la sesión del panel y guardamos en el celular del cliente un código para reconocer su tarjeta. No usamos cookies de publicidad.',
    'El comercio puede borrar a un cliente desde su panel. Cualquier persona puede pedir ver, corregir o borrar sus datos escribiéndonos por WhatsApp.',
    'La Agencia de Acceso a la Información Pública, autoridad de aplicación de la Ley 25.326, atiende las denuncias por incumplimiento de las normas sobre protección de datos personales.',
  ],
};

export const precioTexto = (p: number) => `$${p.toLocaleString('es-AR')}`;
