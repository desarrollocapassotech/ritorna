// La presentación y la app viven en dominios distintos en producción (en desarrollo, en el mismo).
// Entre ellos se navega con links absolutos: la navegación interna del router no cambia de dominio.

/** Link a una pantalla de la app, por ejemplo urlApp('/alta'). */
export const urlApp = (camino: string) => `${__URL_APP__.replace(/\/$/, '')}${camino}`;

/** La home de presentación. */
export const urlSitio = () => (__URL_SITIO__ ? __URL_SITIO__.replace(/\/$/, '') + '/' : '/');

/** true si esta pestaña está en el dominio de la app y la presentación vive en otro. */
export const enDominioApp = () =>
  typeof window !== 'undefined' && !!__URL_SITIO__ && window.location.origin === new URL(__URL_APP__).origin;
