import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Navigate } from 'react-router';
import { QRCodeSVG } from 'qrcode.react';
import { DIAS_PRUEBA, MARCA, PAGINAS_RUBRO, type PaginaRubro } from '@ritorna/shared/web';
import { Icono, type NombreIcono } from '../componentes/iconos.tsx';
import { LogoRitorna } from '../componentes/ui.tsx';
import { WhatsAppFlotante, linkWhatsApp } from '../componentes/WhatsAppFlotante.tsx';
import { enDominioApp, urlApp, urlSitio } from '../utiles/dominios.ts';
import { RUBROS } from '../utiles/rubros.ts';
import { COMERCIOS, EMPRESA, LEGALES, PRECIO_MENSUAL, REDES, TARJETA_EJEMPLO, TESTIMONIOS, precioTexto } from '../utiles/sitio.ts';

// Presentación: poco texto, muy visual y pensada primero para el celular.
// Animaciones solo con CSS (index.css); con "reducir movimiento" quedan quietas.

const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** La página por rubro que se está viendo (null en la home general). */
const ContextoRubro = createContext<PaginaRubro | null>(null);
const useRubro = () => useContext(ContextoRubro);

export function Home({ pagina = null }: { pagina?: PaginaRubro | null }) {
  // En el dominio de la app no hay presentación: la raíz es el panel.
  if (enDominioApp()) return <Navigate to="/admin" replace />;
  const mensaje = `¡Hola! Quiero saber más sobre ${MARCA.nombre}.`;

  return (
    <ContextoRubro.Provider value={pagina}>
      <div className="sin-movimiento-reducido overflow-x-clip bg-crema text-cafe">
        <Encabezado />
        <Reel />
        <Rubros />
        <Funciones />
        <Confianza />
        <TarjetaEjemplo />
        <Preguntas />
        <Final contacto={linkWhatsApp(mensaje)} />
        <Pie />
        <WhatsAppFlotante mensaje={mensaje} />
      </div>
    </ContextoRubro.Provider>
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
        <a href={urlSitio()} aria-label={MARCA.nombre}>
          <LogoRitorna className="h-7" />
        </a>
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

/* ---------------- Video (reel con capítulos) ---------------- */

const capitulos = [
  { t: 9.2, n: '1', titulo: 'Escanean tu QR' },
  { t: 12.6, n: '2', titulo: 'Piden su sello' },
  { t: 17.4, n: '3', titulo: 'Ganan su premio' },
  { t: 21, n: '♥', titulo: 'Y vuelven' },
];
const FIN_CAPITULOS = 25.5;

function Reel() {
  const video = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0);
  const [andando, setAndando] = useState(false);
  const [mudo, setMudo] = useState(true);

  // Arranca solo (mudo) cuando entra en pantalla y se frena al salir.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true; // para que el navegador lo deje arrancar solo (también al venir del HTML prearmado)
    if (!('IntersectionObserver' in window) || reducirMovimiento()) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) void v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.5 });
    obs.observe(v);
    return () => obs.disconnect();
  }, []);

  const alternar = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };
  const ir = (seg: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = seg;
    void v.play().catch(() => {});
  };
  const sonido = () => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMudo(v.muted);
    if (!v.muted && v.paused) void v.play().catch(() => {});
  };

  const actual = capitulos.filter((c) => t >= c.t).length - 1;
  const dentro = t < FIN_CAPITULOS ? actual : -1;
  const chips = useRef<HTMLDivElement>(null);
  useCentrarActivo(chips, dentro);

  return (
    <section className="relative isolate px-5 pt-18 pb-12 sm:pt-24 lg:pb-20">
      <Manchas />
      <div className="mx-auto grid max-w-5xl items-center gap-5 lg:grid-cols-[1fr_auto] lg:grid-rows-[auto_1fr] lg:gap-x-20 lg:gap-y-8">
        <Titulares />
        <div className="hidden self-start lg:col-start-1 lg:row-start-2 lg:block">
          <ol className="space-y-2">
            {capitulos.map((c, i) => {
              const on = i === dentro;
              const fin = capitulos[i + 1]?.t ?? FIN_CAPITULOS;
              const avance = on ? Math.min(1, (t - c.t) / (fin - c.t)) : i < dentro ? 1 : 0;
              return (
                <li key={c.t}>
                  <button
                    onClick={() => ir(c.t)}
                    className={`group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl px-4 py-3 text-left text-xl font-bold transition ${
                      on ? 'bg-white shadow-md ring-1 ring-black/5' : 'text-cafe/40 hover:text-cafe/70'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base transition ${
                        on ? 'bg-ladrillo text-white' : 'bg-cafe/8 group-hover:bg-cafe/15'
                      }`}
                    >
                      {c.n}
                    </span>
                    {c.titulo}
                    <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-ladrillo/60" style={{ transform: `scaleX(${avance})` }} />
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-10 flex flex-col items-start gap-3">
            <BotonPrincipal />
            <PruebaGratis />
          </div>
        </div>

        <div className="relative mx-auto lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="relative h-[min(50svh,40rem)] rounded-[2.6rem] bg-cafe p-2 shadow-2xl shadow-cafe/40 lg:h-[min(72svh,40rem)]">
            <div className="relative aspect-[9/16] h-full overflow-hidden rounded-[2.1rem] bg-cafe">
              <video
                ref={video}
                src="/ritorna-reel.mp4"
                poster="/marca/portada-reel.jpg"
                className="h-full w-full cursor-pointer object-cover"
                muted
                loop
                playsInline
                preload="metadata"
                onClick={alternar}
                onPlay={() => setAndando(true)}
                onPause={() => setAndando(false)}
                onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
                aria-label="Video: cómo funciona Ritorna"
              />
              {!andando && (
                <button
                  onClick={alternar}
                  aria-label="Reproducir"
                  className="absolute inset-0 m-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/90 text-ladrillo shadow-xl transition hover:scale-105"
                >
                  <Icono nombre="play" className="ml-1 h-8 w-8" />
                </button>
              )}
              <button
                onClick={sonido}
                aria-label={mudo ? 'Activar sonido' : 'Silenciar'}
                className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/70"
              >
                <Icono nombre={mudo ? 'silencio' : 'sonido'} className="h-4 w-4" />
                {mudo && 'Sonido'}
              </button>
            </div>
          </div>
        </div>

        {/* En el celular: capítulos como chips debajo del video */}
        <div ref={chips} className="-mx-5 flex min-w-0 gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:hidden">
          {capitulos.map((c, i) => (
            <button
              key={c.t}
              onClick={() => ir(c.t)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap transition ${
                i === dentro ? 'bg-ladrillo text-white shadow-md shadow-ladrillo/30' : 'bg-white text-cafe/70 shadow-sm ring-1 ring-black/5'
              }`}
            >
              {c.n} · {c.titulo}
            </button>
          ))}
        </div>
        <div className="flex flex-col items-center gap-3 lg:hidden">
          <BotonPrincipal />
          <PruebaGratis />
        </div>
      </div>
    </section>
  );
}

/** El título de la página, en texto (no dentro del video): qué es, para quién y qué logra. */
function Titulares() {
  const pagina = useRubro();
  return (
    <div className="text-center lg:col-start-1 lg:row-start-1 lg:text-left">
      <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-balance sm:text-4xl lg:text-5xl">
        Tarjeta de sellos digital para {pagina ? pagina.para : 'tu comercio'}
      </h1>
      <p className="mt-2 text-base text-cafe/65 sm:text-lg">Que tus clientes vuelvan. Sin app y sin tarjetas de cartón.</p>
    </div>
  );
}

function PruebaGratis() {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-sm text-cafe/70 lg:justify-start">
      <Icono nombre="check" className="h-4 w-4 text-ladrillo" />
      <span>
        <b className="font-semibold text-cafe">{DIAS_PRUEBA} días gratis</b>
        {PRECIO_MENSUAL ? <> · después {precioTexto(PRECIO_MENSUAL)}/mes</> : <> · sin tarjeta</>}
      </span>
    </p>
  );
}

/* ---------------- Rubros (cinta en movimiento) ---------------- */

const paginaDe = (rubro: string) => PAGINAS_RUBRO.find((p) => p.rubro === rubro);

function Rubros() {
  const lista = [...RUBROS, ...RUBROS];
  return (
    <section aria-label="Para quién es" className="py-6">
      <p className="mb-5 text-center text-sm font-semibold tracking-widest text-cafe/50 uppercase">Ideal para</p>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <ul className="flex w-max animate-[cinta_30s_linear_infinite] gap-3 hover:[animation-play-state:paused]">
          {lista.map((r, i) => {
            const p = paginaDe(r);
            const clase = 'block rounded-full bg-white px-5 py-3 text-base font-semibold whitespace-nowrap shadow-sm ring-1 ring-black/5';
            return (
              <li key={i} aria-hidden={i >= RUBROS.length}>
                {p ? (
                  <a href={`${urlSitio()}${p.camino}`} tabIndex={i >= RUBROS.length ? -1 : undefined} className={`${clase} transition hover:ring-ladrillo/40`}>
                    {r}
                  </a>
                ) : (
                  <span className={clase}>{r}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Funciones (demo que se puede tocar) ---------------- */

type Escena = 'qr' | 'aviso' | 'premios' | 'whatsapp';

const funciones: { id: Escena; titulo: string; bajada: string }[] = [
  { id: 'qr', titulo: 'Sin app', bajada: 'Escanean con la cámara y la tarjeta se abre sola.' },
  { id: 'aviso', titulo: 'Vos aprobás', bajada: 'Cada pedido de sello te llega al celular.' },
  { id: 'premios', titulo: 'Tus reglas', bajada: 'Elegí el premio y cuántos sellos hacen falta.' },
  { id: 'whatsapp', titulo: 'Vuelven', bajada: 'Un mensaje a quien hace rato no viene.' },
];

const DURACION = 7000;

function Funciones() {
  const [activa, setActiva] = useState(0);
  const [manual, setManual] = useState(false);
  const ref = useAparecer<HTMLDivElement>();

  useEffect(() => {
    if (manual || reducirMovimiento()) return;
    const t = setTimeout(() => setActiva((a) => (a + 1) % funciones.length), DURACION);
    return () => clearTimeout(t);
  }, [activa, manual]);

  const tabs = useRef<HTMLDivElement>(null);
  useCentrarActivo(tabs, activa);

  const f = funciones[activa]!;
  const elegir = (i: number) => {
    setActiva(i);
    setManual(true);
  };

  return (
    <section className="px-5 py-16 sm:py-24">
      <div ref={ref} className="aparecer mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div className="min-w-0">
          <p className="text-center text-sm font-semibold tracking-widest text-ladrillo uppercase lg:text-left">Tocá y probalo</p>
          <div ref={tabs} role="tablist" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
            {funciones.map((x, i) => {
              const on = i === activa;
              return (
                <button
                  key={x.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => elegir(i)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap transition lg:rounded-none lg:bg-transparent lg:px-0 lg:py-2 lg:text-left lg:text-6xl lg:tracking-tight lg:shadow-none lg:ring-0 ${
                    on ? 'bg-cafe text-white lg:text-cafe' : 'bg-white text-cafe/70 shadow-sm ring-1 ring-black/5 lg:text-cafe/15 lg:hover:text-cafe/40'
                  }`}
                >
                  {x.titulo}
                  {on && <span className="mt-2 hidden max-w-sm text-lg font-normal tracking-normal text-cafe/60 lg:block">{x.bajada}</span>}
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-center text-cafe/60 lg:hidden">{f.bajada}</p>
        </div>

        <div className="relative mx-auto h-[27rem] w-full max-w-md overflow-hidden rounded-[2.5rem] bg-cafe shadow-2xl shadow-cafe/30 sm:h-[30rem]">
          <div key={f.id} className="absolute inset-0 animate-[subir_0.5s_cubic-bezier(0.2,0.8,0.2,1)_both]">
            {f.id === 'qr' && <EscenaQr />}
            {f.id === 'aviso' && <EscenaAviso />}
            {f.id === 'premios' && <EscenaPremios />}
            {f.id === 'whatsapp' && <EscenaWhatsapp />}
          </div>
          <span className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
            <span
              key={`${f.id}-${manual}`}
              className="block h-full origin-left bg-ladrillo"
              style={{ animation: manual ? 'none' : `llenar ${DURACION}ms linear both` }}
            />
          </span>
        </div>
      </div>
    </section>
  );
}

/** Pasa por las fases solo; tocar adelanta. */
function useFases(tiempos: number[]) {
  const [fase, setFase] = useState(0);
  useEffect(() => {
    if (fase >= tiempos.length) return;
    const t = setTimeout(() => setFase((x) => Math.max(x, fase + 1)), tiempos[fase]);
    return () => clearTimeout(t);
  }, [fase, tiempos]);
  return [fase, setFase] as const;
}

const FASES_QR = [1500, 1800];

function EscenaQr() {
  const [fase, setFase] = useFases(FASES_QR);
  const pagina = useRubro();
  const comercio = pagina?.comercio ?? 'Barbería Don Juan';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-8">
      {fase < 2 ? (
        <>
          <div className="relative flex h-48 w-48 items-center justify-center">
            {['top-0 left-0 border-t-4 border-l-4', 'top-0 right-0 border-t-4 border-r-4', 'bottom-0 left-0 border-b-4 border-l-4', 'right-0 bottom-0 border-r-4 border-b-4'].map((c) => (
              <span key={c} className={`absolute h-10 w-10 rounded-md border-white/80 ${c}`} />
            ))}
            <Icono nombre="qr" className={`h-28 w-28 text-white transition duration-500 ${fase === 1 ? 'scale-90 opacity-60' : ''}`} />
            {fase === 0 && (
              <span className="absolute inset-x-4 h-1 animate-[escaneo_1.5s_ease-in-out_infinite] rounded-full bg-ladrillo shadow-[0_0_14px_3px] shadow-ladrillo/70" />
            )}
          </div>
          <button
            onClick={() => setFase(2)}
            className={`flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left text-cafe shadow-xl transition duration-300 ${
              fase === 1 ? 'animate-[sellar_0.45s_both]' : 'pointer-events-none opacity-0'
            }`}
          >
            <LogoRitorna variante="r" className="h-6" />
            <span>
              <span className="block text-sm font-bold">{comercio}</span>
              <span className="block text-xs text-cafe/60">Tocá para abrir tu tarjeta</span>
            </span>
          </button>
          <p className="text-sm text-white/50">{fase === 0 ? 'Apuntando la cámara…' : '¡Listo! Sin descargar nada.'}</p>
        </>
      ) : (
        <div className="w-full max-w-xs animate-[sellar_0.5s_both] overflow-hidden rounded-3xl bg-stone-50 shadow-xl">
          <div className="bg-gradient-to-br from-ladrillo to-ladrillo-oscuro px-5 py-5 text-white">
            <p className="text-xs text-white/75">{pagina?.rubro ?? 'Barbería'}</p>
            <p className="text-lg font-bold">{comercio}</p>
          </div>
          <div className="space-y-3 p-5">
            <p className="font-bold">¡Hola! ¿Cómo te llamás?</p>
            <p className="rounded-xl bg-white px-3 py-2.5 ring-1 ring-black/10">
              Ana<span className="ml-0.5 inline-block h-4 w-0.5 animate-[latir_1s_steps(2)_infinite] bg-ladrillo align-middle" />
            </p>
            <p className="rounded-xl bg-ladrillo py-2.5 text-center font-bold text-white">Crear mi tarjeta</p>
          </div>
        </div>
      )}
    </div>
  );
}

const FASES_AVISO = [700, 3200];

function EscenaAviso() {
  const [fase, setFase] = useFases(FASES_AVISO);
  const aprobado = fase >= 2;
  return (
    <div className="flex h-full flex-col items-center bg-gradient-to-b from-cafe to-[#5a3a2c] px-5 pt-12 text-white">
      <p className="text-7xl font-extralight tabular-nums">18:42</p>
      <p className="mt-1 text-sm text-white/60">martes 23</p>
      {fase >= 1 && (
        <div className="mt-10 w-full animate-[deslizar_0.6s_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-3xl bg-white/90 p-4 text-cafe shadow-2xl backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-cafe/50">
            <LogoRitorna variante="r" className="h-4" />
            Ritorna · ahora
          </div>
          {aprobado ? (
            <div className="mt-3 flex animate-[sellar_0.45s_both] items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Icono nombre="check" className="h-5 w-5" />
              </span>
              <p>
                <span className="block font-bold">Sello sumado</span>
                <span className="text-sm text-cafe/60">Ana ya tiene 5 de 8</span>
              </p>
            </div>
          ) : (
            <>
              <p className="mt-2 font-bold">Pedido de sello</p>
              <p className="text-sm text-cafe/70">Ana pidió su sello</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button className="rounded-xl bg-stone-200/80 py-2.5 text-sm font-semibold">Rechazar</button>
                <button onClick={() => setFase(2)} className="relative rounded-xl bg-ladrillo py-2.5 text-sm font-bold text-white">
                  <span className="absolute inset-0 animate-ping rounded-xl bg-ladrillo/50" />
                  <span className="relative">Aprobar</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function EscenaPremios() {
  const pagina = useRubro();
  const [meta, setMeta] = useState(8);
  const [premio, setPremio] = useState<string>(pagina?.premio ?? 'Corte gratis');
  const [parcial, setParcial] = useState(true);
  const mitad = Math.ceil(meta / 2);
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-crema p-6 sm:p-8">
      <label className="block">
        <span className="text-xs font-semibold tracking-wider text-cafe/50 uppercase">Premio</span>
        <input
          value={premio}
          maxLength={28}
          onChange={(e) => setPremio(e.target.value)}
          className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-lg font-bold ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-ladrillo"
        />
      </label>
      <label className="block">
        <span className="flex justify-between text-xs font-semibold tracking-wider text-cafe/50 uppercase">
          Sellos <span className="text-base text-cafe tabular-nums">{meta}</span>
        </span>
        <input type="range" min={4} max={12} value={meta} onChange={(e) => setMeta(Number(e.target.value))} className="mt-2 w-full accent-ladrillo" />
      </label>
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: meta }, (_, i) => {
          const final = i === meta - 1;
          const medio = parcial && i === mitad - 1 && !final;
          return (
            <span
              key={`${meta}-${i}`}
              className={`flex aspect-square animate-[sellar_0.35s_both] items-center justify-center rounded-full ${
                final ? 'bg-ladrillo text-white' : medio ? 'bg-amber-400 text-white' : 'border-2 border-dashed border-cafe/20 text-xs text-cafe/30'
              }`}
              style={{ animationDelay: `${i * 0.03}s` }}
            >
              {final || medio ? <Icono nombre="premio" className="h-4 w-4" /> : i + 1}
            </span>
          );
        })}
      </div>
      <button
        onClick={() => setParcial((p) => !p)}
        className="flex items-center justify-between rounded-xl bg-white px-3 py-2.5 text-left text-sm ring-1 ring-black/10"
      >
        <span>
          Premio en el camino <span className="text-cafe/50">(sello {mitad})</span>
        </span>
        <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${parcial ? 'bg-ladrillo' : 'bg-stone-300'}`}>
          <span className={`h-5 w-5 rounded-full bg-white shadow transition ${parcial ? 'translate-x-5' : ''}`} />
        </span>
      </button>
      <p className="text-center text-sm text-cafe/60">
        A los {meta} sellos: <span className="font-bold text-ladrillo-oscuro">{premio.trim() || 'tu premio'}</span>
      </p>
    </div>
  );
}

const MENSAJE = '¡Hola Ana! Hace 30 días que no pasás por Barbería Don Juan 💈 Te faltan 2 sellos para tu corte gratis.';

function EscenaWhatsapp() {
  const [n, setN] = useState(() => (reducirMovimiento() ? MENSAJE.length : 0));
  const [vuelta, setVuelta] = useState(0);
  const [fase, setFase] = useState(0);
  const listo = n >= MENSAJE.length;

  useEffect(() => {
    if (listo) return;
    const t = setTimeout(() => setN((x) => x + 2), 28);
    return () => clearTimeout(t);
  }, [n, listo]);
  useEffect(() => {
    if (!listo) return;
    const t1 = setTimeout(() => setFase(1), 700);
    const t2 = setTimeout(() => setFase(2), 2300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [listo, vuelta]);

  const repetir = () => {
    setN(0);
    setFase(0);
    setVuelta((v) => v + 1);
  };

  return (
    <div className="flex h-full flex-col bg-[#efe6da]">
      <div className="flex items-center gap-3 bg-[#1f6b5c] px-4 pt-5 pb-3 text-white">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 font-bold">A</span>
        <div>
          <p className="font-semibold">Ana</p>
          <p className="text-xs text-white/70">{fase === 1 ? 'escribiendo…' : 'en línea'}</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-2 p-4 text-[15px] leading-snug">
        <p className="max-w-[85%] self-end rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-cafe shadow-sm">
          {MENSAJE.slice(0, n)}
          {!listo && <span className="ml-0.5 inline-block h-4 w-0.5 bg-cafe/60 align-middle" />}
          {listo && <span className="ml-2 text-xs text-[#53bdeb]">✓✓</span>}
        </p>
        {fase === 1 && (
          <p className="flex gap-1 self-start rounded-2xl rounded-tl-sm bg-white px-4 py-3 shadow-sm">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-cafe/40" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </p>
        )}
        {fase === 2 && (
          <p className="max-w-[85%] animate-[sellar_0.4s_both] self-start rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-cafe shadow-sm">¡Uh, cierto! Paso el sábado 🙌</p>
        )}
      </div>
      <div className="flex justify-center pb-5">
        <button
          onClick={repetir}
          disabled={!listo || fase < 2}
          className="flex items-center gap-2 rounded-full bg-[#1f6b5c] px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-0"
        >
          <Icono nombre="whatsapp" className="h-4 w-4" />
          Mandar de nuevo
        </button>
      </div>
    </div>
  );
}

/* ---------------- Preguntas frecuentes ---------------- */

const preguntas: { p: string; r: string }[] = [
  { p: '¿Mis clientes tienen que bajar una app?', r: 'No. Escanean el QR con la cámara y la tarjeta se abre en el navegador.' },
  {
    p: '¿Cuánto cuesta?',
    r: `${PRECIO_MENSUAL ? `${precioTexto(PRECIO_MENSUAL)} por mes` : 'Una suscripción mensual'}, por Mercado Pago. Los primeros ${DIAS_PRUEBA} días son gratis y para empezar no cargás ninguna tarjeta.`,
  },
  { p: '¿Cuándo puedo empezar?', r: 'Ya mismo: al crear tu cuenta ves tu QR y sumás el primer sello en el momento.' },
  { p: '¿Cómo cancelo?', r: 'Cancelás la suscripción desde tu cuenta de Mercado Pago cuando quieras.' },
  { p: '¿De quién son los datos de mis clientes?', r: 'Tuyos. Los usás vos para tu tarjeta y no se los pasamos a nadie.' },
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

/* ---------------- Confianza: comercios reales y lo que dicen ---------------- */

function Confianza() {
  const ref = useAparecer<HTMLDivElement>();
  if (!COMERCIOS.length && !TESTIMONIOS.length) return null;
  return (
    <section className="px-5 pb-16 sm:pb-24">
      <div ref={ref} className="aparecer mx-auto max-w-4xl">
        <Titulo>Ya lo usan</Titulo>
        {COMERCIOS.length > 0 && (
          <ul className="mt-10 flex flex-wrap justify-center gap-3">
            {COMERCIOS.map((c) => (
              <li key={c.nombre} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/5">
                {c.logo ? (
                  <img src={c.logo} alt="" className="h-10 w-10 rounded-xl object-cover" loading="lazy" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ladrillo/12 font-bold text-ladrillo-oscuro">{c.nombre[0]}</span>
                )}
                <span>
                  <span className="block font-bold">{c.nombre}</span>
                  <span className="block text-sm text-cafe/60">{c.rubro}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {TESTIMONIOS.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {TESTIMONIOS.map((t) => (
              <figure key={t.nombre} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
                <blockquote className="text-lg font-semibold">“{t.frase}”</blockquote>
                <figcaption className="mt-4 flex items-center gap-3 text-sm text-cafe/60">
                  {t.foto && <img src={t.foto} alt="" className="h-10 w-10 rounded-full object-cover" loading="lazy" />}
                  <span>
                    <b className="text-cafe">{t.nombre}</b> · {t.comercio}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Tarjeta real para probar en el celu ---------------- */

function TarjetaEjemplo() {
  const ref = useAparecer<HTMLDivElement>();
  if (!TARJETA_EJEMPLO) return null;
  return (
    <section className="px-5 pb-16 sm:pb-24">
      <div ref={ref} className="aparecer mx-auto flex max-w-3xl flex-col items-center gap-6 rounded-[2.5rem] bg-white p-8 text-center shadow-sm ring-1 ring-black/5 sm:flex-row sm:text-left">
        <div className="hidden rounded-2xl bg-crema p-3 sm:block">
          <QRCodeSVG value={TARJETA_EJEMPLO} size={144} level="M" marginSize={1} bgColor="transparent" fgColor="#3a2a24" />
        </div>
        <div className="flex-1">
          <p className="text-2xl font-extrabold tracking-tight">Probala en tu celu</p>
          <p className="mt-1 text-cafe/60">
            <span className="hidden sm:inline">Escaneá el QR: </span>es una tarjeta real, como la que van a usar tus clientes.
          </p>
          <a
            href={TARJETA_EJEMPLO}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-cafe px-5 font-semibold text-white sm:hidden"
          >
            Abrir la tarjeta de ejemplo
            <Icono nombre="flecha" className="h-5 w-5" />
          </a>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Pie: quién está detrás ---------------- */

function Pie() {
  const hayLegales = LEGALES.terminos.length > 0 || LEGALES.privacidad.length > 0;
  const iconoRed: Record<(typeof REDES)[number]['red'], NombreIcono> = { instagram: 'instagram', tiktok: 'tiktok', facebook: 'facebook' };
  return (
    <footer className="bg-cafe px-5 pb-12 text-sm text-white/55">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 border-t border-white/10 pt-8 text-center">
        <p className="flex items-center gap-2">
          <LogoRitorna variante="r" className="h-4 opacity-70" />
          {MARCA.nombre} · {MARCA.slogan}
        </p>
        {REDES.length > 0 && (
          <ul className="flex gap-2">
            {REDES.map((r) => (
              <li key={r.url}>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={r.red}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  <Icono nombre={iconoRed[r.red]} className="h-5 w-5" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <p>
          Hecho por{' '}
          <a href={EMPRESA.url} target="_blank" rel="noopener" className="font-semibold text-white/80 hover:text-white">
            {EMPRESA.nombre}
          </a>{' '}
          · {EMPRESA.ciudad}
        </p>
        {hayLegales && (
          <p className="flex gap-4">
            {LEGALES.terminos.length > 0 && (
              <a href={`${urlSitio()}terminos`} className="hover:text-white">
                Términos
              </a>
            )}
            {LEGALES.privacidad.length > 0 && (
              <a href={`${urlSitio()}privacidad`} className="hover:text-white">
                Privacidad
              </a>
            )}
          </p>
        )}
      </div>
    </footer>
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
        <p className="mt-3 text-lg text-white/70">
          {DIAS_PRUEBA} días gratis{PRECIO_MENSUAL ? `, después ${precioTexto(PRECIO_MENSUAL)} por mes` : ''}. Sin tarjeta para empezar.
        </p>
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

/** En una fila de chips con scroll horizontal, deja a la vista el chip activo (sin mover la página). */
function useCentrarActivo(fila: RefObject<HTMLElement | null>, indice: number) {
  useEffect(() => {
    const f = fila.current;
    const chip = f?.children[indice] as HTMLElement | undefined;
    if (!f || !chip || f.scrollWidth <= f.clientWidth) return;
    const desde = chip.getBoundingClientRect().left - f.getBoundingClientRect().left;
    f.scrollTo({ left: f.scrollLeft + desde - (f.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [fila, indice]);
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
