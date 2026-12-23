import { useEffect, useRef, useState, type FormEvent } from 'react';
import { achicarImagen, coloresDeImagen } from '../../utiles/imagen.ts';
import { useAvisar } from '../../componentes/toast.tsx';
import { RUBROS } from '../../utiles/rubros.ts';
import { MostrarClave } from '../../componentes/MostrarClave.tsx';
import { AvisosPush } from '../../componentes/AvisosPush.tsx';
import { QRCodeSVG } from 'qrcode.react';
import type { Configuracion as Conf, PremioParcial, SesionDispositivo } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { AreaTexto, Aviso, BarraAccion, Boton, BotonIcono, Caja, Campo, CampoNumero, Cargando, conMarca, Modal, SelectorBuscable, SelectorColor } from '../../componentes/ui.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';
import { usePanel } from './contexto.ts';

export function Configuracion() {
  const { sesion, recargar } = usePanel();
  const avisar = useAvisar();
  const [conf, setConf] = useState<Conf | null>(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [sugeridos, setSugeridos] = useState<string[]>([]);

  useEffect(() => {
    panelRepo.configuracion().then(setConf, (e) => setErrorCarga(mensajeDeError(e)));
  }, []);

  if (!conf) return errorCarga ? <Aviso>{errorCarga}</Aviso> : <Cargando alto={false} />;

  const c = conf.comercio;
  const p = conf.programa;
  const setC = (k: keyof Conf['comercio'], v: string | null) => setConf({ ...conf, comercio: { ...c, [k]: v } });
  const setP = (k: keyof Conf['programa'], v: string | number) => setConf({ ...conf, programa: { ...p, [k]: v } });
  const linkTarjeta = `${sesion.urlPublica.replace(/\/$/, '')}/c/${c.slug}`;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const { slug: _slug, ...comercio } = c;
      setConf(await panelRepo.guardarConfiguracion({ comercio: { ...comercio, logoUrl: comercio.logoUrl || null }, programa: p }));
      avisar('Cambios guardados');
      recargar();
    } catch (err) {
      avisar(mensajeDeError(err), 'error');
    } finally {
      setGuardando(false);
    }
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(linkTarjeta);
      avisar('Link copiado');
    } catch {
      avisar('No se pudo copiar', 'error');
    }
  }

  function alSubirLogo(logo: string, colores: string[]) {
    setC('logoUrl', logo);
    // Solo se sugieren si son distintos de los que ya tiene.
    const actuales = [c.colorPrimario, c.colorSecundario].map((x) => x?.toLowerCase());
    setSugeridos(colores.some((col, i) => col !== actuales[i]) ? colores : []);
  }

  function usarSugeridos() {
    setConf({ ...conf!, comercio: { ...c, colorPrimario: sugeridos[0]!, colorSecundario: sugeridos[1] ?? null } });
    setSugeridos([]);
  }

  return (
    <div className="space-y-6 pb-28">
      <form onSubmit={guardar} className="space-y-6">
        <Seccion icono="tienda" titulo="Tu comercio">
          <Campo etiqueta="Nombre" required maxLength={80} value={c.nombre} onChange={(e) => setC('nombre', e.target.value)} />
          <SelectorBuscable etiqueta="Rubro" icono="tienda" valor={c.rubro} opciones={RUBROS} alCambiar={(v) => setC('rubro', v)} />
          <SubirLogo logo={c.logoUrl} inicial={c.nombre} alSubir={alSubirLogo} alQuitar={() => setC('logoUrl', null)} />
          {sugeridos.length > 0 && (
            <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-black/5 ring-inset">
              <div className="flex -space-x-2">
                {sugeridos.map((col) => (
                  <span key={col} className="h-9 w-9 rounded-full ring-2 ring-white" style={{ background: col }} />
                ))}
              </div>
              <p className="min-w-0 flex-1 text-sm font-medium">¿Usar los colores del logo?</p>
              <BotonIcono icono="cruz" etiqueta="No, gracias" onClick={() => setSugeridos([])} />
              <BotonIcono icono="check" etiqueta="Usar estos colores" variante="oscuro" onClick={usarSugeridos} />
            </div>
          )}
          <EditorColores
            primario={c.colorPrimario}
            secundario={c.colorSecundario}
            nombre={c.nombre}
            logo={c.logoUrl}
            alCambiar={(primario, secundario) => setConf({ ...conf, comercio: { ...c, colorPrimario: primario, colorSecundario: secundario } })}
          />
          <div>
            <span className="mb-2 block text-[15px] font-medium text-stone-700">Link de tu tarjeta</span>
            <div className="flex items-center gap-2">
              <span className="flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-2xl bg-stone-100 px-4 text-stone-600">
                <Icono nombre="candado" className="h-4 w-4 shrink-0 text-stone-400" />
                <span className="truncate text-sm">{linkTarjeta.replace(/^https?:\/\//, '')}</span>
              </span>
              <BotonIcono icono="copiar" etiqueta="Copiar link" onClick={() => void copiarLink()} />
            </div>
            <span className="mt-1.5 block text-xs text-stone-500">No se puede cambiar: está en tus QR impresos.</span>
          </div>
        </Seccion>

        <Seccion icono="premio" titulo="Programa">
          <EditorPremios
            meta={p.metaSellos}
            premio={p.premio}
            parciales={p.premiosParciales}
            alCambiar={(cambios) => setConf({ ...conf, programa: { ...p, ...cambios } })}
          />
          <CampoNumero
            etiqueta="Días sin venir para avisar"
            icono="reloj"
            min={1}
            max={365}
            required
            valor={p.diasParaRecordar}
            alCambiar={(n) => setP('diasParaRecordar', n)}
          />
          <AreaTexto
            etiqueta="Mensaje de aviso"
            required
            maxLength={500}
            rows={3}
            value={p.mensajeRecordatorio}
            onChange={(e) => setP('mensajeRecordatorio', e.target.value)}
            ayuda="Variables: {nombre} {comercio} {dias} {progreso} {premio}"
          />
        </Seccion>

        <BarraAccion>
          <Boton type="submit" grande icono="check" className="w-full" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </Boton>
        </BarraAccion>
      </form>
      <Seccion icono="campana" titulo="Avisos en este dispositivo">
        <AvisosPush />
      </Seccion>
      <Dispositivos />
      <ClaveRescate comercio={c.nombre} />
    </div>
  );
}

/** Premio final (reinicia la tarjeta) y hasta 2 premios parciales en el camino. */
function EditorPremios({
  meta,
  premio,
  parciales,
  alCambiar,
}: {
  meta: number;
  premio: string;
  parciales: PremioParcial[];
  alCambiar: (c: Partial<Pick<Conf['programa'], 'metaSellos' | 'premio' | 'premiosParciales'>>) => void;
}) {
  const cambiarParcial = (i: number, c: Partial<PremioParcial>) =>
    alCambiar({ premiosParciales: parciales.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const agregar = () => {
    // Propone la mitad del camino entre el último parcial y la meta.
    const desde = parciales.at(-1)?.sellos ?? 0;
    const sellos = Math.max(1, Math.min(meta - 1, Math.round((desde + meta) / 2)));
    alCambiar({ premiosParciales: [...parciales, { sellos, premio: '' }] });
  };
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-stone-50 p-3 ring-1 ring-black/5 ring-inset">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-stone-700">
          <Icono nombre="premio" className="h-4 w-4" />
          Premio final
        </p>
        <div className="grid grid-cols-[6rem_1fr] items-end gap-2">
          <CampoNumero etiqueta="Visitas" min={1} max={50} required valor={meta} alCambiar={(n) => alCambiar({ metaSellos: n })} />
          <Campo etiqueta="Premio" required maxLength={120} value={premio} onChange={(e) => alCambiar({ premio: e.target.value })} />
        </div>
        <p className="mt-2 text-xs text-stone-500">Al canjearlo, la tarjeta vuelve a cero.</p>
      </div>

      {parciales.map((x, i) => (
        <div key={i} className="rounded-2xl bg-stone-50 p-3 ring-1 ring-black/5 ring-inset">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-700">
              <Icono nombre="premio" className="h-4 w-4" />
              Premio en el camino
            </p>
            <BotonIcono
              icono="basura"
              etiqueta="Quitar premio"
              variante="peligro"
              className="h-9 w-9"
              onClick={() => alCambiar({ premiosParciales: parciales.filter((_, j) => j !== i) })}
            />
          </div>
          <div className="grid grid-cols-[6rem_1fr] items-end gap-2">
            <CampoNumero etiqueta="Visitas" min={1} max={meta - 1} required valor={x.sellos} alCambiar={(n) => cambiarParcial(i, { sellos: n })} />
            <Campo
              etiqueta="Premio"
              required
              maxLength={120}
              placeholder="15% de descuento"
              value={x.premio}
              onChange={(e) => cambiarParcial(i, { premio: e.target.value })}
            />
          </div>
          <p className="mt-2 text-xs text-stone-500">No descuenta visitas. Se usa una vez por tarjeta.</p>
        </div>
      ))}

      {parciales.length < 2 && meta > 1 && (
        <Boton variante="claro" icono="mas" className="w-full" onClick={agregar}>
          Agregar premio en el camino
        </Boton>
      )}
    </div>
  );
}


/** Muestra los colores elegidos; al tocar abre un modal para cambiarlos. */
function EditorColores({
  primario,
  secundario,
  nombre,
  logo,
  alCambiar,
}: {
  primario: string;
  secundario: string | null;
  nombre: string;
  logo: string | null;
  alCambiar: (primario: string, secundario: string | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const muestra = (color: string | null) =>
    color ? (
      <span className="h-8 w-8 rounded-full ring-2 ring-white" style={{ background: color }} />
    ) : (
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-400 ring-1 ring-stone-200">
        <Icono nombre="cruz" className="h-4 w-4" />
      </span>
    );
  return (
    <div>
      <span className="mb-2 block text-[15px] font-medium text-stone-700">Colores</span>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-stone-50 px-3 py-2 text-left ring-1 ring-black/5 ring-inset transition hover:bg-stone-100"
      >
        <span className="flex -space-x-2">
          {muestra(primario)}
          {muestra(secundario)}
        </span>
        <span className="flex-1 text-sm text-stone-600">{secundario ? 'Principal y secundario' : 'Principal'}</span>
        <Icono nombre="chevron" className="h-4 w-4 text-stone-400" />
      </button>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={<h2 className="text-lg font-semibold">Colores</h2>}>
        <div className="max-h-[70dvh] space-y-5 overflow-y-auto pb-1">
          <div>
            <span className="mb-2 block text-[15px] font-medium text-stone-700">Principal</span>
            <SelectorColor valor={primario} alCambiar={(v) => v && alCambiar(v, secundario)} />
          </div>
          <div>
            <span className="mb-2 block text-[15px] font-medium text-stone-700">Secundario</span>
            <SelectorColor opcional etiqueta="Color secundario" valor={secundario} alCambiar={(v) => alCambiar(primario, v)} />
          </div>
          <VistaPreviaColores primario={primario} secundario={secundario} nombre={nombre} logo={logo} />
          <Boton grande icono="check" className="w-full" onClick={() => setAbierto(false)}>
            Listo
          </Boton>
        </div>
      </Modal>
    </div>
  );
}

/** Mini tarjeta como la ve el cliente, con una etiqueta que deja claro que es una vista previa. */
function VistaPreviaColores({
  primario,
  secundario,
  nombre,
  logo,
}: {
  primario: string;
  secundario: string | null;
  nombre: string;
  logo: string | null;
}) {
  return (
    <figure style={conMarca(primario, secundario)} className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-3">
      <figcaption className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-stone-500 uppercase">
        <Icono nombre="celular" className="h-4 w-4" />
        Vista previa · así la ven tus clientes
      </figcaption>
      <div className="pointer-events-none space-y-3 rounded-xl bg-white p-3 shadow-sm select-none" aria-hidden>
        <div className="flex items-center gap-2">
          {logo ? (
            <img src={logo} alt="" className="h-8 w-8 rounded-lg object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--marca)] text-sm font-bold text-[var(--marca-texto)]">
              {nombre.slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="truncate text-sm font-semibold">{nombre}</span>
        </div>
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className={`flex h-7 w-7 items-center justify-center rounded-full ${i < 3 ? 'bg-[var(--marca)] text-[var(--marca-texto)]' : 'bg-stone-100'}`}
            >
              {i < 3 && <Icono nombre="check" className="h-4 w-4" />}
            </span>
          ))}
          <span className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-[var(--acento-tinta)] ring-1 ring-black/5">
            <Icono nombre="premio" className="h-4 w-4" />
          </span>
        </div>
        <span className="flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--marca)] text-sm font-semibold text-[var(--marca-texto)]">
          <Icono nombre="sello" className="h-4 w-4" />
          Pedir mi sello
        </span>
      </div>
    </figure>
  );
}

function SubirLogo({
  logo,
  inicial,
  alSubir,
  alQuitar,
}: {
  logo: string | null;
  inicial: string;
  alSubir: (logo: string, colores: string[]) => void;
  alQuitar: () => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [procesando, setProcesando] = useState(false);

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    setError('');
    setProcesando(true);
    try {
      const imagen = await achicarImagen(archivo);
      const colores = await coloresDeImagen(imagen).catch(() => []);
      alSubir(imagen, colores);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer la imagen.');
    } finally {
      setProcesando(false);
      if (entrada.current) entrada.current.value = '';
    }
  }

  return (
    <div>
      <span className="mb-2 block text-[15px] font-medium text-stone-700">Logo</span>
      <div className="flex items-center gap-3">
        {logo ? (
          <img src={logo} alt="Logo" className="h-16 w-16 rounded-2xl object-cover shadow-sm ring-1 ring-black/5" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--marca)] text-2xl font-bold text-[var(--marca-texto)]">
            {inicial.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="flex flex-1 flex-wrap gap-2">
          <Boton variante="claro" icono="subir" disabled={procesando} onClick={() => entrada.current?.click()}>
            {procesando ? 'Procesando…' : logo ? 'Cambiar' : 'Subir imagen'}
          </Boton>
          {logo && <BotonIcono icono="basura" etiqueta="Quitar logo" variante="peligro" onClick={alQuitar} />}
        </div>
        <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp,image/*" className="hidden" onChange={(e) => void elegir(e.target.files?.[0])} />
      </div>
      {error && (
        <div className="mt-2">
          <Aviso>{error}</Aviso>
        </div>
      )}
    </div>
  );
}

function Seccion({ icono, titulo, children }: { icono: NombreIcono; titulo: string; children: React.ReactNode }) {
  return (
    <Caja className="space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-semibold tracking-tight">
        <Icono nombre={icono} className="h-5 w-5 text-[var(--acento-tinta)]" />
        {titulo}
      </h2>
      {children}
    </Caja>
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
    <Seccion icono="celular" titulo="Dispositivos del panel">
      {error && <Aviso>{error}</Aviso>}
      <ul className="divide-y divide-stone-100">
        {sesiones?.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3 first:pt-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500">
              <Icono nombre="celular" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {s.nombreDispositivo}
                {s.esEsta && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">este</span>}
              </p>
              <p className="text-xs text-stone-500">{new Date(s.ultimoUsoEn).toLocaleDateString('es-AR')}</p>
            </div>
            <BotonIcono icono="salir" etiqueta="Cerrar sesión" variante="peligro" onClick={() => void cerrar(s)} />
          </li>
        ))}
      </ul>
      {link ? (
        <div className="space-y-3 rounded-xl bg-stone-50 p-4 text-center">
          <QRCodeSVG value={link} size={180} className="mx-auto rounded-lg bg-white p-2" />
          <p className="text-xs text-stone-500">Vence en 24 h · un solo uso</p>
          <Boton variante="claro" icono="copiar" className="w-full" onClick={() => void navigator.clipboard?.writeText(link)}>
            Copiar link
          </Boton>
        </div>
      ) : (
        <Boton variante="claro" icono="mas" className="w-full" onClick={() => void nuevo()}>
          Sumar dispositivo
        </Boton>
      )}
    </Seccion>
  );
}

/** Genera una clave de rescate nueva (la anterior deja de servir) y la muestra una vez. */
function ClaveRescate({ comercio }: { comercio: string }) {
  const avisar = useAvisar();
  const [confirmar, setConfirmar] = useState(false);
  const [clave, setClave] = useState('');
  const [generando, setGenerando] = useState(false);

  async function generar() {
    setGenerando(true);
    try {
      setClave((await panelRepo.nuevaClaveRescate()).clave);
    } catch (e) {
      avisar(mensajeDeError(e), 'error');
    } finally {
      setGenerando(false);
      setConfirmar(false);
    }
  }

  return (
    <Seccion icono="candado" titulo="Clave de rescate">
      <p className="text-sm text-stone-500">Sirve para entrar a tu panel desde otro equipo si perdés el link o el celular.</p>
      {confirmar ? (
        <div className="space-y-3 rounded-2xl bg-stone-50 p-4">
          <p className="text-sm font-medium">Si ya tenías una clave, deja de funcionar. ¿Generar una nueva?</p>
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="claro" onClick={() => setConfirmar(false)}>
              Volver
            </Boton>
            <Boton variante="oscuro" icono="check" disabled={generando} onClick={() => void generar()}>
              Generar
            </Boton>
          </div>
        </div>
      ) : (
        <Boton variante="claro" icono="candado" className="w-full" onClick={() => setConfirmar(true)}>
          Generar clave nueva
        </Boton>
      )}
      <Modal abierto={!!clave} alCerrar={() => setClave('')} titulo={<h2 className="text-lg font-semibold">Tu clave de rescate</h2>}>
        <MostrarClave clave={clave} comercio={comercio} />
      </Modal>
    </Seccion>
  );
}
