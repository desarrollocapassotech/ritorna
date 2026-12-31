import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import type { SesionPanel } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { ErrorHttp, EVENTO_SUSPENDIDO, mensajeDeError } from '../../repos/http.ts';
import { useSinIndexar } from '../../componentes/SinIndexar.tsx';
import { Aviso, Boton, BotonIcono, Cargando, conMarca, LogoRitorna } from '../../componentes/ui.tsx';
import { ContextoPanel } from './contexto.ts';
import { CuentaSuspendida, pruebaVencida } from '../../componentes/Suscripcion.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';
import { sincronizarPush } from '../../utiles/push.ts';

type Seccion = { a: string; texto: string; icono: NombreIcono; fin?: boolean };

// Menú inferior: solo las cuatro de uso diario, más grandes.
const seccionesInferiores: Seccion[] = [
  { a: '/admin', texto: 'Inicio', icono: 'inicio', fin: true },
  { a: '/admin/clientes', texto: 'Clientes', icono: 'clientes' },
  { a: '/admin/escribir', texto: 'Avisar', icono: 'whatsapp' },
  { a: '/admin/qr', texto: 'QR', icono: 'qr' },
];
// Menú lateral: todas las secciones.
const todasLasSecciones: Seccion[] = [...seccionesInferiores, { a: '/admin/configuracion', texto: 'Ajustes', icono: 'ajustes' }];

export function LayoutPanel() {
  useSinIndexar();
  const [sesion, setSesion] = useState<SesionPanel | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'sin_sesion' | 'error' | 'ok'>('cargando');
  const [error, setError] = useState('');
  const [menuAbierto, setMenuAbierto] = useState(false);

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

  // Con avisos ya activados en este navegador, que la suscripción quede en la sesión actual.
  useEffect(() => {
    if (estado === 'ok') sincronizarPush().catch(() => {});
  }, [estado]);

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

  if (sesion.suspendido || pruebaVencida(sesion.suscripcion))
    return (
      <CuentaSuspendida
        sesion={sesion}
        motivo={sesion.suspendido ? 'suspendida' : 'prueba'}
        alSalir={() => void panelRepo.salir().finally(() => setEstado('sin_sesion'))}
      />
    );

  return (
    <ContextoPanel.Provider value={{ sesion, recargar: cargar }}>
      <div style={{ ...conMarca(sesion.comercio.colorPrimario, sesion.comercio.colorSecundario), '--alto-menu': 'calc(4rem + 1px + env(safe-area-inset-bottom))', '--seguro-abajo': '0px' } as React.CSSProperties} className="min-h-dvh pb-28">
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
            <BotonIcono icono="menu" etiqueta="Menú" className="shadow-none ring-0" onClick={() => setMenuAbierto(true)} />
          </div>
        </header>
        <div className="mx-auto max-w-2xl px-4 py-6">
          <Outlet />
        </div>
        <nav className="no-imprimir fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto grid max-w-md grid-cols-4">
            {seccionesInferiores.map((s) => (
              <li key={s.a}>
                <NavLink
                  to={s.a}
                  end={s.fin}
                  className={({ isActive }) =>
                    `flex h-16 flex-col items-center justify-center gap-1 text-[13px] font-semibold transition ${
                      isActive
                        ? 'text-[var(--marca-tinta)] shadow-[inset_0_3px_0_var(--marca)]'
                        : 'text-stone-500 hover:text-tinta'
                    }`
                  }
                >
                  <Icono nombre={s.icono} className="h-6 w-6" />
                  {s.texto}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <MenuLateral
          abierto={menuAbierto}
          alCerrar={() => setMenuAbierto(false)}
          nombre={sesion.comercio.nombre}
          alSalir={() => void panelRepo.salir().finally(() => setEstado('sin_sesion'))}
        />
      </div>
    </ContextoPanel.Provider>
  );
}

/** Menú lateral con todas las secciones, Ajustes y Cerrar sesión. */
function MenuLateral({
  abierto,
  alCerrar,
  nombre,
  alSalir,
}: {
  abierto: boolean;
  alCerrar: () => void;
  nombre: string;
  alSalir: () => void;
}) {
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
      aria-label="Menú"
      className="m-0 h-dvh max-h-none w-[82vw] max-w-xs bg-transparent p-0 backdrop:bg-black/40 open:animate-[desdeIzquierda_180ms_ease-out]"
    >
      <div className="flex h-full flex-col bg-white pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-stone-200 px-4 pb-3">
          <span className="min-w-0 flex-1 truncate font-semibold tracking-tight">{nombre}</span>
          <BotonIcono icono="cruz" etiqueta="Cerrar" className="h-9 w-9 shadow-none ring-0" onClick={alCerrar} />
        </div>
        <ul className="flex-1 space-y-1 overflow-y-auto p-2">
          {todasLasSecciones.map((s) => (
            <li key={s.a}>
              <NavLink
                to={s.a}
                end={s.fin}
                onClick={alCerrar}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-semibold transition ${
                    isActive ? 'bg-stone-100 text-[var(--marca-tinta)]' : 'text-stone-700 hover:bg-stone-50'
                  }`
                }
              >
                <Icono nombre={s.icono} className="h-5 w-5" />
                {s.texto}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="border-t border-stone-200 p-2">
          <button
            type="button"
            onClick={() => {
              if (!window.confirm('¿Cerrar sesión en este dispositivo?')) return;
              alCerrar();
              alSalir();
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-base font-semibold text-red-700 transition hover:bg-red-50"
          >
            <Icono nombre="salir" className="h-5 w-5" />
            Cerrar sesión
          </button>
          <LogoRitorna variante="r" className="mx-3 mt-3 h-4 opacity-50" />
        </div>
      </div>
    </dialog>
  );
}
