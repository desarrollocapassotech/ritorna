import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet } from 'react-router';
import { gestionRepo } from '../../repos/gestion.ts';
import { ErrorHttp, mensajeDeError } from '../../repos/http.ts';
import { useSinIndexar } from '../../componentes/SinIndexar.tsx';
import { CampoContrasena } from '../../componentes/Acceso.tsx';
import { Aviso, Boton, Cargando, LogoRitorna } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';

/** Admin de comercios: pide la contraseña y, con sesión, muestra la pantalla que toque. */
export function LayoutGestion() {
  useSinIndexar();
  const [estado, setEstado] = useState<'cargando' | 'sin_sesion' | 'ok'>('cargando');

  const verificar = useCallback(() => {
    gestionRepo
      .sesion()
      .then(() => setEstado('ok'))
      .catch(() => setEstado('sin_sesion'));
  }, []);
  useEffect(() => {
    document.title = 'Comercios · Ritorna';
    verificar();
  }, [verificar]);

  // Si la sesión vence en medio de una acción, vuelve a pedir la contraseña.
  useEffect(() => {
    const alRechazar = (ev: PromiseRejectionEvent) => {
      if (ev.reason instanceof ErrorHttp && ev.reason.status === 401) setEstado('sin_sesion');
    };
    window.addEventListener('unhandledrejection', alRechazar);
    return () => window.removeEventListener('unhandledrejection', alRechazar);
  }, []);

  if (estado === 'cargando') return <Cargando />;
  if (estado === 'sin_sesion') return <EntrarGestion alEntrar={() => setEstado('ok')} />;

  async function salir() {
    await gestionRepo.salir().catch(() => undefined);
    setEstado('sin_sesion');
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link to="/gestion" className="flex items-center gap-2">
            <LogoRitorna variante="r" className="h-7" />
            <span className="font-semibold tracking-tight">Comercios</span>
          </Link>
          <button type="button" onClick={() => void salir()} className="ml-auto flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100">
            <Icono nombre="salir" className="h-4 w-4" />
            Salir
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-6">
        <Outlet />
      </main>
    </div>
  );
}

function EntrarGestion({ alEntrar }: { alEntrar: () => void }) {
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await gestionRepo.entrar(contrasena);
      alEntrar();
    } catch (err) {
      setError(mensajeDeError(err));
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <LogoRitorna className="mx-auto h-9" />
      <div className="text-center">
        <h1 className="text-xl font-bold tracking-tight">Admin de comercios</h1>
        <p className="mt-1 text-sm text-stone-500">Solo para el equipo de Ritorna.</p>
      </div>
      <form onSubmit={entrar} className="space-y-4">
        <CampoContrasena valor={contrasena} alCambiar={setContrasena} />
        {error && <Aviso>{error}</Aviso>}
        <Boton type="submit" variante="oscuro" grande icono="flecha" className="w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Boton>
      </form>
    </main>
  );
}
