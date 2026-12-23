import type { ErrorApi } from '@ritorna/shared/web';

// Única puerta de salida a la API. Las pantallas usan los repositorios, nunca fetch directo.

export const EVENTO_SUSPENDIDO = 'ritorna:suspendido';

export class ErrorHttp extends Error {
  readonly status: number;
  readonly codigo: string;
  constructor(status: number, codigo: string, mensaje: string) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

export async function pedir<T>(
  metodo: 'GET' | 'POST' | 'PUT' | 'DELETE',
  ruta: string,
  opciones: { cuerpo?: unknown; token?: string; ticket?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (opciones.cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (opciones.token) headers.Authorization = `Bearer ${opciones.token}`;
  if (opciones.ticket) headers['X-Ticket'] = opciones.ticket;
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method: metodo,
      headers,
      credentials: 'same-origin',
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
    });
  } catch {
    throw new ErrorHttp(0, 'sin_conexion', 'No hay conexión. Revisá internet y probá de nuevo.');
  }
  const datos = (await res.json().catch(() => null)) as T | ErrorApi | null;
  if (!res.ok) {
    const e = datos as ErrorApi | null;
    // Comercio suspendido: el panel lo escucha y deja solo la pantalla de suscripción.
    if (e?.error === 'suspendido') window.dispatchEvent(new Event(EVENTO_SUSPENDIDO));
    throw new ErrorHttp(res.status, e?.error ?? 'error', e?.mensaje ?? 'Algo salió mal. Probá de nuevo.');
  }
  return datos as T;
}

export function mensajeDeError(e: unknown): string {
  return e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.';
}
