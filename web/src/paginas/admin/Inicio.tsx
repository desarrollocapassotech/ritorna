import { useCallback, useEffect, useRef, useState } from 'react';
import type { Pendientes, Resumen } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { ErrorHttp, mensajeDeError } from '../../repos/http.ts';
import { usePolling } from '../../hooks/usePolling.ts';
import { Aviso, Boton } from '../../componentes/ui.tsx';

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

export function Inicio() {
  const [pendientes, setPendientes] = useState<Pendientes | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState('');

  // El sondeo cada 15 s pregunta solo "¿hubo pedidos nuevos?" con un ticket firmado:
  // no despierta la base. La lista se pide a la base recién cuando hay algo nuevo.
  const sondeo = useRef({ ticket: '', visto: 0 });
  const [actualizando, setActualizando] = useState(false);

  const cargarPendientes = useCallback(async () => {
    const p = await panelRepo.pendientes();
    sondeo.current = { ticket: p.ticket, visto: p.ultima };
    setPendientes(p);
  }, []);
  const cargarResumen = useCallback(async () => {
    setResumen(await panelRepo.resumen());
  }, []);

  const sondear = useCallback(async () => {
    const { ticket, visto } = sondeo.current;
    // Sin ticket no se sondea: pedir la lista cada 15 s mantendría la base despierta. Queda el botón Actualizar.
    if (!ticket) return;
    try {
      const { ultima } = await panelRepo.novedades(ticket);
      if (ultima > visto) await Promise.all([cargarPendientes(), cargarResumen()]);
    } catch (e) {
      if (e instanceof ErrorHttp && e.status === 401) await cargarPendientes();
      else throw e;
    }
  }, [cargarPendientes, cargarResumen]);

  async function actualizar() {
    setActualizando(true);
    try {
      await Promise.all([cargarPendientes(), cargarResumen()]);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setActualizando(false);
    }
  }

  useEffect(() => {
    void cargarPendientes();
    void cargarResumen();
  }, [cargarPendientes, cargarResumen]);
  usePolling(sondear);

  async function resolver(tipo: 'visita' | 'dispositivo', id: string, aprobar: boolean) {
    setOcupado(id);
    setError('');
    try {
      if (tipo === 'visita') await panelRepo.resolverVisita(id, aprobar);
      else await panelRepo.resolverDispositivo(id, aprobar);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(null);
      await Promise.all([cargarPendientes(), cargarResumen()]);
    }
  }

  const hayPendientes = pendientes && (pendientes.visitas.length > 0 || pendientes.dispositivos.length > 0);

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Pendientes</h1>
          <Boton variante="claro" disabled={actualizando} onClick={() => void actualizar()}>
            {actualizando ? 'Actualizando…' : 'Actualizar'}
          </Boton>
        </div>
        {error && (
          <div className="mt-3">
            <Aviso>{error}</Aviso>
          </div>
        )}
        {!pendientes ? (
          <p className="mt-3 text-stone-500">Cargando…</p>
        ) : !hayPendientes ? (
          <p className="mt-3 rounded-2xl bg-white p-5 text-stone-500 ring-1 ring-stone-200">No hay pedidos. Se actualiza solo.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pendientes.visitas.map((v) => (
              <Fila
                key={v.id}
                titulo={v.nombre}
                detalle={`Pide su sello · …${v.finalTelefono} · ${hora(v.creadaEn)}`}
                ocupado={ocupado === v.id}
                alAprobar={() => resolver('visita', v.id, true)}
                alRechazar={() => resolver('visita', v.id, false)}
              />
            ))}
            {pendientes.dispositivos.map((d) => (
              <Fila
                key={d.id}
                titulo={d.nombre}
                detalle={`Quiere recuperar su tarjeta en otro teléfono · …${d.finalTelefono}. Aprobalo solo con la persona presente.`}
                ocupado={ocupado === d.id}
                alAprobar={() => resolver('dispositivo', d.id, true)}
                alRechazar={() => resolver('dispositivo', d.id, false)}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="grid grid-cols-3 gap-3">
        <Contador valor={resumen?.clientes} texto="Clientes" />
        <Contador valor={resumen?.visitasMes} texto="Visitas del mes" />
        <Contador valor={resumen?.canjes} texto="Premios canjeados" />
      </section>
    </div>
  );
}

function Fila(props: { titulo: string; detalle: string; ocupado: boolean; alAprobar: () => void; alRechazar: () => void }) {
  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <p className="text-lg font-semibold">{props.titulo}</p>
      <p className="text-sm text-stone-500">{props.detalle}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Boton variante="claro" disabled={props.ocupado} onClick={props.alRechazar}>
          Rechazar
        </Boton>
        <Boton disabled={props.ocupado} onClick={props.alAprobar}>
          Aprobar
        </Boton>
      </div>
    </li>
  );
}

function Contador({ valor, texto }: { valor: number | undefined; texto: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 text-center ring-1 ring-stone-200">
      <p className="text-2xl font-black">{valor ?? '–'}</p>
      <p className="text-xs text-stone-500">{texto}</p>
    </div>
  );
}
