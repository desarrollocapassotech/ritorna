import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { MARCA, paletaComercio, textoSobre } from '@ritorna/shared/web';
import { Icono, type NombreIcono } from './iconos.tsx';
import { urlSitio } from '../utiles/dominios.ts';

// Estilo: limpio y moderno. Esquinas redondeadas (12 px en botones, 16 px en tarjetas), tarjetas blancas con sombra suave
// sobre fondo gris muy claro, botones sólidos que se reconocen como botones.

type Variante = 'marca' | 'claro' | 'peligro' | 'oscuro' | 'whatsapp';

const estilos: Record<Variante, string> = {
  marca: 'bg-[var(--marca)] text-[var(--marca-texto)] shadow-sm shadow-black/10 hover:brightness-110',
  oscuro: 'bg-tinta text-white shadow-sm shadow-black/10 hover:bg-stone-700',
  claro: 'bg-white text-tinta shadow-sm ring-1 ring-stone-300 ring-inset hover:bg-stone-50',
  peligro: 'bg-white text-red-600 shadow-sm ring-1 ring-red-200 ring-inset hover:bg-red-50',
  whatsapp: 'bg-[#25d366] text-[#063d1c] shadow-sm shadow-black/10 hover:brightness-105',
};

const baseBoton =
  'inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--marca-tinta)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40';

export function Boton({
  variante = 'marca',
  grande,
  icono,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; grande?: boolean; icono?: NombreIcono }) {
  return (
    <button type="button" {...props} className={`${baseBoton} ${grande ? 'min-h-14 px-6 text-lg' : 'min-h-11 px-4 text-sm'} ${estilos[variante]} ${className}`}>
      {icono && <Icono nombre={icono} className={grande ? 'h-6 w-6' : 'h-5 w-5'} />}
      {children}
    </button>
  );
}

/** Botón solo con ícono. La etiqueta va al lector de pantalla y al tooltip. */
export function BotonIcono({
  icono,
  etiqueta,
  variante = 'claro',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icono: NombreIcono; etiqueta: string; variante?: Variante }) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} {...props} className={`${baseBoton} h-11 w-11 shrink-0 ${estilos[variante]} ${className}`}>
      <Icono nombre={icono} className="h-5 w-5" />
    </button>
  );
}

const claseCampo =
  'block min-h-14 w-full rounded-2xl bg-white px-4 text-lg shadow-sm ring-1 ring-stone-300 ring-inset outline-none transition placeholder:text-stone-400 focus:ring-2 focus:ring-[var(--marca-tinta)] disabled:bg-stone-100 disabled:text-stone-500';

export function Campo({
  etiqueta,
  ayuda,
  icono,
  sufijo,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string; icono?: NombreIcono; sufijo?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[15px] font-medium text-stone-700">{etiqueta}</span>
      <span className="relative block">
        {icono && <Icono nombre={icono} className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-stone-400" />}
        <input {...props} className={`${claseCampo} ${icono ? 'pl-12' : ''} ${sufijo ? 'pr-14' : ''}`} />
        {sufijo && <span className="absolute top-1/2 right-2 -translate-y-1/2">{sufijo}</span>}
      </span>
      {ayuda && <span className="mt-1.5 block text-xs text-stone-500">{ayuda}</span>}
    </label>
  );
}

/**
 * Campo numérico que deja borrar todo: guarda el texto tal cual y solo avisa cuando hay un número.
 * Vacío no pasa la validación del formulario (`required`).
 */
export function CampoNumero({
  valor,
  alCambiar,
  ...props
}: Omit<Parameters<typeof Campo>[0], 'value' | 'onChange' | 'type'> & { valor: number; alCambiar: (n: number) => void }) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => {
    if (texto === '' || Number(texto) !== valor) setTexto(String(valor));
    // Solo cuando el valor cambia desde afuera (por ejemplo, al guardar).
  }, [valor]);
  return (
    <Campo
      {...props}
      type="number"
      inputMode="numeric"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        if (e.target.value !== '' && Number.isFinite(Number(e.target.value))) alCambiar(Number(e.target.value));
      }}
    />
  );
}

export function AreaTexto({
  etiqueta,
  ayuda,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { etiqueta: string; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[15px] font-medium text-stone-700">{etiqueta}</span>
      <textarea {...props} className={`${claseCampo} py-3`} />
      {ayuda && <span className="mt-1.5 block text-xs text-stone-500">{ayuda}</span>}
    </label>
  );
}

/** Interruptor sí / no en una fila con ícono. */
export function Interruptor({
  icono,
  texto,
  activo,
  disabled,
  alCambiar,
}: {
  icono: NombreIcono;
  texto: string;
  activo: boolean;
  disabled?: boolean;
  alCambiar: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      disabled={disabled}
      onClick={() => alCambiar(!activo)}
      className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 text-left shadow-sm ring-1 ring-black/5 transition hover:bg-stone-50 disabled:opacity-50"
    >
      <Icono nombre={icono} className="h-5 w-5 text-stone-500" />
      <span className="flex-1 text-sm font-medium">{texto}</span>
      <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${activo ? 'bg-[var(--marca-tinta)]' : 'bg-stone-300'}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow transition ${activo ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

const avisos = {
  error: { clase: 'bg-red-50 text-red-800 ring-red-200', icono: 'alerta' },
  ok: { clase: 'bg-emerald-50 text-emerald-800 ring-emerald-200', icono: 'check' },
  info: { clase: 'bg-white text-stone-700 ring-stone-200', icono: 'reloj' },
} as const;

export function Aviso({ tipo = 'error', icono, children }: { tipo?: keyof typeof avisos; icono?: NombreIcono; children: ReactNode }) {
  const a = avisos[tipo];
  return (
    <p role={tipo === 'error' ? 'alert' : 'status'} className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ring-1 ring-inset ${a.clase}`}>
      <Icono nombre={icono ?? a.icono} className="h-5 w-5" />
      <span>{children}</span>
    </p>
  );
}

/** Estado vacío: un ícono y una línea. */
export function Vacio({ icono, children }: { icono: NombreIcono; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 px-4 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-400">
        <Icono nombre={icono} className="h-6 w-6" />
      </span>
      <p className="text-sm font-medium text-stone-500">{children}</p>
    </div>
  );
}

/**
 * Modal: hoja que sube desde abajo en el celular y ventana centrada en pantallas grandes.
 * Usa <dialog> nativo: atrapa el foco, cierra con Escape y con un toque afuera.
 */
export function Modal({ abierto, alCerrar, titulo, children }: { abierto: boolean; alCerrar: () => void; titulo: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      onClick={(e) => e.target === e.currentTarget && alCerrar()}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-[2px] open:animate-[subir_180ms_ease-out] sm:m-auto sm:max-w-md"
    >
      <div className="rounded-t-3xl bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pt-5">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-stone-200 sm:hidden" />
        <div className="mb-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">{titulo}</div>
          <BotonIcono icono="cruz" etiqueta="Cerrar" onClick={alCerrar} className="h-9 w-9 shadow-none ring-0" />
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Tarjeta blanca con sombra suave. */
export function Caja({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-2xl bg-white shadow-sm ring-1 ring-black/5 ${className}`}>{children}</div>;
}

export function Cargando({ alto = true }: { alto?: boolean }) {
  return (
    <div className={`flex items-center justify-center ${alto ? 'min-h-[50vh]' : 'py-10'}`} aria-busy="true" aria-label="Cargando">
      <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-stone-200 border-t-[var(--marca-tinta)]" />
    </div>
  );
}

export function HechoConRitorna() {
  return (
    <footer className="pt-6 pb-2 text-center">
      <a href={urlSitio()} className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400 transition hover:text-stone-600">
        <LogoRitorna variante="r" className="h-3.5" />
        {MARCA.hechoCon}
      </a>
    </footer>
  );
}

/**
 * Logo de Ritorna (archivos en web/public/marca, generados desde docs/marca).
 * completo: la R y el nombre. r: solo la R. El alto se da con className (h-6, h-10…).
 */
export function LogoRitorna({ variante = 'completo', className = 'h-7' }: { variante?: 'completo' | 'r'; className?: string }) {
  return variante === 'completo' ? (
    <img src="/marca/ritorna-logo.png" alt={MARCA.nombre} width={745} height={160} className={`w-auto ${className}`} />
  ) : (
    <img src="/marca/ritorna-r.png" alt="" aria-hidden="true" className={`w-auto ${className}`} />
  );
}

/**
 * Fija los colores del comercio para la pantalla actual (ver paletaComercio):
 * --marca y --marca-texto para fondos fuertes y su texto, --marca-tinta para usarlo sobre blanco,
 * --acento y --acento-tinta para los detalles (íconos, barras de progreso).
 */
export function conMarca(primario: string, secundario: string | null = null) {
  const p = paletaComercio(primario, secundario);
  return {
    '--marca': p.marca,
    '--marca-texto': p.marcaTexto,
    '--marca-tinta': p.marcaTinta,
    '--acento': p.acento,
    '--acento-texto': p.acentoTexto,
    '--acento-tinta': p.acentoTinta,
  } as React.CSSProperties;
}

/**
 * Barra con el botón principal de la pantalla, siempre fija abajo. En el panel queda justo arriba
 * del menú (LayoutPanel define --alto-menu); en las pantallas del cliente, al pie.
 * El espacio para que no tape el contenido lo reserva el marco de la página (relleno inferior).
 */
export function BarraAccion({ children }: { children: ReactNode }) {
  return (
    // Barra sólida pegada abajo y a los costados. En el panel queda justo encima del menú.
    <div className="no-imprimir fixed inset-x-0 bottom-[var(--alto-menu,0px)] z-20 border-t border-stone-200 bg-white">
      <div className="mx-auto max-w-md space-y-1 px-4 pt-3 pb-[calc(0.75rem+var(--seguro-abajo,env(safe-area-inset-bottom)))]">{children}</div>
    </div>
  );
}

/** Colores principales para elegir con un toque; el último botón abre el selector libre. */
export const COLORES_PRINCIPALES = [
  { nombre: 'Negro', valor: '#1c1917' },
  { nombre: 'Rojo', valor: '#dc2626' },
  { nombre: 'Naranja', valor: '#ea580c' },
  { nombre: 'Ámbar', valor: '#d97706' },
  { nombre: 'Verde', valor: '#16a34a' },
  { nombre: 'Turquesa', valor: '#0d9488' },
  { nombre: 'Celeste', valor: '#0284c7' },
  { nombre: 'Azul', valor: '#1d4ed8' },
  { nombre: 'Violeta', valor: '#7c3aed' },
  { nombre: 'Rosa', valor: '#db2777' },
  { nombre: 'Marrón', valor: '#78350f' },
] as const;

/**
 * Elige un color con un toque, o uno libre con el último botón. Con `opcional`, suma la opción
 * "Sin color" (valor null), para el color secundario.
 */
export function SelectorColor({
  valor,
  alCambiar,
  opcional,
  etiqueta = 'Color',
}: {
  valor: string | null;
  alCambiar: (v: string | null) => void;
  opcional?: boolean;
  etiqueta?: string;
}) {
  const libre = useRef<HTMLInputElement>(null);
  const actual = valor?.toLowerCase() ?? null;
  const esLibre = actual !== null && !COLORES_PRINCIPALES.some((c) => c.valor === actual);
  const muestra = 'relative flex aspect-square w-full items-center justify-center rounded-full transition hover:scale-105 active:scale-95';
  const elegidoRing = 'ring-2 ring-offset-2 ring-[var(--marca-tinta)]';
  return (
    <div role="radiogroup" aria-label={etiqueta} className="grid grid-cols-6 gap-2.5">
      {opcional && (
        <button
          type="button"
          role="radio"
          aria-checked={actual === null}
          aria-label="Sin color"
          title="Sin color"
          onClick={() => alCambiar(null)}
          className={`${muestra} bg-white text-stone-400 ring-1 ring-stone-300 ${actual === null ? elegidoRing : ''}`}
        >
          <Icono nombre="cruz" className="h-5 w-5" />
        </button>
      )}
      {COLORES_PRINCIPALES.map((c) => {
        const elegido = c.valor === actual;
        return (
          <button
            key={c.valor}
            type="button"
            role="radio"
            aria-checked={elegido}
            aria-label={c.nombre}
            title={c.nombre}
            onClick={() => alCambiar(c.valor)}
            style={{ background: c.valor, color: textoSobre(c.valor) }}
            className={`${muestra} ${elegido ? elegidoRing : 'shadow-sm'}`}
          >
            {elegido && <Icono nombre="check" className="h-5 w-5" />}
          </button>
        );
      })}
      <button
        type="button"
        role="radio"
        aria-checked={esLibre}
        aria-label="Color personalizado"
        title="Personalizado"
        onClick={() => libre.current?.click()}
        style={
          esLibre && valor
            ? { background: valor, color: textoSobre(valor) }
            : { background: 'conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)' }
        }
        className={`${muestra} ${esLibre ? elegidoRing : 'shadow-sm'}`}
      >
        <span className={`flex h-6 w-6 items-center justify-center rounded-full ${esLibre ? '' : 'bg-white text-tinta shadow'}`}>
          <Icono nombre={esLibre ? 'check' : 'mas'} className="h-4 w-4" />
        </span>
        <input ref={libre} type="color" value={valor ?? '#1c1917'} onChange={(e) => alCambiar(e.target.value)} className="sr-only" tabIndex={-1} />
      </button>
    </div>
  );
}

/**
 * Campo que abre un modal con buscador para elegir de una lista. Si lo buscado no está,
 * ofrece usarlo tal cual (para rubros poco comunes).
 */
export function SelectorBuscable({
  etiqueta,
  valor,
  opciones,
  alCambiar,
  icono,
  maximo = 60,
}: {
  etiqueta: string;
  valor: string;
  opciones: readonly string[];
  alCambiar: (v: string) => void;
  icono?: NombreIcono;
  maximo?: number;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const normal = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const b = normal(busqueda);
  const filtradas = opciones.filter((o) => normal(o).includes(b));
  const libre = busqueda.trim().slice(0, maximo);
  const ofrecerLibre = libre.length > 1 && !opciones.some((o) => normal(o) === b);

  function elegir(v: string) {
    alCambiar(v);
    setAbierto(false);
    setBusqueda('');
  }

  return (
    <div>
      <span className="mb-2 block text-[15px] font-medium text-stone-700">{etiqueta}</span>
      <button type="button" onClick={() => setAbierto(true)} className={`${claseCampo} flex items-center gap-2 text-left`}>
        {icono && <Icono nombre={icono} className="h-5 w-5 shrink-0 text-stone-400" />}
        <span className={`min-w-0 flex-1 truncate ${valor ? '' : 'text-stone-400'}`}>{valor || 'Elegir…'}</span>
        <Icono nombre="chevron" className="h-4 w-4 shrink-0 rotate-90 text-stone-400" />
      </button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={<h2 className="text-lg font-semibold">{etiqueta}</h2>}>
        <span className="relative block">
          <Icono nombre="buscar" className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-stone-400" />
          <input
            autoFocus
            type="search"
            placeholder="Buscar…"
            maxLength={maximo}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (filtradas[0]) elegir(filtradas[0]);
              else if (ofrecerLibre) elegir(libre);
            }}
            className={`${claseCampo} pl-12`}
          />
        </span>
        <ul className="-mx-2 mt-3 max-h-[50dvh] overflow-y-auto">
          {ofrecerLibre && (
            <li>
              <button type="button" onClick={() => elegir(libre)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-stone-100">
                <Icono nombre="mas" className="h-5 w-5 text-stone-400" />
                <span>
                  Usar «<b>{libre}</b>»
                </span>
              </button>
            </li>
          )}
          {filtradas.map((o) => (
            <li key={o}>
              <button
                type="button"
                onClick={() => elegir(o)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-stone-100 ${o === valor ? 'font-semibold' : ''}`}
              >
                <span className="flex-1">{o}</span>
                {o === valor && <Icono nombre="check" className="h-5 w-5 text-[var(--marca-tinta)]" />}
              </button>
            </li>
          ))}
          {filtradas.length === 0 && !ofrecerLibre && <li className="px-3 py-3 text-sm text-stone-500">Sin resultados</li>}
        </ul>
      </Modal>
    </div>
  );
}
