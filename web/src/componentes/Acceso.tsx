import { useState, type FormEvent } from 'react';
import { CONTRASENA_MIN } from '@ritorna/shared/web';
import { panelRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useAvisar } from './toast.tsx';
import { Boton, Campo } from './ui.tsx';
import { Icono } from './iconos.tsx';

/** 5493434123456 → "343 412 3456" (sin el 549 de wa.me). */
export const mostrarWhatsApp = (telefono: string) => telefono.slice(3).replace(/^(\d+)(\d{3})(\d{4})$/, '$1 $2 $3');

export function CampoWhatsApp({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return (
    <Campo
      etiqueta="Tu WhatsApp"
      icono="whatsapp"
      required
      type="tel"
      inputMode="tel"
      autoComplete="username"
      placeholder="343 412 3456"
      maxLength={40}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
    />
  );
}

/** Contraseña con botón para verla (en el celular es fácil equivocarse sin ver lo que se escribe). */
export function CampoContrasena({
  etiqueta = 'Contraseña',
  nueva = false,
  valor,
  alCambiar,
}: {
  etiqueta?: string;
  nueva?: boolean;
  valor: string;
  alCambiar: (v: string) => void;
}) {
  const [ver, setVer] = useState(false);
  return (
    <Campo
      etiqueta={etiqueta}
      icono="candado"
      required
      type={ver ? 'text' : 'password'}
      autoComplete={nueva ? 'new-password' : 'current-password'}
      minLength={nueva ? CONTRASENA_MIN : undefined}
      maxLength={100}
      ayuda={nueva ? `Al menos ${CONTRASENA_MIN} caracteres.` : undefined}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      sufijo={
        <button
          type="button"
          aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'}
          onClick={() => setVer((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100"
        >
          <Icono nombre={ver ? 'ojoTachado' : 'ojo'} className="h-5 w-5" />
        </button>
      }
    />
  );
}

/** Ajustes: WhatsApp y contraseña para entrar desde cualquier equipo. */
export function AccesoPanel({ acceso, alGuardar }: { acceso: { telefono: string } | null; alGuardar: () => void }) {
  const avisar = useAvisar();
  const [editando, setEditando] = useState(!acceso);
  const [telefono, setTelefono] = useState(acceso ? mostrarWhatsApp(acceso.telefono) : '');
  const [actual, setActual] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      await panelRepo.guardarAcceso({ telefono, contrasena, actual: acceso ? actual : undefined });
      avisar(acceso ? 'Acceso actualizado' : 'Listo: ya podés entrar desde cualquier equipo');
      setActual('');
      setContrasena('');
      setEditando(false);
      alGuardar();
    } catch (err) {
      avisar(mensajeDeError(err), 'error');
    } finally {
      setGuardando(false);
    }
  }

  if (!editando && acceso) {
    return (
      <>
        <p className="text-sm text-stone-500">
          Para entrar desde otro celular o computadora usás tu WhatsApp <span className="font-semibold text-stone-800">{mostrarWhatsApp(acceso.telefono)}</span> y tu contraseña.
        </p>
        <Boton variante="claro" icono="candado" className="w-full" onClick={() => setEditando(true)}>
          Cambiar WhatsApp o contraseña
        </Boton>
      </>
    );
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-sm text-stone-500">
        {acceso ? 'Para cambiarlos, confirmá tu contraseña actual.' : 'Cargalos para poder entrar a tu panel desde otro celular o computadora.'}
      </p>
      <CampoWhatsApp valor={telefono} alCambiar={setTelefono} />
      {acceso && <CampoContrasena etiqueta="Contraseña actual" valor={actual} alCambiar={setActual} />}
      <CampoContrasena etiqueta={acceso ? 'Contraseña nueva' : 'Contraseña'} nueva valor={contrasena} alCambiar={setContrasena} />
      <div className={acceso ? 'grid grid-cols-2 gap-2' : ''}>
        {acceso && (
          <Boton variante="claro" onClick={() => setEditando(false)}>
            Cancelar
          </Boton>
        )}
        <Boton type="submit" variante="oscuro" icono="check" className="w-full" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Boton>
      </div>
    </form>
  );
}
