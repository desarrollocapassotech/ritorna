// Contratos de la API, compartidos entre /api y /web.

export interface ComercioPublico {
  slug: string;
  nombre: string;
  rubro: string;
  colorPrimario: string;
  colorSecundario: string | null;
  logoUrl: string | null;
  metaSellos: number;
  premio: string;
  premiosParciales: PremioParcial[];
}

/** Premio intermedio: al llegar a `sellos` visitas, una vez por tarjeta. */
export interface PremioParcial {
  sellos: number;
  premio: string;
}

export type EstadoHito = 'bloqueado' | 'disponible' | 'usado';

/** Un premio de la tarjeta con su estado para este cliente. `final` es el que reinicia la tarjeta. */
export interface Hito {
  sellos: number;
  premio: string;
  final: boolean;
  estado: EstadoHito;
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
      hitos: Hito[];
      visitaHoy: EstadoVisita | null;
    };

export interface SesionPanel {
  comercio: { slug: string; nombre: string; colorPrimario: string; colorSecundario: string | null; logoUrl: string | null };
  programa: { metaSellos: number; premio: string; premiosParciales: PremioParcial[] };
  urlPublica: string;
  /** WhatsApp con el que entra (549...), o null si todavía no cargó WhatsApp y contraseña. */
  acceso: { telefono: string } | null;
  /** Prueba gratis: hasta cuándo, y si ya está suscripto (entonces no se le muestra nada). */
  suscripcion: { pruebaHasta: string; suscripto: boolean };
  /** Suspendido: el panel muestra solo la pantalla para actualizar la suscripción. */
  suspendido: boolean;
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
  hitos: Hito[];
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
    colorSecundario: string | null;
    logoUrl: string | null;
  };
  programa: {
    metaSellos: number;
    premio: string;
    premiosParciales: PremioParcial[];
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

/** Admin de comercios (dominio URL_ADMIN): una fila por comercio. */
export interface ComercioGestion {
  id: string;
  slug: string;
  nombre: string;
  rubro: string;
  /** WhatsApp con el que entra (549...), o null si no cargó acceso. */
  telefono: string | null;
  activo: boolean;
  suscripto: boolean;
  /** Se dio de alta y todavía no se confirmó su suscripción. */
  pendiente: boolean;
  creadoEn: string;
  clientes: number;
  /** Visitas aprobadas en los últimos 30 días. */
  visitas30: number;
  canjes: number;
  /** Último uso del panel por cualquiera de sus dispositivos. */
  ultimoUso: string | null;
}

export interface ClienteGestion {
  nombre: string;
  finalTelefono: string;
  visitas: number;
  ultimaVisita: string | null;
  creadoEn: string;
}

export interface DetalleGestion {
  comercio: ComercioGestion;
  programa: { metaSellos: number; premio: string; premiosParciales: PremioParcial[]; diasParaRecordar: number };
  urlTarjeta: string;
  sesiones: SesionDispositivo[];
  clientes: ClienteGestion[];
}
