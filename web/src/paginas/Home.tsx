import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { DIAS_PRUEBA, MARCA } from '@ritorna/shared/web';
import { Icono, type NombreIcono } from '../componentes/iconos.tsx';
import { LogoRitorna } from '../componentes/ui.tsx';
import { enDominioApp, urlApp } from '../utiles/dominios.ts';
import { RUBROS } from '../utiles/rubros.ts';

// Presentación: poco texto, muy visual y pensada primero para el celular.
// Animaciones solo con CSS (index.css); con "reducir movimiento" quedan quietas.

const META = 8;
const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Home() {
  // En el dominio de la app no hay presentación: la raíz es el panel.
  if (enDominioApp()) return <Navigate to="/admin" replace />;
  const whatsapp = __WHATSAPP_CONTACTO__;
  const contacto = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`¡Hola! Quiero saber más sobre ${MARCA.nombre}.`)}` : '';

  return (
    <div className="sin-movimiento-reducido overflow-x-clip bg-crema text-cafe">
      <Encabezado />
      <Portada />
      <ComoFunciona />
      <Rubros />
      <Ventajas />
      <Preguntas />
      <Final contacto={contacto} />
      <footer className="flex items-center justify-center gap-2 bg-cafe pb-10 text-sm text-white/50">
        <LogoRitorna variante="r" className="h-4 opacity-70" />
        {MARCA.nombre} · {MARCA.slogan}
      </footer>
    </div>
  );
}

/* ---------------- Encabezado ---------------- */

function Encabezado() {
  const [conFondo, setConFondo] = useState(false);
  useEffect(() => {
    const alMover = () => setConFondo(window.scrollY > 12);
    alMover();
    window.addEventListener('scroll', alMover, { passive: true });
    return () => window.removeEventListener('scroll', alMover);
  }, []);
  return (
    <header
      className={`fixed inset-x-0 top-0 z-30 transition-all duration-300 ${conFondo ? 'bg-crema/85 shadow-sm shadow-black/5 backdrop-blur-md' : ''}`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <LogoRitorna className="h-7" />
        <a
          href={urlApp('/entrar')}
          className="rounded-full bg-white/80 px-4 py-2 text-sm font-semibold shadow-sm ring-1 ring-black/5 transition hover:bg-white"
        >
          Entrar
        </a>
      </div>
    </header>
  );
}

/* ---------------- Portada ---------------- */

function Portada() {
  const palabras = MARCA.slogan.split(' ');
  return (
    <section className="relative isolate px-5 pt-24 pb-16 sm:pt-32 lg:pb-24">
      <Manchas />
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div className="text-center lg:text-left">
          <h1 className="text-[2.75rem] leading-[1.05] font-extrabold tracking-tight sm:text-7xl">
            {palabras.map((p, i) => (
              <span key={i} className="inline-block animate-[subir_0.8s_cubic-bezier(0.2,0.8,0.2,1)_both]" style={{ animationDelay: `${i * 0.12}s` }}>
                {i === palabras.length - 1 ? <span className="text-ladrillo">{p}</span> : p}
                {i < palabras.length - 1 && '\u00a0'}
              </span>
            ))}
          </h1>
          <p className="mx-auto mt-5 max-w-md animate-[subir_0.8s_0.5s_both] text-lg text-cafe/70 sm:text-xl lg:mx-0">
            La tarjeta de sellos, ahora en el celular. <span className="whitespace-nowrap">Sin apps. Sin papel.</span>
          </p>
          <div className="mt-8 flex animate-[subir_0.8s_0.65s_both] flex-col items-center gap-3 lg:items-start">
            <BotonPrincipal />
            <p className="flex items-center gap-1.5 text-sm text-cafe/60">
              <Icono nombre="check" className="h-4 w-4 text-ladrillo" />
              {DIAS_PRUEBA} días gratis · listo en 2 minutos
            </p>
          </div>
        </div>
        <div className="animate-[subir_1s_0.3s_both]">
          <Telefono />
        </div>
      </div>
    </section>
  );
}

function Manchas() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-24 -right-20 h-80 w-80 animate-[mancha_18s_ease-in-out_infinite] rounded-full bg-ladrillo/25 blur-3xl" />
      <div className="absolute top-1/2 -left-24 h-72 w-72 animate-[mancha_22s_ease-in-out_infinite_reverse] rounded-full bg-amber-300/30 blur-3xl" />
      <div className="absolute right-1/3 bottom-0 h-56 w-56 animate-[mancha_26s_ease-in-out_infinite] rounded-full bg-orange-200/40 blur-3xl" />
    </div>
  );
}

function BotonPrincipal({ claro = false }: { claro?: boolean }) {
  return (
    <a
      href={urlApp('/alta')}
      className={`group relative inline-flex min-h-14 items-center gap-3 overflow-hidden rounded-2xl px-7 text-lg font-bold shadow-xl transition hover:-translate-y-0.5 active:scale-[0.98] ${
        claro ? 'bg-white text-cafe shadow-black/20' : 'bg-ladrillo-oscuro text-white shadow-ladrillo/30'
      }`}
    >
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 w-1/3 animate-[brillo_3.2s_ease-in-out_infinite] ${claro ? 'bg-ladrillo/10' : 'bg-white/25'}`}
      />
      Crear mi tarjeta gratis
      <Icono nombre="flecha" className="h-5 w-5 transition group-hover:translate-x-1" />
    </a>
  );
}

/** Celular con una tarjeta de ejemplo que se va llenando de sellos, en bucle. */
function Telefono() {
  const [sellos, setSellos] = useState(() => (reducirMovimiento() ? META : 0));
  useEffect(() => {
    if (reducirMovimiento()) return;
    let n = 0;
    const id = window.setInterval(() => {
      n = n >= META + 3 ? 0 : n + 1; // tres pasos de pausa con el premio a la vista
      setSellos(Math.min(n, META));
    }, 700);
    return () => window.clearInterval(id);
  }, []);
  const completa = sellos >= META;

  return (
    <div className="relative mx-auto w-[17.5rem] sm:w-[19rem]">
      {/* Avisos que flotan alrededor */}
      <Burbuja className="-top-4 -left-10 sm:-left-16" retraso="0s" icono="sello" texto="+1 sello" />
      <Burbuja className="top-24 -right-10 sm:-right-14" retraso="1.5s" icono="whatsapp" texto="¡Te extrañamos!" />

      <div className="animate-[flotar_6s_ease-in-out_infinite] rounded-[2.75rem] bg-cafe p-2.5 shadow-2xl shadow-cafe/40">
        <div className="relative overflow-hidden rounded-[2.2rem] bg-stone-50">
          <div className="absolute top-2 left-1/2 h-5 w-24 -translate-x-1/2 rounded-full bg-cafe" />
          <div className="bg-gradient-to-br from-ladrillo to-ladrillo-oscuro px-5 pt-12 pb-6 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 text-lg font-black">DJ</span>
              <div>
                <p className="text-xs text-white/75">Barbería</p>
                <p className="font-bold">Don Juan</p>
              </div>
            </div>
            <p className="mt-5 text-sm text-white/80">Hola, Ana</p>
            <p className="text-2xl font-extrabold tabular-nums">
              {sellos} <span className="text-base font-semibold text-white/70">de {META} sellos</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${(sellos / META) * 100}%` }} />
            </div>
          </div>
          <div className="px-5 py-5">
            <div className="grid grid-cols-4 gap-2.5">
              {Array.from({ length: META }, (_, i) => (
                <div key={i} className="flex aspect-square items-center justify-center rounded-full border-2 border-dashed border-stone-300">
                  {i < sellos ? (
                    <span className="flex h-full w-full animate-[sellar_0.45s_cubic-bezier(0.2,0.8,0.2,1)_both] items-center justify-center rounded-full bg-ladrillo text-white shadow-md shadow-ladrillo/30">
                      <Icono nombre={i === META - 1 ? 'premio' : 'sello'} className="h-5 w-5" />
                    </span>
                  ) : i === META - 1 ? (
                    <Icono nombre="premio" className="h-5 w-5 text-stone-300" />
                  ) : null}
                </div>
              ))}
            </div>
            <div
              className={`mt-5 flex items-center gap-3 rounded-2xl p-3 transition-all duration-500 ${
                completa ? 'scale-100 bg-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'scale-95 bg-stone-100 text-stone-500'
              }`}
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${completa ? 'animate-[sacudir_1.6s_ease-in-out_infinite] bg-white/25' : 'bg-white'}`}>
                <Icono nombre="premio" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">{completa ? '¡Corte gratis!' : 'Corte gratis'}</p>
                <p className="text-xs opacity-80">{completa ? 'Mostralo en el local' : `Te faltan ${META - sellos}`}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Burbuja({ className, retraso, icono, texto }: { className: string; retraso: string; icono: NombreIcono; texto: string }) {
  return (
    <div
      aria-hidden
      className={`absolute z-10 flex animate-[flotar_4s_ease-in-out_infinite] items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold shadow-xl shadow-black/10 ring-1 ring-black/5 ${className}`}
      style={{ animationDelay: retraso }}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ladrillo/15 text-ladrillo-oscuro">
        <Icono nombre={icono} className="h-4 w-4" />
      </span>
      {texto}
    </div>
  );
}

/* ---------------- Cómo funciona ---------------- */

function ComoFunciona() {
  return (
    <section className="px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <Titulo>Así de simple</Titulo>
        <ol className="mt-10 grid gap-5 sm:grid-cols-3">
          <Paso n={1} titulo="Escanean el QR" texto="Desde la cámara. Nada que instalar." retraso={0}>
            <div className="relative h-16 w-16 sm:h-20 sm:w-20">
              <Icono nombre="qr" className="h-full w-full text-cafe" />
              <span className="absolute inset-x-[-6px] h-1 animate-[escaneo_2.2s_ease-in-out_infinite] rounded-full bg-ladrillo shadow-[0_0_12px_2px] shadow-ladrillo/60" />
            </div>
          </Paso>
          <Paso n={2} titulo="Suman sellos" texto="Uno por visita. Vos lo aprobás con un toque." retraso={0.12}>
            <div className="flex gap-1 sm:gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="flex h-9 w-9 sm:h-12 sm:w-12 animate-[latir_2.4s_ease-in-out_infinite] items-center justify-center rounded-full bg-ladrillo text-white shadow-md shadow-ladrillo/30"
                  style={{ animationDelay: `${i * 0.3}s` }}
                >
                  <Icono nombre="sello" className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
              ))}
            </div>
          </Paso>
          <Paso n={3} titulo="Ganan su premio" texto="Y vuelven. Esa es la idea." retraso={0.24}>
            <span className="flex h-16 w-16 sm:h-20 sm:w-20 animate-[sacudir_2.4s_ease-in-out_infinite] items-center justify-center rounded-3xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <Icono nombre="premio" className="h-8 w-8 sm:h-10 sm:w-10" />
            </span>
          </Paso>
        </ol>
      </div>
    </section>
  );
}

function Paso({ n, titulo, texto, retraso, children }: { n: number; titulo: string; texto: string; retraso: number; children: ReactNode }) {
  const ref = useAparecer<HTMLLIElement>();
  return (
    <li ref={ref} className="aparecer" style={{ '--retraso': `${retraso}s` } as CSSProperties}>
      <div className="flex h-full items-center gap-5 rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-black/5 sm:flex-col sm:p-8 sm:text-center">
        <div className="flex h-24 w-28 shrink-0 items-center justify-center sm:h-28 sm:w-auto">{children}</div>
        <div>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-cafe text-sm font-bold text-white">{n}</span>
          <h3 className="mt-2 text-lg font-bold sm:mt-3 sm:text-xl tracking-tight">{titulo}</h3>
          <p className="mt-1 text-cafe/60">{texto}</p>
        </div>
      </div>
    </li>
  );
}

/* ---------------- Rubros (cinta en movimiento) ---------------- */

function Rubros() {
  const lista = [...RUBROS, ...RUBROS];
  return (
    <section aria-label="Para quién es" className="py-6">
      <p className="mb-5 text-center text-sm font-semibold tracking-widest text-cafe/50 uppercase">Ideal para</p>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <ul className="flex w-max animate-[cinta_30s_linear_infinite] gap-3 hover:[animation-play-state:paused]">
          {lista.map((r, i) => (
            <li key={i} aria-hidden={i >= RUBROS.length} className="rounded-full bg-white px-5 py-3 text-base font-semibold whitespace-nowrap shadow-sm ring-1 ring-black/5">
              {r}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Ventajas ---------------- */

const ventajas: { icono: NombreIcono; titulo: string; texto: string }[] = [
  { icono: 'celular', titulo: 'Sin app', texto: 'Funciona en cualquier celular.' },
  { icono: 'whatsapp', titulo: 'Los traés de vuelta', texto: 'Recordatorio por WhatsApp a quien hace rato no viene.' },
  { icono: 'campana', titulo: 'Te avisa', texto: 'Cada pedido de sello te llega al instante.' },
  { icono: 'premio', titulo: 'Premios a tu medida', texto: 'Uno final y hasta dos en el camino.' },
];

function Ventajas() {
  return (
    <section className="px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <Titulo>Todo lo que necesitás, nada más</Titulo>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {ventajas.map((v, i) => (
            <Ventaja key={v.titulo} {...v} retraso={i * 0.08} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function Ventaja({ icono, titulo, texto, retraso }: { icono: NombreIcono; titulo: string; texto: string; retraso: number }) {
  const ref = useAparecer<HTMLLIElement>();
  return (
    <li ref={ref} className="aparecer" style={{ '--retraso': `${retraso}s` } as CSSProperties}>
      <div className="group h-full rounded-[1.75rem] bg-white p-5 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-lg sm:p-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ladrillo/12 text-ladrillo-oscuro transition group-hover:scale-110 group-hover:rotate-6">
          <Icono nombre={icono} className="h-6 w-6" />
        </span>
        <h3 className="mt-4 text-lg leading-tight font-bold tracking-tight">{titulo}</h3>
        <p className="mt-1 text-sm text-cafe/60">{texto}</p>
      </div>
    </li>
  );
}

/* ---------------- Preguntas frecuentes ---------------- */

const preguntas: { p: string; r: string }[] = [
  { p: '¿Mis clientes tienen que bajar una app?', r: 'No. Escanean el QR con la cámara y la tarjeta se abre en el navegador.' },
  {
    p: '¿Cuánto cuesta?',
    r: `Los primeros ${DIAS_PRUEBA} días son gratis. Después es una suscripción mensual por Mercado Pago.`,
  },
  { p: '¿Necesito tarjeta para probarlo?', r: 'No. Te registrás con tu WhatsApp y una contraseña, y listo.' },
  { p: '¿Y si alguien se suma sellos de más?', r: 'No puede: cada sello lo aprobás vos desde tu celular.' },
  { p: '¿Puedo cambiar el premio?', r: 'Sí, cuando quieras desde Ajustes. Hasta podés sumar premios en el camino.' },
  { p: '¿Qué pasa si mi cliente cambia de celular?', r: 'Pone su número, vos lo aprobás y sigue con los mismos sellos.' },
];

function Preguntas() {
  return (
    <section className="px-5 pb-16 sm:pb-24">
      <div className="mx-auto max-w-2xl">
        <Titulo>Preguntas frecuentes</Titulo>
        <ul className="mt-10 space-y-3">
          {preguntas.map((x, i) => (
            <Pregunta key={x.p} {...x} retraso={i * 0.06} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function Pregunta({ p, r, retraso }: { p: string; r: string; retraso: number }) {
  const ref = useAparecer<HTMLLIElement>();
  return (
    <li ref={ref} className="aparecer" style={{ '--retraso': `${retraso}s` } as CSSProperties}>
      <details className="group rounded-3xl bg-white shadow-sm ring-1 ring-black/5 transition open:shadow-md">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-bold tracking-tight select-none sm:px-6 sm:py-5 sm:text-lg [&::-webkit-details-marker]:hidden">
          {p}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ladrillo/12 text-ladrillo-oscuro transition duration-300 group-open:rotate-45 group-open:bg-ladrillo group-open:text-white">
            <Icono nombre="mas" className="h-4 w-4" />
          </span>
        </summary>
        <p className="animate-[subir_0.35s_ease-out_both] px-5 pb-5 text-cafe/70 sm:px-6">{r}</p>
      </details>
    </li>
  );
}

/* ---------------- Cierre ---------------- */

function Final({ contacto }: { contacto: string }) {
  const ref = useAparecer<HTMLDivElement>();
  return (
    <section className="bg-cafe px-5 pt-20 pb-16 text-white">
      <div ref={ref} className="aparecer mx-auto flex max-w-3xl flex-col items-center text-center">
        <LogoRitorna variante="r" className="h-14 animate-[latir_3s_ease-in-out_infinite]" />
        <h2 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl">Empezá hoy.</h2>
        <p className="mt-3 text-lg text-white/70">{DIAS_PRUEBA} días gratis. Sin compromiso.</p>
        <div className="mt-8">
          <BotonPrincipal claro />
        </div>
        {contacto && (
          <a href={contacto} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white/70 hover:text-white">
            <Icono nombre="whatsapp" className="h-5 w-5" />
            ¿Dudas? Escribinos
          </a>
        )}
      </div>
    </section>
  );
}

function Titulo({ children }: { children: ReactNode }) {
  const ref = useAparecer<HTMLHeadingElement>();
  return (
    <h2 ref={ref} className="aparecer text-center text-3xl font-extrabold tracking-tight sm:text-5xl">
      {children}
    </h2>
  );
}

/** Marca el elemento con data-visible cuando entra en pantalla (una sola vez). */
function useAparecer<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      el.dataset.visible = '';
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          el.dataset.visible = '';
          obs.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return ref;
}
