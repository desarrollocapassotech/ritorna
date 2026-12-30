import { useEffect, useState } from 'react';
import { activarPush, desactivarPush, estadoPush, sincronizarPush, type EstadoPush } from '../utiles/push.ts';
import { panelRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useAvisar } from './toast.tsx';
import { Boton, Interruptor } from './ui.tsx';
import { Icono } from './iconos.tsx';

function useEstadoPush() {
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  useEffect(() => {
    estadoPush().then(setEstado, () => setEstado('no_soportado'));
  }, []);
  return [estado, setEstado] as const;
}

/** Interruptor de avisos de este dispositivo, para Ajustes. */
export function AvisosPush() {
  const avisar = useAvisar();
  const [estado, setEstado] = useEstadoPush();
  const [ocupado, setOcupado] = useState(false);

  async function cambiar(activar: boolean) {
    setOcupado(true);
    try {
      if (activar) {
        const e = await activarPush();
        setEstado(e);
        if (e === 'activo') avisar('Avisos activados');
        if (e === 'bloqueado') avisar('Los avisos están bloqueados en el navegador', 'error');
      } else {
        await desactivarPush();
        setEstado('inactivo');
      }
    } catch (e) {
      avisar(e instanceof Error && !('status' in e) ? e.message : mensajeDeError(e), 'error');
    } finally {
      setOcupado(false);
    }
  }

  async function probar() {
    try {
      let { enviados } = await panelRepo.pushPrueba();
      // Si la suscripción quedó en una sesión anterior, se pasa a esta y se prueba otra vez.
      if (!enviados && (await sincronizarPush())) ({ enviados } = await panelRepo.pushPrueba());
      if (!enviados) avisar('No se pudo enviar. Desactivá y activá los avisos.', 'error');
    } catch (e) {
      avisar(mensajeDeError(e), 'error');
    }
  }

  if (!estado) return null;
  if (estado === 'no_soportado') return <Nota>Este navegador no permite avisos. Probá con Chrome, Edge, Firefox o Safari.</Nota>;
  if (estado === 'instalar') return <ComoInstalar />;
  if (estado === 'bloqueado')
    return <Nota>Los avisos están bloqueados para este sitio. Habilitalos desde la configuración del navegador (el candado de la barra de direcciones).</Nota>;
  return (
    <div className="space-y-3">
      <Interruptor icono="campana" texto="Avisarme de pedidos nuevos" activo={estado === 'activo'} disabled={ocupado} alCambiar={(v) => void cambiar(v)} />
      {estado === 'activo' && (
        <Boton variante="claro" icono="campana" className="w-full" onClick={() => void probar()}>
          Probar aviso
        </Boton>
      )}
    </div>
  );
}

/** Invitación a activar los avisos, para el Inicio del panel. Se muestra solo si se pueden activar y no están. */
export function InvitacionAvisos() {
  const avisar = useAvisar();
  const [estado, setEstado] = useEstadoPush();
  const [cerrada, setCerrada] = useState(() => localStorage.getItem('ritorna_invitacion_avisos') === 'no');
  if (cerrada || estado !== 'inactivo') return null;

  async function activar() {
    try {
      const e = await activarPush();
      setEstado(e);
      if (e === 'activo') avisar('Avisos activados');
    } catch (err) {
      avisar(err instanceof Error && !('status' in err) ? err.message : mensajeDeError(err), 'error');
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--marca)] text-[var(--marca-texto)]">
        <Icono nombre="campana" className="h-5 w-5" />
      </span>
      <p className="min-w-0 flex-1 text-sm font-medium">Enterate al instante de cada pedido</p>
      <button
        type="button"
        aria-label="Ahora no"
        onClick={() => {
          localStorage.setItem('ritorna_invitacion_avisos', 'no');
          setCerrada(true);
        }}
        className="p-2 text-stone-400 hover:text-stone-600"
      >
        <Icono nombre="cruz" className="h-4 w-4" />
      </button>
      <Boton onClick={() => void activar()}>Activar</Boton>
    </div>
  );
}

function Nota({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-stone-50 p-3 text-sm text-stone-600">{children}</p>;
}

function ComoInstalar() {
  return (
    <Nota>
      En iPhone, los avisos funcionan con el panel en la pantalla de inicio: tocá <b>Compartir</b> → <b>Agregar a inicio</b>, abrilo desde ese ícono y
      activalos acá.
    </Nota>
  );
}
