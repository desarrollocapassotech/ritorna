import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { ComercioGestion } from '@ritorna/shared/web';
import { gestionRepo } from '../../repos/gestion.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, BotonIcono, Caja, Cargando, Vacio } from '../../componentes/ui.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';
import { diasDePrueba, Estado, haceCuanto } from './utiles.tsx';

type Filtro = 'todos' | 'pendientes' | 'prueba' | 'vencida' | 'suspendidos';

export function ListaComercios() {
  const [lista, setLista] = useState<ComercioGestion[] | null>(null);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [cargando, setCargando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError('');
    try {
      setLista(await gestionRepo.comercios());
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }
  useEffect(() => void cargar(), []);

  const cuentas = useMemo(() => {
    const l = lista ?? [];
    return {
      todos: l.length,
      pendientes: l.filter((c) => c.pendiente).length,
      prueba: l.filter((c) => c.activo && diasDePrueba(c.creadoEn) > 0).length,
      vencida: l.filter((c) => c.activo && diasDePrueba(c.creadoEn) <= 0).length,
      suspendidos: l.filter((c) => !c.activo && !c.pendiente).length,
    };
  }, [lista]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const digitos = q.replace(/\D/g, '');
    return (lista ?? []).filter((c) => {
      if (filtro === 'prueba' && !(c.activo && diasDePrueba(c.creadoEn) > 0)) return false;
      if (filtro === 'vencida' && !(c.activo && diasDePrueba(c.creadoEn) <= 0)) return false;
      if (filtro === 'pendientes' && !c.pendiente) return false;
      if (filtro === 'suspendidos' && (c.activo || c.pendiente)) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.slug.includes(q) ||
        c.rubro.toLowerCase().includes(q) ||
        (digitos.length >= 3 && !!c.telefono?.includes(digitos))
      );
    });
  }, [lista, busqueda, filtro]);

  if (!lista && !error) return <Cargando alto={false} />;

  const filtros: { id: Filtro; texto: string }[] = [
    { id: 'todos', texto: 'Todos' },
    { id: 'pendientes', texto: 'Esperan suscripción' },
    { id: 'prueba', texto: 'En prueba' },
    { id: 'vencida', texto: 'Prueba terminada' },
    { id: 'suspendidos', texto: 'Suspendidos' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Comercios</h1>
        <BotonIcono icono="refrescar" etiqueta="Actualizar" disabled={cargando} className={cargando ? '[&>svg]:animate-spin' : ''} onClick={() => void cargar()} />
      </div>
      {error && <Aviso>{error}</Aviso>}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltro(f.id)}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset transition ${
              filtro === f.id ? 'bg-tinta text-white ring-tinta' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50'
            }`}
          >
            {f.texto}
            <span className={`tabular-nums ${filtro === f.id ? 'text-white/70' : 'text-stone-400'}`}>{cuentas[f.id]}</span>
          </button>
        ))}
      </div>

      <label className="relative block">
        <Icono nombre="buscar" className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          placeholder="Buscar por nombre, rubro o WhatsApp"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="min-h-12 w-full rounded-2xl border-0 bg-white pr-4 pl-12 shadow-sm ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-tinta"
        />
      </label>

      {visibles.length === 0 ? (
        <Vacio icono="tienda">{lista?.length ? 'Ningún comercio coincide' : 'Todavía no hay comercios'}</Vacio>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visibles.map((c) => (
            <li key={c.id}>
              <Link to={`/gestion/${c.id}`} className="block">
                <Caja className="space-y-3 p-4 transition hover:ring-stone-300">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{c.nombre}</p>
                      <p className="truncate text-sm text-stone-500">
                        {c.rubro} · /{c.slug}
                      </p>
                    </div>
                    <Estado c={c} />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Dato icono="clientes" valor={c.clientes} texto="Clientes" />
                    <Dato icono="sello" valor={c.visitas30} texto="Visitas 30 d" />
                    <Dato icono="premio" valor={c.canjes} texto="Premios" />
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-stone-500">
                    <Icono nombre="reloj" className="h-3.5 w-3.5" />
                    Panel usado {haceCuanto(c.ultimoUso)}
                    {!c.telefono && <span className="ml-auto font-medium text-amber-700">Sin contraseña</span>}
                  </p>
                </Caja>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Dato({ icono, valor, texto }: { icono: NombreIcono; valor: number; texto: string }) {
  return (
    <div className="rounded-xl bg-stone-50 px-3 py-2">
      <p className="flex items-center gap-1.5 text-lg font-bold tabular-nums">
        <Icono nombre={icono} className="h-4 w-4 text-stone-400" />
        {valor}
      </p>
      <p className="text-xs text-stone-500">{texto}</p>
    </div>
  );
}
