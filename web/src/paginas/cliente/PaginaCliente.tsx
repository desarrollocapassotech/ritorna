import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { SLUG_EJEMPLO, type ComercioPublico, type Tarjeta } from '@ritorna/shared/web';
import { clienteFinalRepo, tokenCliente } from '../../repos/clienteFinal.ts';
import { ErrorHttp, mensajeDeError } from '../../repos/http.ts';
import { usePolling } from '../../hooks/usePolling.ts';
import { useSinIndexar } from '../../componentes/SinIndexar.tsx';
import { Aviso, BarraAccion, Boton, Cargando, conMarca, HechoConRitorna } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';
import { Registro } from './Registro.tsx';
import { VistaTarjeta } from './VistaTarjeta.tsx';

const ESPERA_MAXIMA_MS = 10 * 60_000;

type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'no_encontrado' }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'registro'; aviso?: string }
  | { tipo: 'pendiente' }
  | { tipo: 'tarjeta'; tarjeta: Extract<Tarjeta, { estado: 'activo' }> };

export function PaginaCliente() {
  useSinIndexar();
  const slug = useParams().slug ?? '';
  const [comercio, setComercio] = useState<ComercioPublico | null>(null);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });

  const cargarTarjeta = useCallback(async () => {
    const token = tokenCliente.leer(slug);
    if (!token) return setEstado({ tipo: 'registro' });
    try {
      const t = await clienteFinalRepo.tarjeta(slug, token);
      if (t.estado === 'activo') setEstado({ tipo: 'tarjeta', tarjeta: t });
      else if (t.estado === 'pendiente') setEstado({ tipo: 'pendiente' });
      else {
        tokenCliente.borrar(slug);
        setEstado({ tipo: 'registro', aviso: 'El comercio no aprobó este teléfono. Podés volver a intentarlo.' });
      }
    } catch (e) {
      if (e instanceof ErrorHttp && e.status === 401) {
        tokenCliente.borrar(slug);
        setEstado({ tipo: 'registro' });
      } else setEstado((prev) => (prev.tipo === 'cargando' ? { tipo: 'error', mensaje: mensajeDeError(e) } : prev));
    }
  }, [slug]);

  useEffect(() => {
    let vivo = true;
    clienteFinalRepo
      .comercio(slug)
      .then((c) => {
        if (!vivo) return;
        setComercio(c);
        document.title = c.nombre;
        return cargarTarjeta();
      })
      .catch((e) => {
        if (!vivo) return;
        if (e instanceof ErrorHttp && e.status === 404) setEstado({ tipo: 'no_encontrado' });
        else setEstado({ tipo: 'error', mensaje: mensajeDeError(e) });
      });
    return () => {
      vivo = false;
    };
  }, [slug, cargarTarjeta]);

  // Mientras espera una aprobación (sello o teléfono), consulta solo con la pestaña visible
  // y como mucho 10 minutos: después ofrece un botón, para no tener la base despierta.
  const esperando =
    estado.tipo === 'pendiente' || (estado.tipo === 'tarjeta' && estado.tarjeta.visitaHoy === 'pendiente');
  const [esperaVencida, setEsperaVencida] = useState(false);
  useEffect(() => {
    setEsperaVencida(false);
    if (!esperando) return;
    const t = setTimeout(() => setEsperaVencida(true), ESPERA_MAXIMA_MS);
    return () => clearTimeout(t);
  }, [esperando]);
  usePolling(cargarTarjeta, esperando && !esperaVencida);
  const botonActualizar = esperando && esperaVencida && (
    <BarraAccion>
      <Boton variante="claro" grande icono="refrescar" className="w-full" onClick={() => void cargarTarjeta()}>
        Actualizar
      </Boton>
    </BarraAccion>
  );

  if (estado.tipo === 'no_encontrado') {
    return (
      <Marco>
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-stone-100 text-stone-400">
            <Icono nombre="tienda" className="h-8 w-8" />
          </span>
          <h1 className="text-xl font-semibold">Comercio no encontrado</h1>
        </div>
      </Marco>
    );
  }
  if (!comercio || estado.tipo === 'cargando') return <Cargando />;

  return (
    <Marco comercio={comercio}>
      {estado.tipo === 'error' && <Aviso>{estado.mensaje}</Aviso>}
      {estado.tipo === 'registro' && (
        <Registro slug={slug} comercio={comercio} aviso={estado.aviso} alTerminar={cargarTarjeta} />
      )}
      {estado.tipo === 'pendiente' && (
        <div className="flex flex-col items-center gap-5 rounded-3xl bg-white px-6 py-10 text-center shadow-sm ring-1 ring-black/5">
          <span className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--marca)] text-[var(--marca-texto)] shadow-lg shadow-black/10">
            <Icono nombre="celular" className="h-9 w-9" />
            <span className="absolute -right-2 -bottom-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-tinta shadow ring-1 ring-black/5">
              <Icono nombre="reloj" className={`h-4 w-4 ${esperaVencida ? '' : 'animate-pulse'}`} />
            </span>
          </span>
          <h2 className="text-xl font-semibold leading-snug tracking-tight">Pedile al comercio que apruebe este teléfono</h2>
          {botonActualizar}
        </div>
      )}
      {estado.tipo === 'tarjeta' && (
        <>
          <VistaTarjeta slug={slug} tarjeta={estado.tarjeta} alCambiar={cargarTarjeta} />
          {botonActualizar}
        </>
      )}
    </Marco>
  );
}

function Marco({ comercio, children }: { comercio?: ComercioPublico; children: React.ReactNode }) {
  return (
    <div style={comercio ? conMarca(comercio.colorPrimario, comercio.colorSecundario) : undefined} className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-5 pb-32">
        {comercio && (
          <header className="mb-6 flex items-center gap-3">
            {comercio.logoUrl ? (
              <img src={comercio.logoUrl} alt="" className="h-12 w-12 rounded-2xl object-cover shadow-sm ring-1 ring-black/5" />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--marca)] text-xl font-bold text-[var(--marca-texto)] shadow-sm">
                {comercio.nombre.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight tracking-tight">{comercio.nombre}</h1>
              <p className="text-sm text-stone-500">{comercio.rubro}</p>
            </div>
          </header>
        )}
        {comercio?.slug === SLUG_EJEMPLO && (
          <p className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 ring-inset">
            <Icono nombre="sello" className="h-4 w-4 shrink-0" />
            Tarjeta de ejemplo: el sello se suma solo.
          </p>
        )}
        <main className="flex-1">{children}</main>
        <HechoConRitorna />
      </div>
    </div>
  );
}
