// Web Push sin dependencias, con WebCrypto (disponible en Workers y en Node).
// - Cifrado del mensaje: RFC 8291 (aes128gcm, RFC 8188), un solo registro.
// - Identificación del servidor: VAPID (RFC 8292), JWT ES256.

const enc = new TextEncoder();

export function aBase64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function deBase64url(texto: string): Uint8Array<ArrayBuffer> {
  const b64 = texto.replaceAll('-', '+').replaceAll('_', '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function unir(...partes: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const r = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) {
    r.set(p, i);
    i += p.length;
  }
  return r;
}

/** HKDF (extract + expand) de WebCrypto. */
async function hkdf(sal: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, largo: number) {
  const clave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, clave, largo * 8));
}

/** Clave pública P-256 sin comprimir (65 bytes) → JWK. */
function jwkPublica(publica: Uint8Array): JsonWebKey {
  if (publica.length !== 65 || publica[0] !== 4) throw new Error('Clave pública P-256 inválida');
  return { kty: 'EC', crv: 'P-256', x: aBase64url(publica.slice(1, 33)), y: aBase64url(publica.slice(33, 65)), ext: true };
}

export interface Suscripcion {
  endpoint: string;
  p256dh: string; // clave pública del navegador, base64url
  auth: string; // secreto de autenticación del navegador, base64url
}

/**
 * Cifra el mensaje para una suscripción (RFC 8291). `efimera` y `sal` solo se pasan en los tests,
 * para reproducir el ejemplo del RFC; en uso normal se generan al azar en cada envío.
 */
export async function cifrar(
  sus: Pick<Suscripcion, 'p256dh' | 'auth'>,
  mensaje: Uint8Array<ArrayBuffer>,
  prueba?: { efimera: CryptoKeyPair; sal: Uint8Array<ArrayBuffer> },
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublica = deBase64url(sus.p256dh);
  const secretoAuth = deBase64url(sus.auth);
  const efimera =
    prueba?.efimera ?? ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair);
  const sal = prueba?.sal ?? crypto.getRandomValues(new Uint8Array(16));
  const asPublica = new Uint8Array(await crypto.subtle.exportKey('raw', efimera.publicKey));

  const clavePar = await crypto.subtle.importKey('jwk', jwkPublica(uaPublica), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: clavePar }, efimera.privateKey, 256));

  const ikm = await hkdf(secretoAuth, compartido, unir(enc.encode('WebPush: info\0'), uaPublica, asPublica), 32);
  const cek = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  // Un solo registro: el mensaje + el delimitador 0x02 de último registro, sin relleno.
  const clave = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, clave, unir(mensaje, new Uint8Array([2]))));

  // Encabezado aes128gcm: sal (16) | tamaño de registro (4) | largo del id (1) | id = clave pública efímera (65)
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return unir(sal, rs, new Uint8Array([asPublica.length]), asPublica, cifrado);
}

/** JWT ES256 de VAPID para el origen del servicio de push. Vale 12 horas. */
export async function jwtVapid(
  claves: { publica: string; privada: string },
  audiencia: string,
  contacto: string,
  ahoraSeg: number,
): Promise<string> {
  const jwk: JsonWebKey = { ...jwkPublica(deBase64url(claves.publica)), d: claves.privada };
  const firma = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const parte = (o: unknown) => aBase64url(enc.encode(JSON.stringify(o)));
  const sinFirmar = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: audiencia, exp: ahoraSeg + 12 * 3600, sub: contacto })}`;
  // WebCrypto devuelve la firma ECDSA como r||s (64 bytes), que es lo que pide JWS.
  const s = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, firma, enc.encode(sinFirmar)));
  return `${sinFirmar}.${aBase64url(s)}`;
}

/**
 * Solo se envía a servicios de push conocidos: el endpoint lo manda el navegador y el Worker
 * no tiene que poder pegarle a cualquier URL.
 */
const SERVICIOS = [/\.googleapis\.com$/, /\.mozilla\.com$/, /\.mozaws\.net$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];
export function endpointValido(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.port && SERVICIOS.some((r) => r.test(u.hostname));
  } catch {
    return false;
  }
}

export type ResultadoEnvio = 'enviado' | 'vencida' | 'error';

/** Envía un aviso. 'vencida' (404/410) quiere decir que hay que borrar la suscripción. */
export async function enviarPush(
  sus: Suscripcion,
  mensaje: unknown,
  vapid: { publica: string; privada: string; contacto: string },
  ahoraSeg: number,
): Promise<ResultadoEnvio> {
  if (!endpointValido(sus.endpoint)) return 'vencida';
  const cuerpo = await cifrar(sus, enc.encode(JSON.stringify(mensaje)));
  const jwt = await jwtVapid(vapid, new URL(sus.endpoint).origin, vapid.contacto, ahoraSeg);
  try {
    const r = await fetch(sus.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${vapid.publica}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(12 * 3600),
        Urgency: 'high',
      },
      body: cuerpo,
    });
    if (r.status === 404 || r.status === 410) return 'vencida';
    return r.ok ? 'enviado' : 'error';
  } catch {
    return 'error';
  }
}
