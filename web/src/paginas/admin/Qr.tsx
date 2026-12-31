import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { MARCA } from '@ritorna/shared/web';
import { BarraAccion, Boton } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';
import { useAvisar } from '../../componentes/toast.tsx';
import { usePanel } from './contexto.ts';

// La imagen descargada: 1080 × 1350 (4:5), buena para imprimir o mandar por WhatsApp.
const ANCHO = 1080;
const ALTO = 1350;
const LADO_QR = 820;

export function Qr() {
  const { sesion } = usePanel();
  const avisar = useAvisar();
  const contenedor = useRef<HTMLDivElement>(null);
  const qrAlta = useRef<HTMLCanvasElement>(null);
  const [generando, setGenerando] = useState(false);
  const url = `${sesion.urlPublica.replace(/\/$/, '')}/c/${sesion.comercio.slug}`;
  // Recién creada la cuenta: una línea para arrancar.
  const bienvenida = (useLocation().state as { bienvenida?: boolean } | null)?.bienvenida === true;

  async function descargar() {
    setGenerando(true);
    try {
      const estilo = getComputedStyle(contenedor.current ?? document.documentElement);
      const marca = estilo.getPropertyValue('--marca').trim() || '#1c1917';
      const marcaTexto = estilo.getPropertyValue('--marca-texto').trim() || '#ffffff';
      const blob = await armarImagen({
        nombre: sesion.comercio.nombre,
        logoUrl: sesion.comercio.logoUrl,
        qr: qrAlta.current,
        marca,
        marcaTexto,
      });
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(blob);
      enlace.download = `qr-${sesion.comercio.slug}.png`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
    } catch {
      avisar('No se pudo armar la imagen. Probá de nuevo.', 'error');
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div ref={contenedor} className="space-y-4 pb-24">
      {bienvenida && (
        <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200 ring-inset">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Icono nombre="check" className="h-5 w-5" />
          </span>
          <p className="min-w-0 flex-1 text-sm">
            <b className="block">¡Tu tarjeta ya funciona!</b>
            Que un cliente escanee este QR y pida su primer sello.
          </p>
          <Link to="/admin" className="shrink-0 text-sm font-semibold underline">
            Ver pedidos
          </Link>
        </div>
      )}
      <p className="flex items-center gap-1.5 truncate text-xs text-stone-500">
        <Icono nombre="link" className="h-3.5 w-3.5" />
        <span className="truncate font-mono">{url}</span>
      </p>
      <div className="mx-auto max-w-sm rounded-3xl bg-white p-5 shadow-xl ring-1 ring-black/5">
        <QRCodeSVG value={url} size={512} level="M" marginSize={1} className="h-auto w-full" />
      </div>
      {/* QR en alta resolución, oculto, para armar la imagen. */}
      <QRCodeCanvas ref={qrAlta} value={url} size={LADO_QR} level="M" marginSize={2} className="hidden" />
      <BarraAccion>
        <Boton grande icono="descargar" className="w-full" disabled={generando} onClick={() => void descargar()}>
          {generando ? 'Armando la imagen…' : 'Descargar imagen'}
        </Boton>
      </BarraAccion>
    </div>
  );
}

async function armarImagen(d: {
  nombre: string;
  logoUrl: string | null;
  qr: HTMLCanvasElement | null;
  marca: string;
  marcaTexto: string;
}): Promise<Blob> {
  if (!d.qr) throw new Error('Sin QR');
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO;
  lienzo.height = ALTO;
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('Sin canvas');
  const fuente = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ANCHO, ALTO);

  // Franja superior con el color, el logo (si hay) y el nombre del comercio.
  const altoFranja = 260;
  ctx.fillStyle = d.marca;
  ctx.fillRect(0, 0, ANCHO, altoFranja);
  const logo = d.logoUrl ? await cargarImagen(d.logoUrl) : null;
  const ladoLogo = 150;
  ctx.font = `bold ${tamanoNombre(ctx, d.nombre, fuente, logo ? ANCHO - 120 - ladoLogo - 40 : ANCHO - 120)}px ${fuente}`;
  const anchoNombre = ctx.measureText(d.nombre).width;
  const anchoTotal = (logo ? ladoLogo + 40 : 0) + anchoNombre;
  let x = (ANCHO - anchoTotal) / 2;
  if (logo) {
    const y = (altoFranja - ladoLogo) / 2;
    ctx.save();
    redondeado(ctx, x, y, ladoLogo, ladoLogo, 32);
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, ladoLogo, ladoLogo);
    cubrir(ctx, logo, x, y, ladoLogo, ladoLogo);
    ctx.restore();
    x += ladoLogo + 40;
  }
  ctx.fillStyle = d.marcaTexto;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(d.nombre, x, altoFranja / 2 + 4);

  // QR grande, centrado.
  const yQr = altoFranja + 60;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(d.qr, (ANCHO - LADO_QR) / 2, yQr, LADO_QR, LADO_QR);

  // Leyenda y firma.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1c1917';
  ctx.font = `bold 56px ${fuente}`;
  ctx.fillText('Escaneá y sumá tu sello', ANCHO / 2, yQr + LADO_QR + 70);
  ctx.fillStyle = '#a8a29e';
  ctx.font = `28px ${fuente}`;
  ctx.fillText(MARCA.hechoCon, ANCHO / 2, ALTO - 40);

  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error('Sin imagen'))), 'image/png'));
}

/** Achica la letra del nombre hasta que entre en el ancho disponible. */
function tamanoNombre(ctx: CanvasRenderingContext2D, texto: string, fuente: string, ancho: number): number {
  for (let t = 88; t > 36; t -= 4) {
    ctx.font = `bold ${t}px ${fuente}`;
    if (ctx.measureText(texto).width <= ancho) return t;
  }
  return 36;
}

function cargarImagen(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/** Dibuja la imagen cubriendo el cuadro, sin deformarla. */
function cubrir(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const escala = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * escala;
  const ih = img.naturalHeight * escala;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}

function redondeado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
