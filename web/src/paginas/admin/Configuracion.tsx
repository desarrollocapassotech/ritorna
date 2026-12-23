import { useEffect, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Configuracion as Conf, SesionDispositivo } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, Boton, Campo } from '../../componentes/ui.tsx';
import { usePanel } from './contexto.ts';

export function Configuracion() {
  const { recargar } = usePanel();
  const [conf, setConf] = useState<Conf | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    panelRepo.configuracion().then(setConf, (e) => setAviso({ tipo: 'error', texto: mensajeDeError(e) }));
  }, []);

  if (!conf) return aviso ? <Aviso>{aviso.texto}</Aviso> : <p className="text-stone-500">Cargando…</p>;

  const c = conf.comercio;
  const p = conf.programa;
  const setC = (k: keyof Conf['comercio'], v: string | null) => setConf({ ...conf, comercio: { ...c, [k]: v } });
  const setP = (k: keyof Conf['programa'], v: string | number) => setConf({ ...conf, programa: { ...p, [k]: v } });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setAviso(null);
    try {
      const { slug: _slug, ...comercio } = c;
      setConf(await panelRepo.guardarConfiguracion({ comercio: { ...comercio, logoUrl: comercio.logoUrl || null }, programa: p }));
      setAviso({ tipo: 'ok', texto: 'Cambios guardados.' });
      recargar();
    } catch (err) {
      setAviso({ tipo: 'error', texto: mensajeDeError(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={guardar} className="space-y-4">
        <h1 className="text-xl font-bold">Tu comercio</h1>
        <Campo etiqueta="Nombre" required maxLength={80} value={c.nombre} onChange={(e) => setC('nombre', e.target.value)} />
        <Campo etiqueta="Rubro" required maxLength={60} value={c.rubro} onChange={(e) => setC('rubro', e.target.value)} />
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">Color</span>
          <input type="color" value={c.colorPrimario} onChange={(e) => setC('colorPrimario', e.target.value)} className="h-12 w-24 rounded-xl" />
        </label>
        <Campo
          etiqueta="Logo (link https, opcional)"
          type="url"
          value={c.logoUrl ?? ''}
          onChange={(e) => setC('logoUrl', e.target.value || null)}
        />
        <Campo
          etiqueta="Dirección de tu tarjeta"
          value={`/c/${c.slug}`}
          disabled
          ayuda="No se puede cambiar: los QR que ya imprimiste dejarían de funcionar."
        />

        <h2 className="pt-4 text-lg font-bold">Programa</h2>
        <Campo
          etiqueta="Sellos para el premio"
          type="number"
          min={1}
          max={50}
          required
          value={p.metaSellos}
          onChange={(e) => setP('metaSellos', Number(e.target.value))}
        />
        <Campo etiqueta="Premio" required maxLength={120} value={p.premio} onChange={(e) => setP('premio', e.target.value)} />
        <Campo
          etiqueta="Días sin venir para recordarle"
          type="number"
          min={1}
          max={365}
          required
          value={p.diasParaRecordar}
          onChange={(e) => setP('diasParaRecordar', Number(e.target.value))}
        />
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">Mensaje de recordatorio</span>
          <textarea
            required
            maxLength={500}
            rows={3}
            value={p.mensajeRecordatorio}
            onChange={(e) => setP('mensajeRecordatorio', e.target.value)}
            className="block w-full rounded-xl border border-stone-300 bg-white p-3 text-base outline-none focus:border-stone-500"
          />
          <span className="mt-1 block text-xs text-stone-500">Podés usar {'{nombre}'}, {'{comercio}'} y {'{dias}'}.</span>
        </label>
        {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
        <Boton type="submit" grande className="w-full" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </Boton>
      </form>
      <Dispositivos />
    </div>
  );
}

function Dispositivos() {
  const [sesiones, setSesiones] = useState<SesionDispositivo[] | null>(null);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');

  const cargar = () => panelRepo.sesiones().then(setSesiones, (e) => setError(mensajeDeError(e)));
  useEffect(() => {
    void cargar();
  }, []);

  async function cerrar(s: SesionDispositivo) {
    const texto = s.esEsta
      ? '¿Cerrar la sesión en este dispositivo? Vas a necesitar un link nuevo para volver a entrar.'
      : `¿Cerrar la sesión en "${s.nombreDispositivo}"?`;
    if (!window.confirm(texto)) return;
    try {
      if (s.esEsta) {
        await panelRepo.salir();
        window.location.reload();
        return;
      }
      await panelRepo.cerrarSesion(s.id);
      await cargar();
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  async function nuevo() {
    setError('');
    try {
      setLink((await panelRepo.nuevoLink()).link);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">Dispositivos conectados al panel</h2>
      {error && <Aviso>{error}</Aviso>}
      <ul className="space-y-2">
        {sesiones?.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {s.nombreDispositivo} {s.esEsta && <span className="text-sm font-normal text-stone-500">(este)</span>}
              </p>
              <p className="text-xs text-stone-500">Último uso: {new Date(s.ultimoUsoEn).toLocaleDateString('es-AR')}</p>
            </div>
            <Boton variante="peligro" onClick={() => void cerrar(s)}>
              Cerrar sesión
            </Boton>
          </li>
        ))}
      </ul>
      {link ? (
        <div className="space-y-3 rounded-2xl bg-white p-4 text-center ring-1 ring-stone-200">
          <p className="text-sm text-stone-600">Escaneá este QR o abrí el link en el otro dispositivo. Vence en 24 horas y sirve una sola vez.</p>
          <QRCodeSVG value={link} size={200} className="mx-auto" />
          <Boton variante="claro" onClick={() => void navigator.clipboard?.writeText(link)}>
            Copiar link
          </Boton>
        </div>
      ) : (
        <Boton variante="oscuro" onClick={() => void nuevo()}>
          Sumar otro dispositivo
        </Boton>
      )}
    </section>
  );
}
