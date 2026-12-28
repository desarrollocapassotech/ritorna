import { useEffect, useRef, useState, type FormEvent } from 'react';
import { achicarImagen, coloresDeImagen } from '../../utiles/imagen.ts';
import { useAvisar } from '../../componentes/toast.tsx';
import { RUBROS } from '../../utiles/rubros.ts';
import { AccesoPanel, mostrarWhatsApp } from '../../componentes/Acceso.tsx';
import { AvisoSuscripcion } from '../../componentes/Suscripcion.tsx';
import { AvisosPush } from '../../componentes/AvisosPush.tsx';
import { QRCodeSVG } from 'qrcode.react';
import type { Configuracion as Conf, PremioParcial, SesionDispositivo } from '@ritorna/shared/web';
import { panelRepo } from '../../repos/panel.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { AreaTexto, Aviso, Boton, BotonIcono, Caja, Campo, CampoNumero, Cargando, conMarca, Modal, SelectorBuscable, SelectorColor } from '../../componentes/ui.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';
import { usePanel } from './contexto.ts';

type Hoja = 'comercio' | 'premios' | 'recordatorio' | 'avisos' | 'dispositivos' | 'acceso' | 'ayuda';

const VARIABLES = [
  ['nombre', 'Nombre'],
  ['comercio', 'Comercio'],
  ['dias', 'Días'],
  ['progreso', 'Progreso'],
  ['premio', 'Premio'],
] as const;

/** Ajustes: una tarjeta con el comercio y mosaicos que abren cada parte. Las explicaciones van en el "?". */
export function Configuracion() {
  const { sesion, recargar } = usePanel();
  const avisar = useAvisar();
  const [conf, setConf] = useState<Conf | null>(null);
  const [borrador, setBorrador] = useState<Conf | null>(null);
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [sugeridos, setSugeridos] = useState<string[]>([]);

  useEffect(() => {
    panelRepo.configuracion().then(setConf, (e) => setErrorCarga(mensajeDeError(e)));
  }, []);

  if (!conf) return errorCarga ? <Aviso>{errorCarga}</Aviso> : <Cargando alto={false} />;

  const linkTarjeta = `${sesion.urlPublica.replace(/\/$/, '')}/c/${conf.comercio.slug}`;

  function abrir(h: Hoja) {
    setBorrador(structuredClone(conf!));
    setSugeridos([]);
    setHoja(h);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!borrador) return;
    setGuardando(true);
    try {
      const { slug: _slug, ...comercio } = borrador.comercio;
      setConf(await panelRepo.guardarConfiguracion({ comercio: { ...comercio, logoUrl: comercio.logoUrl || null }, programa: borrador.programa }));
      avisar('Guardado');
      setHoja(null);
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

  const c = conf.comercio;
  const p = conf.programa;
  const b = borrador;
  const setC = (k: keyof Conf['comercio'], v: string | null) => b && setBorrador({ ...b, comercio: { ...b.comercio, [k]: v } });
  const setP = (cambios: Partial<Conf['programa']>) => b && setBorrador({ ...b, programa: { ...b.programa, ...cambios } });

  function alSubirLogo(logo: string, colores: string[]) {
    setC('logoUrl', logo);
    const actuales = [b?.comercio.colorPrimario, b?.comercio.colorSecundario].map((x) => x?.toLowerCase());
    setSugeridos(colores.some((col, i) => col !== actuales[i]) ? colores : []);
  }

  const botonGuardar = (
    <Boton type="submit" grande icono="check" className="mt-4 w-full" disabled={guardando}>
      {guardando ? 'Guardando…' : 'Guardar'}
    </Boton>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold tracking-tight">Ajustes</h1>
        <BotonIcono icono="ayuda" etiqueta="Ayuda" className="h-10 w-10 shadow-none ring-0" onClick={() => setHoja('ayuda')} />
      </div>

      {!sesion.suscripcion.suscripto && <AvisoSuscripcion suscripcion={sesion.suscripcion} siempre />}

      <button
        type="button"
        onClick={() => abrir('comercio')}
        style={conMarca(c.colorPrimario, c.colorSecundario)}
        className="flex w-full items-center gap-4 rounded-3xl bg-white p-4 text-left shadow-sm ring-1 ring-black/5 transition hover:bg-stone-50"
      >
        {c.logoUrl ? (
          <img src={c.logoUrl} alt="" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-black/5" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--marca)] text-2xl font-bold text-[var(--marca-texto)]">
            {c.nombre.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold tracking-tight">{c.nombre}</span>
          <span className="mt-1.5 flex -space-x-1.5">
            {[c.colorPrimario, c.colorSecundario].filter(Boolean).map((col) => (
              <span key={col} className="h-6 w-6 rounded-full ring-2 ring-white" style={{ background: col! }} />
            ))}
          </span>
        </span>
        <Icono nombre="chevron" className="h-5 w-5 text-stone-400" />
      </button>

      <div className="grid grid-cols-2 gap-3">
        <Mosaico icono="premio" titulo="Premios" valor={`${p.metaSellos} visitas`} onClick={() => abrir('premios')} />
        <Mosaico icono="reloj" titulo="Recordatorio" valor={`${p.diasParaRecordar} días`} onClick={() => abrir('recordatorio')} />
        <Mosaico icono="link" titulo="Link" valor="Copiar" onClick={() => void copiarLink()} />
        <Mosaico icono="campana" titulo="Avisos" valor="Este equipo" onClick={() => setHoja('avisos')} />
        <Mosaico icono="celular" titulo="Dispositivos" valor="Ver" onClick={() => setHoja('dispositivos')} />
        <Mosaico
          icono="candado"
          titulo="Acceso"
          valor={sesion.acceso ? mostrarWhatsApp(sesion.acceso.telefono) : 'Configurar'}
          onClick={() => setHoja('acceso')}
        />
      </div>

      <Hoja abierta={hoja === 'comercio'} titulo="Tu comercio" alCerrar={() => setHoja(null)}>
        {b && (
          <form onSubmit={guardar}>
            <div className="space-y-4">
              <SubirLogo logo={b.comercio.logoUrl} inicial={b.comercio.nombre} alSubir={alSubirLogo} alQuitar={() => setC('logoUrl', null)} />
              {sugeridos.length > 0 && (
                <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-black/5 ring-inset">
                  <div className="flex -space-x-2">
                    {sugeridos.map((col) => (
                      <span key={col} className="h-9 w-9 rounded-full ring-2 ring-white" style={{ background: col }} />
                    ))}
                  </div>
                  <p className="min-w-0 flex-1 text-sm font-medium">¿Colores del logo?</p>
                  <BotonIcono icono="cruz" etiqueta="No, gracias" onClick={() => setSugeridos([])} />
                  <BotonIcono
                    icono="check"
                    etiqueta="Usar estos colores"
                    variante="oscuro"
                    onClick={() => {
                      setBorrador({ ...b, comercio: { ...b.comercio, colorPrimario: sugeridos[0]!, colorSecundario: sugeridos[1] ?? null } });
                      setSugeridos([]);
                    }}
                  />
                </div>
              )}
              <Campo etiqueta="Nombre" required maxLength={80} value={b.comercio.nombre} onChange={(e) => setC('nombre', e.target.value)} />
              <SelectorBuscable etiqueta="Rubro" icono="tienda" valor={b.comercio.rubro} opciones={RUBROS} alCambiar={(v) => setC('rubro', v)} />
              <EditorColores
                primario={b.comercio.colorPrimario}
                secundario={b.comercio.colorSecundario}
                nombre={b.comercio.nombre}
                logo={b.comercio.logoUrl}
                alCambiar={(primario, secundario) => setBorrador({ ...b, comercio: { ...b.comercio, colorPrimario: primario, colorSecundario: secundario } })}
              />
            </div>
            {botonGuardar}
          </form>
        )}
      </Hoja>

      <Hoja abierta={hoja === 'premios'} titulo="Premios" alCerrar={() => setHoja(null)}>
        {b && (
          <form onSubmit={guardar}>
            <EditorPremios meta={b.programa.metaSellos} premio={b.programa.premio} parciales={b.programa.premiosParciales} alCambiar={setP} />
            {botonGuardar}
          </form>
        )}
      </Hoja>

      <Hoja abierta={hoja === 'recordatorio'} titulo="Recordatorio" alCerrar={() => setHoja(null)}>
        {b && (
          <form onSubmit={guardar}>
            <div className="space-y-4">
              <CampoNumero
                etiqueta="Días sin venir"
                icono="reloj"
                min={1}
                max={365}
                required
                valor={b.programa.diasParaRecordar}
                alCambiar={(n) => setP({ diasParaRecordar: n })}
              />
              <div>
                <AreaTexto
                  etiqueta="Mensaje"
                  required
                  maxLength={500}
                  rows={4}
                  value={b.programa.mensajeRecordatorio}
                  onChange={(e) => setP({ mensajeRecordatorio: e.target.value })}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {VARIABLES.map(([clave, texto]) => (
                    <button
                      key={clave}
                      type="button"
                      onClick={() => setP({ mensajeRecordatorio: `${b.programa.mensajeRecordatorio.trimEnd()} {${clave}}`.trimStart() })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full bg-stone-100 px-3 text-sm font-medium text-stone-700 hover:bg-stone-200"
                    >
                      <Icono nombre="mas" className="h-3.5 w-3.5" />
                      {texto}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {botonGuardar}
          </form>
        )}
      </Hoja>

      <Hoja abierta={hoja === 'avisos'} titulo="Avisos en este equipo" alCerrar={() => setHoja(null)}>
        <AvisosPush />
      </Hoja>

      <Hoja abierta={hoja === 'dispositivos'} titulo="Dispositivos" alCerrar={() => setHoja(null)}>
        {hoja === 'dispositivos' && <Dispositivos />}
      </Hoja>

      <Hoja abierta={hoja === 'acceso'} titulo="Acceso" alCerrar={() => setHoja(null)}>
        {hoja === 'acceso' && <AccesoPanel acceso={sesion.acceso} alGuardar={recargar} />}
      </Hoja>

      <Hoja abierta={hoja === 'ayuda'} titulo="Ayuda" alCerrar={() => setHoja(null)}>
        <dl className="space-y-4 text-sm">
          {[
            ['premio', 'Premio final', 'Al canjearlo, la tarjeta del cliente vuelve a cero.'],
            ['premio', 'Premio en el camino', 'No descuenta visitas y se usa una vez por tarjeta. Podés tener hasta dos.'],
            ['reloj', 'Recordatorio', 'Los clientes que no vienen hace esos días aparecen en Avisar, con este mensaje listo para mandar. Las palabras que sumás con + se cambian por los datos de cada cliente.'],
            ['link', 'Link', `Es el de tu tarjeta (${linkTarjeta.replace(/^https?:\/\//, '')}). No se puede cambiar porque está en tus QR impresos.`],
            ['campana', 'Avisos', 'Te avisa en este equipo cuando un cliente pide un sello o un premio.'],
            ['celular', 'Dispositivos', 'Los equipos con el panel abierto. El link para sumar uno vence en 24 h y sirve una sola vez.'],
            ['candado', 'Acceso', 'Tu WhatsApp y contraseña sirven para entrar desde cualquier celular o computadora.'],
          ].map(([icono, titulo, texto]) => (
            <div key={titulo} className="flex gap-3">
              <Icono nombre={icono as NombreIcono} className="mt-0.5 h-5 w-5 shrink-0 text-[var(--acento-tinta)]" />
              <div>
                <dt className="font-semibold">{titulo}</dt>
                <dd className="text-stone-600">{texto}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Hoja>
    </div>
  );
}

function Mosaico({ icono, titulo, valor, onClick }: { icono: NombreIcono; titulo: string; valor: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex aspect-[4/3] flex-col justify-between rounded-3xl bg-white p-4 text-left shadow-sm ring-1 ring-black/5 transition hover:bg-stone-50 active:scale-[0.98]"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--marca)] text-[var(--marca-texto)]">
        <Icono nombre={icono} className="h-6 w-6" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold tracking-tight">{titulo}</span>
        <span className="block truncate text-sm text-stone-500">{valor}</span>
      </span>
    </button>
  );
}

/** Hoja que sube desde abajo, con scroll propio para que el botón Guardar siempre quede a mano. */
function Hoja({ abierta, titulo, alCerrar, children }: { abierta: boolean; titulo: string; alCerrar: () => void; children: React.ReactNode }) {
  return (
    <Modal abierto={abierta} alCerrar={alCerrar} titulo={<h2 className="text-lg font-semibold">{titulo}</h2>}>
      <div className="-mx-1 max-h-[75dvh] overflow-y-auto px-1 pb-1">{children}</div>
    </Modal>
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
        </div>
      ))}

      {parciales.length < 2 && meta > 1 && (
        <Boton variante="claro" icono="mas" className="w-full" onClick={agregar}>
          Premio en el camino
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
        Vista previa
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
    <div className="space-y-4">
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
          <Boton variante="claro" icono="copiar" className="w-full" onClick={() => void navigator.clipboard?.writeText(link)}>
            Copiar link
          </Boton>
        </div>
      ) : (
        <Boton variante="claro" icono="mas" className="w-full" onClick={() => void nuevo()}>
          Sumar dispositivo
        </Boton>
      )}
    </div>
  );
}
