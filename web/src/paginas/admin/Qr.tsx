import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { MARCA } from '@ritorna/shared/web';
import { BarraAccion, Boton } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';
import { usePanel } from './contexto.ts';

type Tamano = 'A6' | 'A4';

export function Qr() {
  const { sesion } = usePanel();
  const [tamano, setTamano] = useState<Tamano>('A6');
  const url = `${sesion.urlPublica.replace(/\/$/, '')}/c/${sesion.comercio.slug}`;
  const a4 = tamano === 'A4';

  return (
    <div className="space-y-4 pb-24">
      <style>{`@media print { @page { size: ${tamano}; margin: 0; } }`}</style>
      <div className="no-imprimir flex items-center gap-2">
        <div className="inline-flex rounded-xl bg-stone-200/70 p-1">
          {(['A6', 'A4'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTamano(t)}
              className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition ${t === tamano ? 'bg-white text-tinta shadow-sm' : 'text-stone-500 hover:text-tinta'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <p className="no-imprimir flex items-center gap-1.5 truncate text-xs text-stone-500">
        <Icono nombre="link" className="h-3.5 w-3.5" />
        <span className="truncate font-mono">{url}</span>
      </p>

      <div className="flex justify-center print:block">
        <article
          style={{ width: a4 ? '210mm' : '105mm', height: a4 ? '297mm' : '148mm' }}
          className="flex origin-top scale-[0.8] flex-col items-center justify-between overflow-hidden rounded-2xl bg-white text-center shadow-xl ring-1 ring-black/5 sm:scale-100 print:scale-100 print:rounded-none print:shadow-none print:ring-0"
        >
          <div className={`w-full bg-[var(--marca)] text-[var(--marca-texto)] ${a4 ? 'p-14' : 'p-6'}`}>
            <p className={`font-bold tracking-tight ${a4 ? 'text-6xl' : 'text-3xl'}`}>{sesion.comercio.nombre}</p>
          </div>
          <div className={a4 ? 'space-y-10' : 'space-y-4'}>
            <p className={`font-bold ${a4 ? 'text-5xl' : 'text-2xl'}`}>Escaneá y sumá tu sello</p>
            <QRCodeSVG value={url} size={a4 ? 420 : 200} level="M" marginSize={2} className="mx-auto" />
            <p className={a4 ? 'text-3xl' : 'text-base'}>
              Juntá {sesion.programa.metaSellos} sellos y ganá <strong>{sesion.programa.premio}</strong>
            </p>
          </div>
          <p className={`text-stone-400 ${a4 ? 'pb-10 text-xl' : 'pb-4 text-xs'}`}>{MARCA.hechoCon}</p>
        </article>
      </div>
      <BarraAccion>
        <Boton grande icono="imprimir" className="w-full" onClick={() => window.print()}>
          Imprimir {tamano}
        </Boton>
      </BarraAccion>
    </div>
  );
}
