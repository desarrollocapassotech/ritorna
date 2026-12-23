import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import type { ComercioPublico, Tarjeta } from '@ritorna/shared/web';
import { clienteFinalRepo, tokenCliente } from '../../repos/clienteFinal.ts';
import { ErrorHttp, mensajeDeError } from '../../repos/http.ts';
import { usePolling } from '../../hooks/usePolling.ts';
import { useSinIndexar } from '../../componentes/SinIndexar.tsx';
import { Aviso, Cargando, conMarca, HechoConRitorna } from '../../componentes/ui.tsx';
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
    <button type="button" onClick={() => void cargarTarjeta()} className="mt-4 w-full py-2 text-sm text-stone-600 underline">
      Actualizar
    </button>
  );

  if (estado.tipo === 'no_encontrado') {
    return (
      <Marco>
        <div className="py-24 text-center">
          <h1 className="text-2xl font-bold">Comercio no encontrado</h1>
          <p className="mt-2 text-stone-600">Revisá el código QR o pedile el link al comercio.</p>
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
        <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-stone-200">
          <h2 className="text-xl font-bold">Pedile al comercio que apruebe este teléfono</h2>
          <p className="mt-2 text-stone-600">
            Ya tenías una tarjeta con este número. Para cuidar tus datos, el comercio la tiene que aprobar con vos presente.
          </p>
          {!esperaVencida && <p className="mt-4 text-sm text-stone-500">Esta pantalla se actualiza sola.</p>}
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
    <div style={comercio ? conMarca(comercio.colorPrimario) : undefined} className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-6">
        {comercio && (
          <header className="mb-6 flex items-center gap-3">
            {comercio.logoUrl ? (
              <img src={comercio.logoUrl} alt="" className="h-14 w-14 rounded-2xl object-cover ring-1 ring-stone-200" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--marca)] text-2xl font-black text-white">
                {comercio.nombre.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-2xl font-black leading-tight">{comercio.nombre}</h1>
              <p className="text-sm text-stone-500">{comercio.rubro}</p>
            </div>
          </header>
        )}
        <main className="flex-1">{children}</main>
        <HechoConRitorna />
      </div>
    </div>
  );
}
