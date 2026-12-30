import { panelRepo } from '../repos/panel.ts';

// Avisos push del panel (por dispositivo). El navegador guarda la suscripción; la API la asocia a la sesión.

export type EstadoPush = 'no_soportado' | 'instalar' | 'bloqueado' | 'inactivo' | 'activo';

const esIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const instalada = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

function soportado() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function registro() {
  return navigator.serviceWorker.register('/sw.js', { scope: '/' });
}

export async function estadoPush(): Promise<EstadoPush> {
  // En iPhone los avisos solo andan con el panel agregado a la pantalla de inicio.
  if (esIos() && !instalada()) return 'instalar';
  if (!soportado()) return 'no_soportado';
  if (Notification.permission === 'denied') return 'bloqueado';
  const r = await navigator.serviceWorker.getRegistration('/');
  const s = await r?.pushManager.getSubscription();
  return s && Notification.permission === 'granted' ? 'activo' : 'inactivo';
}

function claveABytes(b64: string): Uint8Array<ArrayBuffer> {
  const t = b64.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

/** Pide permiso, suscribe este navegador y lo registra en la API. Devuelve el estado final. */
export async function activarPush(): Promise<EstadoPush> {
  const { clave } = await panelRepo.pushClave();
  if (!clave) throw new Error('Los avisos todavía no están configurados');
  if ((await Notification.requestPermission()) !== 'granted') return Notification.permission === 'denied' ? 'bloqueado' : 'inactivo';
  const r = await registro();
  await navigator.serviceWorker.ready;
  let s = await r.pushManager.getSubscription();
  // Si la suscripción se hizo con otra clave (por ejemplo, después de rotarla), se rehace.
  const actual = s?.options.applicationServerKey;
  if (s && actual && btoa(String.fromCharCode(...new Uint8Array(actual))) !== btoa(String.fromCharCode(...claveABytes(clave)))) {
    await s.unsubscribe();
    s = null;
  }
  s ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveABytes(clave) });
  const json = s.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await panelRepo.pushAlta({ endpoint: json.endpoint, keys: json.keys });
  return 'activo';
}

/**
 * Vuelve a asociar la suscripción de este navegador a la sesión actual. Hace falta porque al entrar de nuevo
 * la sesión anterior se cierra, el navegador sigue suscripto y la API dejaría de mandarle avisos.
 */
export async function sincronizarPush(): Promise<boolean> {
  if (!soportado() || Notification.permission !== 'granted') return false;
  const r = await navigator.serviceWorker.getRegistration('/');
  const s = await r?.pushManager.getSubscription();
  if (!s) return false;
  const json = s.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await panelRepo.pushAlta({ endpoint: json.endpoint, keys: json.keys });
  return true;
}

export async function desactivarPush(): Promise<void> {
  const r = await navigator.serviceWorker.getRegistration('/');
  const s = await r?.pushManager.getSubscription();
  if (!s) return;
  await panelRepo.pushBaja(s.endpoint);
  await s.unsubscribe();
}

/** El service worker avisa cuando llega un push con el panel abierto. */
export function alRecibirNovedad(fn: () => void): () => void {
  if (!('serviceWorker' in navigator)) return () => {};
  const h = (e: MessageEvent) => (e.data as { tipo?: string } | null)?.tipo === 'novedad' && fn();
  navigator.serviceWorker.addEventListener('message', h);
  return () => navigator.serviceWorker.removeEventListener('message', h);
}
