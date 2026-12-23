// Ticket firmado (HMAC-SHA256) para consultar novedades del panel sin tocar la base.
// Solo permite saber cuándo hubo el último pedido pendiente del comercio: ningún dato de clientes.

export interface Ticket {
  comercioId: string;
  vence: number; // ms
}

const enc = new TextEncoder();

async function clave(secreto: string) {
  return crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const b64 = (bytes: Uint8Array) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
const desdeB64 = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

export async function firmarTicket(secreto: string, t: Ticket): Promise<string> {
  const cuerpo = b64(enc.encode(`${t.comercioId}.${t.vence}`));
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', await clave(secreto), enc.encode(cuerpo)));
  return `${cuerpo}.${b64(firma)}`;
}

export async function verificarTicket(secreto: string, ticket: string | undefined, ahora: number): Promise<Ticket | null> {
  if (!ticket || ticket.length > 300) return null;
  const [cuerpo, firma] = ticket.split('.');
  if (!cuerpo || !firma) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await clave(secreto), desdeB64(firma), enc.encode(cuerpo));
    if (!ok) return null;
    const [comercioId, vence] = new TextDecoder().decode(desdeB64(cuerpo)).split('.');
    const t = { comercioId: comercioId ?? '', vence: Number(vence) };
    if (!t.comercioId || !(t.vence > ahora)) return null;
    return t;
  } catch {
    return null;
  }
}
