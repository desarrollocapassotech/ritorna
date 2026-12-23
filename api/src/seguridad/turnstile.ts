// Cloudflare Turnstile: verificación del lado del servidor (siteverify). El token dura 5 minutos y sirve una vez.
const URL_VERIFICAR = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verificarTurnstile(secreto: string, token: string | undefined, ip: string | undefined): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const cuerpo = new URLSearchParams({ secret: secreto, response: token });
  if (ip) cuerpo.set('remoteip', ip);
  try {
    const r = await fetch(URL_VERIFICAR, { method: 'POST', body: cuerpo });
    const datos = (await r.json()) as { success?: boolean };
    return datos.success === true;
  } catch {
    return false;
  }
}
