import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import type { SesionPanel } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { ErrorHttp, EVENTO_SUSPENDIDO, mensajeDeError } from '../../repos/http.ts';
import { useSinIndexar } from '../../componentes/SinIndexar.tsx';
import { Aviso, Boton, Cargando, conMarca, LogoRitorna } from '../../componentes/ui.tsx';
import { ContextoPanel } from './contexto.ts';
import { CuentaSuspendida } from '../../componentes/Suscripcion.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';

const secciones: { a: string; texto: string; icono: NombreIcono; fin?: boolean }[] = [
  { a: '/admin', texto: 'Inicio', icono: 'inicio', fin: true },
  { a: '/admin/clientes', texto: 'Clientes', icono: 'clientes' },
  { a: '/admin/escribir', texto: 'Avisar', icono: 'whatsapp' },
  { a: '/admin/qr', texto: 'QR', icono: 'qr' },
  { a: '/admin/configuracion', texto: 'Ajustes', icono: 'ajustes' },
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

  // El panel se puede instalar como app (en iPhone es necesario para recibir avisos).
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/manifest.webmanifest';
    document.head.appendChild(link);
    return () => link.remove();
  }, []);

  // Si una acción devuelve 401 (sesión cerrada o vencida), se muestra la pantalla de acceso.
  useEffect(() => {
    const alRechazar = (ev: PromiseRejectionEvent) => {
      if (ev.reason instanceof ErrorHttp && ev.reason.status === 401) setEstado('sin_sesion');
    };
    window.addEventListener('unhandledrejection', alRechazar);
    // Si lo suspendieron con el panel abierto, se recarga la sesión y queda solo el aviso.
    window.addEventListener(EVENTO_SUSPENDIDO, cargar);
    return () => {
      window.removeEventListener('unhandledrejection', alRechazar);
      window.removeEventListener(EVENTO_SUSPENDIDO, cargar);
    };
  }, [cargar]);

  if (estado === 'cargando') return <Cargando />;
  if (estado === 'sin_sesion')
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-5 px-6 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <Icono nombre="candado" className="h-8 w-8" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight">Entrá a tu panel</h1>
        <p className="text-sm text-stone-500">Con tu WhatsApp y tu contraseña.</p>
        <Link to="/entrar" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-tinta px-6 font-semibold text-white">
          Entrar
          <Icono nombre="flecha" className="h-5 w-5" />
        </Link>
        <LogoRitorna className="h-6 opacity-60" />
      </main>
    );
  if (estado === 'error' || !sesion)
    return (
      <main className="mx-auto max-w-sm space-y-4 px-6 py-24">
        <Aviso>{error}</Aviso>
        <Boton variante="oscuro" icono="refrescar" onClick={cargar}>
          Reintentar
        </Boton>
      </main>
    );

  if (sesion.suspendido)
    return (
      <CuentaSuspendida
        sesion={sesion}
        alSalir={() => void panelRepo.salir().finally(() => setEstado('sin_sesion'))}
      />
    );

  return (
    <ContextoPanel.Provider value={{ sesion, recargar: cargar }}>
      <div style={{ ...conMarca(sesion.comercio.colorPrimario, sesion.comercio.colorSecundario), '--alto-menu': 'calc(3.5rem + 1px + env(safe-area-inset-bottom))', '--seguro-abajo': '0px' } as React.CSSProperties} className="min-h-dvh pb-28">
        <header className="no-imprimir sticky top-0 z-10 border-b border-stone-200/70 bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
            {sesion.comercio.logoUrl ? (
              <img src={sesion.comercio.logoUrl} alt="" className="h-9 w-9 rounded-xl object-cover ring-1 ring-black/5" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--marca)] text-sm font-bold text-[var(--marca-texto)]">
                {sesion.comercio.nombre.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate font-semibold tracking-tight">{sesion.comercio.nombre}</span>
            <LogoRitorna variante="r" className="h-5 opacity-80" />
          </div>
        </header>
        <div className="mx-auto max-w-2xl px-4 py-6">
          <Outlet />
        </div>
        <nav className="no-imprimir fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {secciones.map((s) => (
              <li key={s.a}>
                <NavLink
                  to={s.a}
                  end={s.fin}
                  className={({ isActive }) =>
                    `flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                      isActive
                        ? 'text-[var(--marca-tinta)] shadow-[inset_0_2px_0_var(--marca)]'
                        : 'text-stone-500 hover:text-tinta'
                    }`
                  }
                >
                  <Icono nombre={s.icono} className="h-5 w-5" />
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
