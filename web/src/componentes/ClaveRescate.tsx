import { useState } from 'react';
import { panelRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useAvisar } from './toast.tsx';
import { Boton, Modal } from './ui.tsx';
import { MostrarClave } from './MostrarClave.tsx';

/**
 * Genera una clave de rescate nueva (la anterior deja de servir) y la muestra una vez.
 * La base guarda solo el hash: no hay forma de volver a mostrar la clave vieja.
 */
export function ClaveRescate({ comercio }: { comercio: string }) {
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
    <>
      <p className="text-sm text-stone-500">Sirve para entrar a tu panel desde otro equipo si perdés el link o el celular. Por seguridad no se guarda: se muestra una sola vez.</p>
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
          Generar clave de rescate
        </Boton>
      )}
      <Modal abierto={!!clave} alCerrar={() => setClave('')} titulo={<h2 className="text-lg font-semibold">Tu clave de rescate</h2>}>
        <MostrarClave clave={clave} comercio={comercio} />
      </Modal>
    </>
  );
}
