import { useState } from 'react';
import { Boton } from './ui.tsx';
import { Icono } from './iconos.tsx';
import { useAvisar } from './toast.tsx';

/** Muestra la clave de rescate una sola vez, con copiar y descargar. */
export function MostrarClave({ clave, comercio }: { clave: string; comercio: string }) {
  const avisar = useAvisar();
  const [copiada, setCopiada] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(clave);
      setCopiada(true);
      avisar('Clave copiada');
    } catch {
      avisar('No se pudo copiar', 'error');
    }
  }

  function descargar() {
    const texto = `Clave de rescate de ${comercio} en Ritorna\n\n${clave}\n\nSirve para entrar al panel desde otro celular o computadora (Entrar → Tengo una clave). Guardala en un lugar seguro.\n`;
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ritorna-clave-de-rescate.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-stone-50 p-4 text-center ring-1 ring-black/5 ring-inset">
        <p className="font-mono text-xl font-bold tracking-wider break-all text-tinta select-all sm:text-2xl">{clave}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Boton variante="claro" icono={copiada ? 'check' : 'copiar'} onClick={() => void copiar()}>
          {copiada ? 'Copiada' : 'Copiar'}
        </Boton>
        <Boton variante="claro" icono="subir" className="[&_svg]:rotate-180" onClick={descargar}>
          Descargar
        </Boton>
      </div>
      <p className="flex items-start gap-2 text-sm text-stone-500">
        <Icono nombre="candado" className="mt-0.5 h-4 w-4 shrink-0" />
        Con esta clave se entra a tu panel desde cualquier equipo. No la compartas. Solo se muestra ahora.
      </p>
    </div>
  );
}
