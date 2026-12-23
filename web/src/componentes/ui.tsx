import { Link } from 'react-router';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { MARCA } from '@ritorna/shared/web';

type Variante = 'marca' | 'claro' | 'peligro' | 'oscuro';

const estilos: Record<Variante, string> = {
  marca: 'bg-[var(--marca)] text-white hover:opacity-90',
  oscuro: 'bg-stone-900 text-white hover:bg-stone-800',
  claro: 'bg-white text-stone-800 ring-1 ring-stone-300 hover:bg-stone-100',
  peligro: 'bg-white text-red-700 ring-1 ring-red-300 hover:bg-red-50',
};

export function Boton({
  variante = 'marca',
  grande,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; grande?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        grande ? 'min-h-14 px-6 text-lg' : 'min-h-11 px-4 text-sm'
      } ${estilos[variante]} ${className}`}
    />
  );
}

export function Campo({ etiqueta, ayuda, ...props }: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-stone-700">{etiqueta}</span>
      <input
        {...props}
        className="block min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base outline-none focus:border-stone-500 focus:ring-2 focus:ring-[var(--marca)]/30 disabled:bg-stone-100"
      />
      {ayuda && <span className="mt-1 block text-xs text-stone-500">{ayuda}</span>}
    </label>
  );
}

export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const color = {
    error: 'bg-red-50 text-red-800 ring-red-200',
    ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    info: 'bg-stone-100 text-stone-700 ring-stone-200',
  }[tipo];
  return (
    <p role={tipo === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ring-1 ${color}`}>
      {children}
    </p>
  );
}

export function Cargando() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-stone-200 border-t-[var(--marca)]" />
    </div>
  );
}

export function HechoConRitorna() {
  return (
    <footer className="py-6 text-center text-xs text-stone-400">
      <Link to="/" className="hover:text-stone-600">
        {MARCA.hechoCon}
      </Link>
    </footer>
  );
}

/** Logo provisorio: solo el nombre en tipografía. */
export function LogoRitorna({ className = '' }: { className?: string }) {
  return <span className={`font-black tracking-tight ${className}`}>{MARCA.nombre}</span>;
}

/** Fija el color del comercio para la pantalla actual. */
export function conMarca(color: string) {
  return { '--marca': color } as React.CSSProperties;
}
