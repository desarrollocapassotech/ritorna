import { Icono } from './iconos.tsx';

const WHATSAPP = __WHATSAPP_CONTACTO__;

/** Link de WhatsApp de Ritorna con un mensaje ya escrito. Vacío si no hay número configurado. */
export const linkWhatsApp = (mensaje: string) => (WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}` : '');

/** Botón redondo de WhatsApp fijo abajo a la derecha. `arriba`: deja lugar a una barra de acción. */
export function WhatsAppFlotante({ mensaje, arriba = false }: { mensaje: string; arriba?: boolean }) {
  const href = linkWhatsApp(mensaje);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      className={`fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg shadow-black/20 transition hover:scale-105 active:scale-95 ${
        arriba ? 'bottom-[calc(6rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <Icono nombre="whatsapp" className="h-7 w-7" />
    </a>
  );
}
