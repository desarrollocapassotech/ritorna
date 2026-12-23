// Genera un par de claves VAPID para las notificaciones push (una vez por entorno).
// pnpm --filter @ritorna/api vapid
// La pública va en VAPID_PUBLICA y la privada en VAPID_PRIVADA (secretos: .dev.vars o GitHub). No las subas al repo.
const par = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const crudo = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');
const d = (await crypto.subtle.exportKey('jwk', par.privateKey)).d!;
console.log(`VAPID_PUBLICA=${b64(crudo)}\nVAPID_PRIVADA=${d}`);

export {};
