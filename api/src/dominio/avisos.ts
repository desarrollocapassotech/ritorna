import type { Db } from '../datos/db.ts';
import * as push from '../datos/push.ts';
import { enviarPush, type Suscripcion } from '../seguridad/webpush.ts';

export interface ClavesVapid {
  publica: string;
  privada: string;
  /** URL o mailto: de contacto para los servicios de push. */
  contacto: string;
}

export interface Aviso {
  titulo: string;
  cuerpo: string;
  /** Pantalla que se abre al tocar el aviso. */
  url: string;
}

/**
 * Manda el aviso a todos los dispositivos del comercio que lo activaron. Las suscripciones
 * que el servicio de push da por vencidas se borran. Nunca falla: es un extra del pedido.
 */
export async function avisarComercio(
  db: Db,
  vapid: ClavesVapid | null,
  comercioId: string,
  aviso: Aviso,
  ahora: Date,
  enviar: typeof enviarPush = enviarPush,
  sesionId?: string,
): Promise<number> {
  if (!vapid) return 0;
  const subs: Suscripcion[] = await push.activas(db, comercioId, ahora.toISOString(), sesionId);
  const res = await Promise.all(subs.map((s) => enviar(s, aviso, vapid, Math.floor(ahora.getTime() / 1000))));
  await push.borrarEndpoints(
    db,
    subs.filter((_, i) => res[i] === 'vencida').map((s) => s.endpoint),
  );
  return res.filter((r) => r === 'enviado').length;
}
