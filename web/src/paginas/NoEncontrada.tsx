import { Link } from 'react-router';
import { Icono } from '../componentes/iconos.tsx';

export function NoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-7xl font-extrabold tracking-tight text-stone-300">404</p>
      <Link to="/" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-tinta px-5 font-semibold text-white shadow-sm transition hover:bg-stone-700">
        <Icono nombre="inicio" />
        Ir al inicio
      </Link>
    </main>
  );
}
