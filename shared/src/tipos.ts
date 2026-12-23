// Contratos de la API, compartidos entre /api y /web.

export interface ComercioPublico {
  slug: string;
  nombre: string;
  rubro: string;
  colorPrimario: string;
  logoUrl: string | null;
  metaSellos: number;
  premio: string;
}

export type EstadoDispositivo = 'pendiente' | 'activo' | 'rechazado';
export type EstadoVisita = 'pendiente' | 'aprobada' | 'rechazada';

export type RespuestaRegistro =
  | { estado: 'activo'; token: string }
  | { estado: 'pendiente'; token: string };

export type Tarjeta =
  | { estado: 'pendiente' }
  | { estado: 'rechazado' }
  | {
      estado: 'activo';
      nombre: string;
      aceptaMensajes: boolean;
      obtenidos: number;
      faltantes: number;
      metaSellos: number;
      premio: string;
      premioDisponible: boolean;
      visitaHoy: EstadoVisita | null;
    };

export interface SesionPanel {
  comercio: { slug: string; nombre: string; colorPrimario: string; logoUrl: string | null };
  programa: { metaSellos: number; premio: string };
  urlPublica: string;
}

export interface VisitaPendiente {
  id: string;
  clienteId: string;
  nombre: string;
  finalTelefono: string;
  creadaEn: string;
}

export interface DispositivoPendiente {
  id: string;
  clienteId: string;
  nombre: string;
  finalTelefono: string;
  creadoEn: string;
}

export interface Pendientes {
  visitas: VisitaPendiente[];
  dispositivos: DispositivoPendiente[];
}

/** Respuesta de /panel/pendientes: la lista, la marca de novedades y el ticket para sondear sin despertar la base. */
export interface PendientesPanel extends Pendientes {
  ultima: number;
  ticket: string;
}

export interface Novedades {
  ultima: number;
}

export interface Resumen {
  clientes: number;
  visitasMes: number;
  canjes: number;
}

export interface ClienteFila {
  id: string;
  nombre: string;
  telefono: string;
  aceptaMensajes: boolean;
  sellos: number;
  ultimaVisita: string | null;
  visitaHoy: EstadoVisita | null;
}

export interface Recordable {
  clienteId: string;
  nombre: string;
  telefono: string;
  ultimaVisita: string;
  dias: number;
  mensaje: string;
  link: string;
}

export interface Configuracion {
  comercio: {
    slug: string;
    nombre: string;
    rubro: string;
    colorPrimario: string;
    logoUrl: string | null;
  };
  programa: {
    metaSellos: number;
    premio: string;
    diasParaRecordar: number;
    mensajeRecordatorio: string;
  };
}

export interface SesionDispositivo {
  id: string;
  nombreDispositivo: string;
  creadaEn: string;
  ultimoUsoEn: string;
  esEsta: boolean;
}

export interface ErrorApi {
  error: string;
  mensaje: string;
}
