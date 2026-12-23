import type { Db } from '../datos/db.ts';
import type { Reloj } from '../dominio/reloj.ts';
import type { SesionActiva } from '../dominio/acceso.ts';

/** Límite de pedidos de Workers (binding "ratelimits"). Opcional: sin él no se limita. */
export interface Limitador {
  limit(opciones: { key: string }): Promise<{ success: boolean }>;
}

export interface Bindings {
  DATABASE_URL: string;
  URL_PUBLICA: string;
  ENTORNO: 'desarrollo' | 'prueba' | 'produccion';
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
