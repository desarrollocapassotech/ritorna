import type { Db } from '../datos/db.ts';
import type { Reloj } from '../dominio/reloj.ts';
import type { SesionActiva } from '../dominio/acceso.ts';

/** Límite de pedidos de Workers (binding "ratelimits"). Opcional: sin él no se limita. */
export interface Limitador {
  limit(opciones: { key: string }): Promise<{ success: boolean }>;
}

/** Lo que se usa de Workers KV. */
export interface Almacen {
  get(clave: string, opciones?: { cacheTtl?: number }): Promise<string | null>;
  put(clave: string, valor: string, opciones?: { expirationTtl?: number }): Promise<void>;
}

export interface Bindings {
  DATABASE_URL: string;
  /** Origen de la app (tarjetas, panel, alta). Con él se arman los links y se valida el Origin. */
  URL_PUBLICA: string;
  /** Origen de la página de presentación. Si está y es otro host, ahí solo se sirve la home. */
  URL_SITIO?: string;
  /** Origen del admin de comercios. Si está y es otro host, el admin solo se sirve ahí. */
  URL_ADMIN?: string;
  /** Hash PBKDF2 de la contraseña del admin de comercios (pnpm --filter @ritorna/api clave-admin). Sin él no hay admin. */
  ADMIN_CLAVE_HASH?: string;
  ENTORNO: 'desarrollo' | 'produccion';
  /** Secreto para firmar los tickets de novedades del panel. Sin él, el panel consulta la base. */
  SECRETO_PANEL?: string;
  /** Secreto de Cloudflare Turnstile para el alta de comercios. En producción, sin él no hay alta. */
  TURNSTILE_SECRETO?: string;
  /** Claves VAPID (base64url) para las notificaciones push del panel. Sin ellas no se envían. */
  VAPID_PUBLICA?: string;
  VAPID_PRIVADA?: string;
  NOVEDADES?: Almacen;
  ASSETS?: { fetch(req: Request | URL | string): Promise<Response> };
  LIMITE_LECTURA?: Limitador;
  LIMITE_ESCRITURA?: Limitador;
  LIMITE_ACCESO?: Limitador;
}

export interface Variables {
  db: Db;
  reloj: Reloj;
  sesion: SesionActiva;
}

export type Entorno = { Bindings: Bindings; Variables: Variables };
