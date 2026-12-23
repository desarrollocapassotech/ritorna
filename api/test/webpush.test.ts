import { describe, expect, it } from 'vitest';
import { aBase64url, cifrar, deBase64url, endpointValido, jwtVapid } from '../src/seguridad/webpush.ts';

// Ejemplo del RFC 8291, apéndice A.
const RFC = {
  mensaje: 'When I grow up, I want to be a watermelon',
  asPrivada: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublica: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPrivada: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  uaPublica: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  sal: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  resultado:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

function jwk(publica: string, privada?: string): JsonWebKey {
  const p = deBase64url(publica);
  return { kty: 'EC', crv: 'P-256', x: aBase64url(p.slice(1, 33)), y: aBase64url(p.slice(33)), ...(privada ? { d: privada } : {}), ext: true };
}

describe('Web Push', () => {
  it('cifra igual que el ejemplo del RFC 8291', async () => {
    const algoritmo = { name: 'ECDH', namedCurve: 'P-256' };
    const efimera = {
      privateKey: await crypto.subtle.importKey('jwk', jwk(RFC.asPublica, RFC.asPrivada), algoritmo, true, ['deriveBits']),
      publicKey: await crypto.subtle.importKey('raw', deBase64url(RFC.asPublica), algoritmo, true, []),
    };
    const r = await cifrar({ p256dh: RFC.uaPublica, auth: RFC.auth }, new TextEncoder().encode(RFC.mensaje), {
      efimera,
      sal: deBase64url(RFC.sal),
    });
    expect(aBase64url(r)).toBe(RFC.resultado);

    // Y el navegador, con su clave privada, lo descifra (lado receptor del RFC, hecho aparte)
    const uaPrivada = await crypto.subtle.importKey('jwk', jwk(RFC.uaPublica, RFC.uaPrivada), algoritmo, false, ['deriveBits']);
    const asPublica = await crypto.subtle.importKey('raw', r.slice(21, 86), algoritmo, false, []);
    const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asPublica }, uaPrivada, 256));
    const hk = async (sal: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: string | Uint8Array<ArrayBuffer>, n: number) =>
      new Uint8Array(
        await crypto.subtle.deriveBits(
          { name: 'HKDF', hash: 'SHA-256', salt: sal, info: typeof info === 'string' ? new TextEncoder().encode(info) : info },
          await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']),
          n * 8,
        ),
      );
    const info = new Uint8Array([...new TextEncoder().encode('WebPush: info\0'), ...deBase64url(RFC.uaPublica), ...r.slice(21, 86)]);
    const ikm = await hk(deBase64url(RFC.auth), ecdh, info, 32);
    const cek = await crypto.subtle.importKey('raw', await hk(r.slice(0, 16), ikm, 'Content-Encoding: aes128gcm\0', 16), 'AES-GCM', false, ['decrypt']);
    const nonce = await hk(r.slice(0, 16), ikm, 'Content-Encoding: nonce\0', 12);
    const plano = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, cek, r.slice(86)));
    expect(new TextDecoder().decode(plano.slice(0, -1))).toBe(RFC.mensaje);
    expect(plano.at(-1)).toBe(2);
  });

  it('firma el JWT de VAPID con ES256 y se verifica con la clave pública', async () => {
    const par = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const publica = aBase64url(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)));
    const privada = (await crypto.subtle.exportKey('jwk', par.privateKey)).d!;
    const jwt = await jwtVapid({ publica, privada }, 'https://fcm.googleapis.com', 'https://app.ejemplo.test', 1_000);
    const [h, c, s] = jwt.split('.');
    expect(JSON.parse(new TextDecoder().decode(deBase64url(h!)))).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(JSON.parse(new TextDecoder().decode(deBase64url(c!)))).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: 1_000 + 12 * 3600,
      sub: 'https://app.ejemplo.test',
    });
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, deBase64url(s!), new TextEncoder().encode(`${h}.${c}`));
    expect(ok).toBe(true);
  });

  it('solo acepta endpoints de servicios de push conocidos', () => {
    expect(endpointValido('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(endpointValido('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
    expect(endpointValido('https://web.push.apple.com/abc')).toBe(true);
    expect(endpointValido('https://wns2-par02p.notify.windows.com/w/?token=abc')).toBe(true);
    expect(endpointValido('http://fcm.googleapis.com/x')).toBe(false);
    expect(endpointValido('https://fcm.googleapis.com:8443/x')).toBe(false);
    expect(endpointValido('https://evil.test/googleapis.com')).toBe(false);
    expect(endpointValido('https://169.254.169.254/')).toBe(false);
  });
});
