import { useCallback, useEffect, useState } from 'react';
import type { ClienteFila, Hito } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, Boton, Cargando, Modal, Vacio } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';
import { usePanel } from './contexto.ts';

const fecha = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
const telefonoVisible = (t: string) => t.replace(/^549/, '');

type Confirmar = { canjear: Hito } | 'eliminar' | null;

export function Clientes() {
  const { sesion } = usePanel();
  const meta = sesion.programa.metaSellos;
  const [q, setQ] = useState('');
  const [lista, setLista] = useState<ClienteFila[] | null>(null);
  const [elegido, setElegido] = useState<ClienteFila | null>(null);
  const [confirmar, setConfirmar] = useState<Confirmar>(null);
  const [ocupado, setOcupado] = useState(false);
  const [errorModal, setErrorModal] = useState('');
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const cargar = useCallback(async (busqueda: string) => setLista(await panelRepo.clientes(busqueda)), []);

  useEffect(() => {
    const t = setTimeout(() => void cargar(q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, cargar]);

  function abrir(c: ClienteFila) {
    setElegido(c);
    setConfirmar(null);
    setErrorModal('');
  }
  const cerrar = () => setElegido(null);

  /** Ejecuta la acción; si sale bien cierra el modal y muestra el resultado arriba de la lista. */
  async function accion(fn: () => Promise<string>) {
    setOcupado(true);
    setErrorModal('');
    try {
      const texto = await fn();
      setAviso({ tipo: 'ok', texto });
      cerrar();
    } catch (e) {
      setErrorModal(mensajeDeError(e));
    } finally {
      setOcupado(false);
      await cargar(q);
    }
  }

  return (
    <div className="space-y-4">
      <label className="relative block">
        <span className="sr-only">Buscar</span>
        <Icono nombre="buscar" className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          placeholder="Nombre o celular"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="block min-h-14 w-full rounded-2xl bg-white pr-4 pl-12 text-lg shadow-sm ring-1 ring-stone-300 ring-inset outline-none transition placeholder:text-stone-400 focus:ring-2 focus:ring-[var(--marca-tinta)]"
        />
      </label>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {!lista ? (
        <Cargando alto={false} />
      ) : lista.length === 0 ? (
        <Vacio icono={q ? 'buscar' : 'clientes'}>{q ? 'Sin resultados' : 'Todavía no hay clientes'}</Vacio>
      ) : (
        <ul className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
          {lista.map((c) => (
            <li key={c.id} className="border-b border-stone-100 last:border-b-0">
              <FilaCliente cliente={c} meta={meta} alTocar={() => abrir(c)} />
            </li>
          ))}
        </ul>
      )}

      {elegido && (
        <Modal
          abierto
          alCerrar={cerrar}
          titulo={
            <div className="flex items-center gap-3">
              <Avatar nombre={elegido.nombre} />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold tracking-tight">{elegido.nombre}</p>
                <p className="text-sm text-stone-500">{telefonoVisible(elegido.telefono)}</p>
              </div>
            </div>
          }
        >
          <DetalleCliente
            cliente={elegido}
            meta={meta}
            confirmar={confirmar}
            ocupado={ocupado}
            error={errorModal}
            setConfirmar={setConfirmar}
            alSumar={() =>
              accion(async () => {
                await panelRepo.sumarVisita(elegido.id);
                return `Sello sumado a ${elegido.nombre}`;
              })
            }
            alCanjear={(h) =>
              accion(async () => {
                const r = await panelRepo.canjear(elegido.id, h.final ? undefined : h.sellos);
                return `Premio canjeado: ${r.premio} · ${elegido.nombre}`;
              })
            }
            alEliminar={() =>
              accion(async () => {
                await panelRepo.eliminar(elegido.id);
                return `${elegido.nombre} fue eliminado`;
              })
            }
          />
        </Modal>
      )}
    </div>
  );
}

function Avatar({ nombre }: { nombre: string }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-stone-600">
      {nombre.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Barra de sellos con una marca en cada premio parcial. */
function Progreso({ sellos, meta, hitos = [] }: { sellos: number; meta: number; hitos?: Hito[] }) {
  return (
    <div className="relative h-1.5 overflow-hidden rounded-full bg-stone-100">
      <div className="h-full rounded-full bg-[var(--acento)] transition-all" style={{ width: `${(Math.min(sellos, meta) / meta) * 100}%` }} />
      {hitos
        .filter((h) => !h.final)
        .map((h) => (
          <span key={h.sellos} className="absolute top-0 h-full w-0.5 bg-white" style={{ left: `${(h.sellos / meta) * 100}%` }} />
        ))}
    </div>
  );
}

const hayPremio = (c: ClienteFila) => c.hitos.some((h) => h.estado === 'disponible');

function FilaCliente({ cliente: c, meta, alTocar }: { cliente: ClienteFila; meta: number; alTocar: () => void }) {
  const llego = hayPremio(c);
  return (
    <button type="button" onClick={alTocar} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-stone-50 active:bg-stone-100">
      <Avatar nombre={c.nombre} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-semibold">{c.nombre}</p>
          {llego && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--marca)] px-2 py-0.5 text-[11px] font-semibold text-[var(--marca-texto)]">
              <Icono nombre="premio" className="h-3 w-3" />
              Premio
            </span>
          )}
          {c.visitaHoy === 'pendiente' && <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" title="Sello pendiente" />}
        </div>
        <div className="mt-1.5 flex items-center gap-3">
          <div className="flex-1">
            <Progreso sellos={c.sellos} meta={meta} hitos={c.hitos} />
          </div>
          <span className="shrink-0 text-xs tabular-nums text-stone-500">
            <span className="font-semibold text-tinta">{Math.min(c.sellos, meta)}</span>/{meta}
          </span>
        </div>
      </div>
      <Icono nombre="chevron" className="h-5 w-5 text-stone-300" />
    </button>
  );
}

function DetalleCliente(props: {
  cliente: ClienteFila;
  meta: number;
  confirmar: Confirmar;
  ocupado: boolean;
  error: string;
  setConfirmar: (c: Confirmar) => void;
  alSumar: () => void;
  alCanjear: (h: Hito) => void;
  alEliminar: () => void;
}) {
  const { cliente: c, meta, confirmar, ocupado } = props;
  const disponibles = c.hitos.filter((h) => h.estado === 'disponible');

  if (confirmar) {
    const hito = confirmar === 'eliminar' ? null : confirmar.canjear;
    const canje = hito !== null;
    return (
      <div className="space-y-4">
        <div className={`flex flex-col items-center gap-2 rounded-2xl px-4 py-6 text-center ${canje ? 'bg-stone-50' : 'bg-red-50'}`}>
          <Icono nombre={canje ? 'premio' : 'basura'} className={`h-8 w-8 ${canje ? 'text-[var(--acento-tinta)]' : 'text-red-600'}`} />
          <p className="font-semibold">{hito ? `¿Canjear ${hito.premio}?` : `¿Eliminar a ${c.nombre}?`}</p>
          <p className="text-sm text-stone-500">
            {!hito
              ? 'Se borran sus sellos, visitas y canjes. No se puede deshacer.'
              : hito.final
                ? `Se descuentan ${meta} sellos y empieza una tarjeta nueva`
                : 'No descuenta sellos: se usa una vez por tarjeta'}
          </p>
        </div>
        {props.error && <Aviso>{props.error}</Aviso>}
        <div className="grid grid-cols-2 gap-2">
          <Boton variante="claro" grande disabled={ocupado} onClick={() => props.setConfirmar(null)}>
            Volver
          </Boton>
          <Boton
            variante={canje ? 'marca' : 'peligro'}
            grande
            icono={canje ? 'check' : 'basura'}
            disabled={ocupado}
            onClick={hito ? () => props.alCanjear(hito) : props.alEliminar}
            className={canje ? '' : '!bg-red-600 !text-white !ring-0 hover:!bg-red-700'}
          >
            {canje ? 'Canjear' : 'Eliminar'}
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-stone-50 p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-sm text-stone-500">Sellos</p>
          <p className="text-sm tabular-nums text-stone-500">
            <span className="text-2xl font-bold text-tinta">{Math.min(c.sellos, meta)}</span> / {meta}
          </p>
        </div>
        <div className="mt-2">
          <Progreso sellos={c.sellos} meta={meta} hitos={c.hitos} />
        </div>
        {c.hitos.length > 1 && (
          <ul className="mt-3 space-y-1.5">
            {c.hitos.map((h) => (
              <li key={h.sellos} className={`flex items-center gap-2 text-sm ${h.estado === 'bloqueado' ? 'text-stone-500' : ''}`}>
                <span className="w-6 shrink-0 text-right font-semibold tabular-nums">{h.sellos}</span>
                <Icono nombre="premio" className="h-4 w-4 shrink-0 text-stone-400" />
                <span className={`min-w-0 flex-1 truncate ${h.estado === 'usado' ? 'line-through' : ''}`}>{h.premio}</span>
                {h.estado === 'usado' && <span className="text-xs text-stone-500">Usado</span>}
                {h.estado === 'disponible' && <span className="text-xs font-semibold text-[var(--acento-tinta)]">Listo</span>}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-sm text-stone-500">
          <Icono nombre="reloj" className="h-4 w-4" />
          {c.ultimaVisita ? `Última visita: ${fecha(c.ultimaVisita)}` : 'Sin visitas'}
        </p>
      </div>

      {props.error && <Aviso>{props.error}</Aviso>}

      <div className="space-y-2">
        {disponibles.map((h) => (
          <Boton key={h.sellos} grande icono="premio" className="w-full" disabled={ocupado} onClick={() => props.setConfirmar({ canjear: h })}>
            <span className="truncate">Canjear {h.premio}</span>
          </Boton>
        ))}
        <Boton
          grande
          variante={disponibles.length > 0 || c.visitaHoy === 'aprobada' ? 'claro' : 'marca'}
          icono={c.visitaHoy === 'aprobada' ? 'check' : 'mas'}
          className="w-full"
          disabled={ocupado || c.visitaHoy === 'aprobada'}
          onClick={props.alSumar}
        >
          {c.visitaHoy === 'aprobada' ? 'Ya tiene el sello de hoy' : c.visitaHoy === 'pendiente' ? 'Aprobar sello de hoy' : 'Sumar sello'}
        </Boton>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => props.setConfirmar('eliminar')}
          className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-red-600 transition hover:text-red-700 disabled:opacity-40"
        >
          <Icono nombre="basura" className="h-4 w-4" />
          Eliminar cliente
        </button>
      </div>
    </div>
  );
}
