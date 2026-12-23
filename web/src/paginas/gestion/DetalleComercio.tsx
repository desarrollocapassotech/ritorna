import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { DetalleGestion } from '@ritorna/shared/web';
import { gestionRepo } from '../../repos/gestion.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { useAvisar } from '../../componentes/toast.tsx';
import { Aviso, Boton, Caja, Cargando, Interruptor, Modal, Vacio } from '../../componentes/ui.tsx';
import { Icono, type NombreIcono } from '../../componentes/iconos.tsx';
import { Estado, fecha, haceCuanto, whatsapp } from './utiles.tsx';

export function DetalleComercio() {
  const { id = '' } = useParams();
  const avisar = useAvisar();
  const [d, setD] = useState<DetalleGestion | null>(null);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmarSuspension, setConfirmarSuspension] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setD(await gestionRepo.detalle(id));
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, [id]);
  useEffect(() => void cargar(), [cargar]);

  async function generarLink() {
    setOcupado(true);
    try {
      setLink((await gestionRepo.link(id)).link);
    } catch (e) {
      avisar(mensajeDeError(e), 'error');
    } finally {
      setOcupado(false);
    }
  }

  async function cambiarEstado(cambios: { activo?: boolean; suscripto?: boolean }) {
    setOcupado(true);
    try {
      await gestionRepo.cambiarEstado(id, cambios);
      avisar(
        cambios.suscripto && d?.comercio.pendiente
          ? 'Comercio activado: ya puede entrar'
          : cambios.activo === true
            ? 'Comercio reactivado'
            : cambios.activo === false
              ? 'Comercio suspendido'
              : cambios.suscripto
                ? 'Marcado como suscripto'
                : 'Marcado como no suscripto',
      );
      setConfirmarSuspension(false);
      await cargar();
    } catch (e) {
      avisar(mensajeDeError(e), 'error');
    } finally {
      setOcupado(false);
    }
  }

  async function copiar() {
    await navigator.clipboard.writeText(link);
    avisar('Link copiado');
  }

  if (error)
    return (
      <div className="space-y-4">
        <Volver />
        <Aviso>{error}</Aviso>
      </div>
    );
  if (!d) return <Cargando alto={false} />;
  const c = d.comercio;
  const mensajeLink = `¡Hola! Te paso el link para entrar a tu panel de Ritorna. Sirve una sola vez y vence en 24 horas: ${link}\nCuando entres, podés cambiar tu contraseña en Ajustes.`;

  return (
    <div className="space-y-5">
      <Volver />
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{c.nombre}</h1>
          <p className="text-stone-500">
            {c.rubro} · alta el {fecha(c.creadoEn)}
          </p>
        </div>
        <Estado c={c} />
      </div>

      {c.pendiente && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 ring-inset">
          <p className="min-w-0 flex-1 text-sm text-amber-900">
            Se dio de alta y <strong>espera la suscripción</strong>: no puede entrar ni se ve su tarjeta. Cuando veas su suscripción en Mercado Pago, activalo.
          </p>
          <Boton variante="oscuro" icono="check" disabled={ocupado} onClick={() => void cambiarEstado({ suscripto: true })}>
            Ya se suscribió: activar
          </Boton>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Dato icono="clientes" valor={c.clientes} texto="Clientes" />
        <Dato icono="sello" valor={c.visitas30} texto="Visitas en 30 días" />
        <Dato icono="premio" valor={c.canjes} texto="Premios canjeados" />
        <Dato icono="reloj" valor={haceCuanto(c.ultimoUso)} texto="Último uso del panel" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Seccion icono="tienda" titulo="Datos">
          <Fila etiqueta="WhatsApp">
            {c.telefono ? (
              <a href={`https://wa.me/${c.telefono}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                {whatsapp(c.telefono)}
              </a>
            ) : (
              <span className="text-amber-700">Sin WhatsApp ni contraseña</span>
            )}
          </Fila>
          <Fila etiqueta="Tarjeta">
            <a href={d.urlTarjeta} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
              /c/{c.slug}
            </a>
          </Fila>
          <Fila etiqueta="Premio">
            {d.programa.metaSellos} visitas → {d.programa.premio}
          </Fila>
          {d.programa.premiosParciales.map((p) => (
            <Fila key={p.sellos} etiqueta="En el camino">
              {p.sellos} visitas → {p.premio}
            </Fila>
          ))}
          <Fila etiqueta="Recordatorio">a los {d.programa.diasParaRecordar} días sin venir</Fila>
          <div className="pt-2">
            <Interruptor
              icono="check"
              texto="Suscripto en Mercado Pago"
              activo={c.suscripto}
              alCambiar={(v) => void cambiarEstado({ suscripto: v })}
            />
            <p className="mt-1.5 text-xs text-stone-500">Marcalo cuando veas su suscripción en Mercado Pago: deja de ver el aviso de la prueba.</p>
          </div>
        </Seccion>

        <Seccion icono="candado" titulo="Acceso">
          {c.pendiente ? (
            <p className="text-sm text-stone-500">Entra con su WhatsApp y contraseña cuando lo actives.</p>
          ) : (
            <>
              <p className="text-sm text-stone-500">Si no puede entrar, generale un link de un solo uso (vence en 24 horas) y mandáselo vos.</p>
              <Boton variante="oscuro" icono="link" className="w-full" disabled={ocupado || !c.activo} onClick={() => void generarLink()}>
                Generar link de entrada
              </Boton>
            </>
          )}
          {c.pendiente ? null : c.activo ? (
            <Boton variante="peligro" icono="alerta" className="w-full" disabled={ocupado} onClick={() => setConfirmarSuspension(true)}>
              Suspender comercio
            </Boton>
          ) : (
            <Boton variante="claro" icono="check" className="w-full" disabled={ocupado} onClick={() => void cambiarEstado({ activo: true })}>
              Reactivar comercio
            </Boton>
          )}
          <p className="pt-1 text-xs font-semibold tracking-wide text-stone-400 uppercase">Dispositivos con sesión ({d.sesiones.length})</p>
          {d.sesiones.length === 0 ? (
            <p className="text-sm text-stone-500">Ninguno.</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {d.sesiones.map((s) => (
                <li key={s.id} className="flex justify-between gap-3 py-2">
                  <span className="truncate">{s.nombreDispositivo}</span>
                  <span className="shrink-0 text-stone-500">{haceCuanto(s.ultimoUsoEn)}</span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <Seccion icono="clientes" titulo={`Clientes (${d.clientes.length}${d.clientes.length === 500 ? '+' : ''})`}>
        {d.clientes.length === 0 ? (
          <Vacio icono="clientes">Todavía no tiene clientes</Vacio>
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-stone-500">
                <tr>
                  <th className="px-5 py-2 font-medium">Nombre</th>
                  <th className="px-3 py-2 font-medium">Celular</th>
                  <th className="px-3 py-2 text-right font-medium">Visitas</th>
                  <th className="px-5 py-2 text-right font-medium">Última</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {d.clientes.map((cl, i) => (
                  <tr key={i}>
                    <td className="px-5 py-2 font-medium">{cl.nombre}</td>
                    <td className="px-3 py-2 text-stone-500 tabular-nums">…{cl.finalTelefono}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{cl.visitas}</td>
                    <td className="px-5 py-2 text-right text-stone-500">{cl.ultimaVisita ? fecha(`${cl.ultimaVisita}T12:00:00`) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>

      <Modal abierto={!!link} alCerrar={() => setLink('')} titulo={<h2 className="text-lg font-semibold">Link de entrada</h2>}>
        <div className="space-y-4">
          <p className="rounded-xl bg-stone-50 p-3 font-mono text-xs break-all">{link}</p>
          <p className="text-sm text-stone-500">Sirve una sola vez y vence en 24 horas. Al usarlo, el comercio puede cambiar su contraseña en Ajustes.</p>
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="claro" icono="copiar" onClick={() => void copiar()}>
              Copiar
            </Boton>
            {c.telefono ? (
              <a
                href={`https://wa.me/${c.telefono}?text=${encodeURIComponent(mensajeLink)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#25d366] px-4 text-sm font-semibold text-[#063d1c] shadow-sm"
              >
                <Icono nombre="whatsapp" className="h-5 w-5" />
                Abrir WhatsApp
              </a>
            ) : (
              <span className="flex items-center justify-center text-center text-xs text-stone-500">Sin WhatsApp cargado: copialo y mandalo vos.</span>
            )}
          </div>
        </div>
      </Modal>

      <Modal abierto={confirmarSuspension} alCerrar={() => setConfirmarSuspension(false)} titulo={<h2 className="text-lg font-semibold">¿Suspender {c.nombre}?</h2>}>
        <div className="space-y-4">
          <p className="text-sm text-stone-600">
            Puede entrar, pero en el panel solo ve un aviso para actualizar la suscripción, y su tarjeta deja de funcionar para los clientes. No se borra nada: lo podés reactivar cuando quieras.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="claro" onClick={() => setConfirmarSuspension(false)}>
              Volver
            </Boton>
            <Boton variante="peligro" icono="alerta" disabled={ocupado} onClick={() => void cambiarEstado({ activo: false })}>
              Suspender
            </Boton>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Volver() {
  return (
    <Link to="/gestion" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-tinta">
      <Icono nombre="chevron" className="h-4 w-4 rotate-180" />
      Comercios
    </Link>
  );
}

function Seccion({ icono, titulo, children }: { icono: NombreIcono; titulo: string; children: React.ReactNode }) {
  return (
    <Caja className="space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-semibold tracking-tight">
        <Icono nombre={icono} className="h-5 w-5 text-stone-400" />
        {titulo}
      </h2>
      {children}
    </Caja>
  );
}

function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <p className="flex justify-between gap-4 text-sm">
      <span className="shrink-0 text-stone-500">{etiqueta}</span>
      <span className="min-w-0 text-right">{children}</span>
    </p>
  );
}

function Dato({ icono, valor, texto }: { icono: NombreIcono; valor: number | string; texto: string }) {
  return (
    <Caja className="p-4">
      <Icono nombre={icono} className="h-5 w-5 text-stone-400" />
      <p className="mt-2 text-xl font-bold tabular-nums tracking-tight">{valor}</p>
      <p className="text-xs text-stone-500">{texto}</p>
    </Caja>
  );
}
