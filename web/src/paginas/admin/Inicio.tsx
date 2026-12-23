import { useCallback, useEffect, useRef, useState } from 'react';
import type { Pendientes, Resumen } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { ErrorHttp, mensajeDeError } from '../../repos/http.ts';
import { usePolling } from '../../hooks/usePolling.ts';
import { Aviso, BotonIcono, Caja, Cargando, Vacio } from '../../componentes/ui.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';
import { InvitacionAvisos } from '../../componentes/AvisosPush.tsx';
import { alRecibirNovedad } from '../../utiles/push.ts';
import { Link } from 'react-router';
import { usePanel } from './contexto.ts';
import { AvisoSuscripcion } from '../../componentes/Suscripcion.tsx';

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

export function Inicio() {
  const { sesion } = usePanel();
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
  // Si llega un aviso push con el panel abierto, se actualiza sin esperar el sondeo.
  useEffect(() => alRecibirNovedad(() => void Promise.all([cargarPendientes(), cargarResumen()])), [cargarPendientes, cargarResumen]);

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
  const cantidad = pendientes ? pendientes.visitas.length + pendientes.dispositivos.length : 0;

  return (
    <div className="space-y-6">
      {!sesion.acceso && (
        <Link to="/admin/configuracion" className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Icono nombre="candado" className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Creá tu contraseña</span>
            <span className="block text-xs text-stone-500">Para entrar desde otro celular si perdés este</span>
          </span>
          <Icono nombre="chevron" className="h-5 w-5 text-stone-400" />
        </Link>
      )}
      <AvisoSuscripcion suscripcion={sesion.suscripcion} />
      <InvitacionAvisos />
      <section className="grid grid-cols-3 gap-3">
        <Contador icono="clientes" valor={resumen?.clientes} texto="Clientes" />
        <Contador icono="sello" valor={resumen?.visitasMes} texto="Visitas del mes" />
        <Contador icono="premio" valor={resumen?.canjes} texto="Premios" />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            Pendientes
            {cantidad > 0 && (
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--marca)] px-2 text-xs font-bold text-[var(--marca-texto)]">
                {cantidad}
              </span>
            )}
          </h1>
          <BotonIcono icono="refrescar" etiqueta="Actualizar" disabled={actualizando} className={actualizando ? '[&>svg]:animate-spin' : ''} onClick={() => void actualizar()} />
        </div>
        {error && <Aviso>{error}</Aviso>}
        {!pendientes ? (
          <Cargando alto={false} />
        ) : !hayPendientes ? (
          <Vacio icono="check">Todo al día</Vacio>
        ) : (
          <ul className="space-y-3">
            {pendientes.visitas.map((v) => (
              <Fila
                key={v.id}
                icono="sello"
                titulo={v.nombre}
                detalle={`…${v.finalTelefono} · ${hora(v.creadaEn)}`}
                ocupado={ocupado === v.id}
                alAprobar={() => resolver('visita', v.id, true)}
                alRechazar={() => resolver('visita', v.id, false)}
              />
            ))}
            {pendientes.dispositivos.map((d) => (
              <Fila
                key={d.id}
                icono="celular"
                titulo={d.nombre}
                detalle={`Celular nuevo · …${d.finalTelefono}`}
                nota="Aprobalo solo con la persona presente"
                ocupado={ocupado === d.id}
                alAprobar={() => resolver('dispositivo', d.id, true)}
                alRechazar={() => resolver('dispositivo', d.id, false)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Fila(props: {
  icono: NombreIcono;
  titulo: string;
  detalle: string;
  nota?: string;
  ocupado: boolean;
  alAprobar: () => void;
  alRechazar: () => void;
}) {
  return (
    <li>
      <Caja className="flex items-center gap-3 p-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-[var(--acento-tinta)]">
          <Icono nombre={props.icono} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{props.titulo}</p>
          <p className="truncate text-sm text-stone-500">{props.detalle}</p>
          {props.nota && (
            <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-700">
              <Icono nombre="alerta" className="h-3.5 w-3.5" />
              {props.nota}
            </p>
          )}
        </div>
        <BotonIcono icono="cruz" etiqueta="Rechazar" disabled={props.ocupado} onClick={props.alRechazar} />
        <BotonIcono icono="check" etiqueta="Aprobar" variante="marca" disabled={props.ocupado} onClick={props.alAprobar} />
      </Caja>
    </li>
  );
}

function Contador({ icono, valor, texto }: { icono: NombreIcono; valor: number | undefined; texto: string }) {
  return (
    <Caja className="p-4">
      <Icono nombre={icono} className="h-5 w-5 text-[var(--acento-tinta)]" />
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight">{valor ?? '–'}</p>
      <p className="text-xs text-stone-500">{texto}</p>
    </Caja>
  );
}
