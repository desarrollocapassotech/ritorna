import { useCallback, useEffect, useState } from 'react';
import type { ClienteFila } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, Boton } from '../../componentes/ui.tsx';
import { usePanel } from './contexto.ts';

const fecha = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });

export function Clientes() {
  const { sesion } = usePanel();
  const meta = sesion.programa.metaSellos;
  const [q, setQ] = useState('');
  const [lista, setLista] = useState<ClienteFila[] | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const cargar = useCallback(async (busqueda: string) => setLista(await panelRepo.clientes(busqueda)), []);

  useEffect(() => {
    const t = setTimeout(() => void cargar(q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, cargar]);

  async function accion(id: string, fn: () => Promise<string>) {
    setOcupado(id);
    setAviso(null);
    try {
      setAviso({ tipo: 'ok', texto: await fn() });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDeError(e) });
    } finally {
      setOcupado(null);
      await cargar(q);
    }
  }

  const sumar = (c: ClienteFila) =>
    accion(c.id, async () => {
      await panelRepo.sumarVisita(c.id);
      return `Visita sumada a ${c.nombre}.`;
    });

  const canjear = (c: ClienteFila) => {
    if (!window.confirm(`¿Canjear "${sesion.programa.premio}" para ${c.nombre}? Se descuentan ${meta} sellos.`)) return;
    void accion(c.id, async () => {
      const r = await panelRepo.canjear(c.id);
      return `Premio canjeado: ${r.premio} (canje n.º ${r.numero} de ${c.nombre}).`;
    });
  };

  const eliminar = (c: ClienteFila) => {
    if (!window.confirm(`¿Eliminar a ${c.nombre} y todos sus datos (sellos, visitas y canjes)? No se puede deshacer.`)) return;
    void accion(c.id, async () => {
      await panelRepo.eliminar(c.id);
      return `${c.nombre} fue eliminado.`;
    });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Clientes</h1>
      <input
        type="search"
        placeholder="Buscar por nombre o celular"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="block min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base outline-none focus:border-stone-500"
      />
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
      {!lista ? (
        <p className="text-stone-500">Cargando…</p>
      ) : lista.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-stone-500 ring-1 ring-stone-200">
          {q ? 'No hay clientes con esa búsqueda.' : 'Todavía no hay clientes. Imprimí el QR desde la pestaña QR.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {lista.map((c) => (
            <li key={c.id} className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">{c.nombre}</p>
                  <p className="text-sm text-stone-500">
                    {c.telefono.replace(/^549/, '')} · {c.ultimaVisita ? `última visita ${fecha(c.ultimaVisita)}` : 'sin visitas'}
                  </p>
                </div>
                <p className={`shrink-0 text-right text-lg font-black ${c.sellos >= meta ? 'text-[var(--marca)]' : ''}`}>
                  {Math.min(c.sellos, meta)}/{meta}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Boton
                  variante="claro"
                  disabled={ocupado === c.id || c.visitaHoy === 'aprobada'}
                  onClick={() => void sumar(c)}
                >
                  {c.visitaHoy === 'aprobada' ? 'Visita de hoy sumada' : c.visitaHoy === 'pendiente' ? 'Aprobar visita de hoy' : 'Sumar visita'}
                </Boton>
                {c.sellos >= meta && (
                  <Boton disabled={ocupado === c.id} onClick={() => canjear(c)}>
                    Canjear premio
                  </Boton>
                )}
                <Boton variante="peligro" className="ml-auto" disabled={ocupado === c.id} onClick={() => eliminar(c)}>
                  Eliminar
                </Boton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
