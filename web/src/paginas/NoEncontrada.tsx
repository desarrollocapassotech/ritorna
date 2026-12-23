import { Link } from 'react-router';

export function NoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-bold">Página no encontrada</h1>
      <Link to="/" className="mt-4 text-stone-600 underline">
        Ir al inicio
      </Link>
    </main>
  );
}
