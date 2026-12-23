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
  URL_PUBLICA: string;
  ENTORNO: 'desarrollo' | 'produccion';
  /** Secreto para firmar los tickets de novedades del panel. Sin él, el panel consulta la base. */
  SECRETO_PANEL?: string;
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
