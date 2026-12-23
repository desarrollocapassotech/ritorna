import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import type { SesionPanel } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { ErrorHttp, mensajeDeError } from '../../repos/http.ts';
import { useSinIndexar } from '../../componentes/SinIndexar.tsx';
import { Aviso, Boton, Cargando, conMarca, LogoRitorna } from '../../componentes/ui.tsx';
import { ContextoPanel } from './contexto.ts';

const secciones = [
  { a: '/admin', texto: 'Inicio', fin: true },
  { a: '/admin/clientes', texto: 'Clientes' },
  { a: '/admin/escribir', texto: 'Escribir' },
  { a: '/admin/qr', texto: 'QR' },
  { a: '/admin/configuracion', texto: 'Ajustes' },
];

export function LayoutPanel() {
  useSinIndexar();
  const [sesion, setSesion] = useState<SesionPanel | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'sin_sesion' | 'error' | 'ok'>('cargando');
  const [error, setError] = useState('');

  const cargar = useCallback(() => {
    panelRepo
      .sesion()
      .then((s) => {
        setSesion(s);
        setEstado('ok');
        document.title = `${s.comercio.nombre} · Panel`;
      })
      .catch((e) => {
        if (e instanceof ErrorHttp && e.status === 401) setEstado('sin_sesion');
        else {
          setError(mensajeDeError(e));
          setEstado('error');
        }
      });
  }, []);

  useEffect(cargar, [cargar]);

  // Si una acción devuelve 401 (sesión cerrada o vencida), se muestra la pantalla de acceso.
  useEffect(() => {
    const alRechazar = (ev: PromiseRejectionEvent) => {
      if (ev.reason instanceof ErrorHttp && ev.reason.status === 401) setEstado('sin_sesion');
    };
    window.addEventListener('unhandledrejection', alRechazar);
    return () => window.removeEventListener('unhandledrejection', alRechazar);
  }, []);

  if (estado === 'cargando') return <Cargando />;
  if (estado === 'sin_sesion')
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
        <LogoRitorna className="text-3xl" />
        <h1 className="text-xl font-bold">Pedí un nuevo link de acceso</h1>
        <p className="text-stone-600">Tu sesión en este dispositivo venció o se cerró. Con un link nuevo entrás de nuevo al panel.</p>
      </main>
    );
  if (estado === 'error' || !sesion)
    return (
      <main className="mx-auto max-w-sm space-y-4 px-6 py-24">
        <Aviso>{error}</Aviso>
        <Boton variante="oscuro" onClick={cargar}>
          Reintentar
        </Boton>
      </main>
    );

  return (
    <ContextoPanel.Provider value={{ sesion, recargar: cargar }}>
      <div style={conMarca(sesion.comercio.colorPrimario)} className="min-h-dvh pb-24">
        <header className="no-imprimir sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
            <span className="truncate font-bold">{sesion.comercio.nombre}</span>
            <LogoRitorna className="text-sm text-stone-400" />
          </div>
        </header>
        <div className="mx-auto max-w-2xl px-4 py-5">
          <Outlet />
        </div>
        <nav className="no-imprimir fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto grid max-w-2xl grid-cols-5">
            {secciones.map((s) => (
              <li key={s.a}>
                <NavLink
                  to={s.a}
                  end={s.fin}
                  className={({ isActive }) =>
                    `flex min-h-14 items-center justify-center text-sm font-medium ${isActive ? 'text-[var(--marca)]' : 'text-stone-500'}`
                  }
                >
                  {s.texto}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </ContextoPanel.Provider>
  );
}
