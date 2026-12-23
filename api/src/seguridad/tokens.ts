// Tokens aleatorios de 32 bytes. En la base solo se guarda su hash SHA-256.

export function generarToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64url(bytes);
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function base64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Formato válido de un token emitido por generarToken (43 caracteres base64url). */
export function pareceToken(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[A-Za-z0-9_-]{43}$/.test(valor);
}

// Clave de rescate del comercio: 20 caracteres en base32 de Crockford (100 bits), fácil de copiar a mano.
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** "K7M2Q-9XH4T-..." (4 grupos de 5). Se muestra una sola vez; en la base va su hash. */
export function generarClaveRescate(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  const c = [...bytes].map((b) => CROCKFORD[b & 31]).join('');
  return c.match(/.{5}/g)!.join('-');
}

/** Normaliza lo que escribe la persona (minúsculas, espacios, O/I/L confundidas). Null si no tiene forma de clave. */
export function normalizarClaveRescate(valor: string): string | null {
  const c = valor
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{20}$/.test(c) ? c : null;
}
