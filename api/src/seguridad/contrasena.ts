// Contraseñas del panel: PBKDF2-SHA256 con sal aleatoria, solo WebCrypto (sin dependencias).
// 20.000 iteraciones (~6 ms) para entrar en los 10 ms de CPU del plan gratis de Workers. El resto de la
// defensa contra adivinar es en línea: tope por IP y bloqueo tras 5 intentos. Las iteraciones quedan
// guardadas en cada hash, así que se pueden subir (hasta 100.000, el máximo de Workers) sin romper las viejas.

const ITERACIONES = 20_000;
const MAX_ITERACIONES = 100_000;
const PREFIJO = 'pbkdf2-sha256';

async function derivar(contrasena: string, sal: Uint8Array<ArrayBuffer>, iteraciones: number): Promise<Uint8Array> {
  const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(contrasena.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, clave, 256);
  return new Uint8Array(bits);
}

const aB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** "pbkdf2-sha256$100000$<sal>$<hash>" para guardar en la base. */
export async function hashContrasena(contrasena: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `${PREFIJO}$${ITERACIONES}$${aB64(sal)}$${aB64(await derivar(contrasena, sal, ITERACIONES))}`;
}

/** Compara en tiempo constante. Sin hash guardado igual hace el cálculo, para no delatar por demora si el teléfono existe. */
export async function verificarContrasena(contrasena: string, guardado: string | null): Promise<boolean> {
  const partes = guardado?.split('$');
  const valido = partes?.length === 4 && partes[0] === PREFIJO && Number(partes[1]) > 0 && Number(partes[1]) <= MAX_ITERACIONES;
  const sal = valido ? deB64(partes[2]!) : new Uint8Array(16);
  const esperado = valido ? deB64(partes[3]!) : new Uint8Array(32);
  const obtenido = await derivar(contrasena, sal, valido ? Number(partes[1]) : ITERACIONES);
  let dif = obtenido.length ^ esperado.length;
  for (let i = 0; i < obtenido.length; i++) dif |= obtenido[i]! ^ (esperado[i] ?? 0);
  return valido && dif === 0;
}
