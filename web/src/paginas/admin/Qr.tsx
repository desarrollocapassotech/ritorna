import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { MARCA } from '@ritorna/shared/web';
import { Boton } from '../../componentes/ui.tsx';
import { usePanel } from './contexto.ts';

type Tamano = 'A6' | 'A4';

export function Qr() {
  const { sesion } = usePanel();
  const [tamano, setTamano] = useState<Tamano>('A6');
  const url = `${sesion.urlPublica.replace(/\/$/, '')}/c/${sesion.comercio.slug}`;
  const a4 = tamano === 'A4';

  return (
    <div className="space-y-4">
      <style>{`@media print { @page { size: ${tamano}; margin: 0; } }`}</style>
      <div className="no-imprimir space-y-3">
        <h1 className="text-xl font-bold">QR para el mostrador</h1>
        <p className="text-sm text-stone-600">
          Apunta a <span className="break-all font-mono">{url}</span>
        </p>
        <div className="flex gap-2">
          {(['A6', 'A4'] as const).map((t) => (
            <Boton key={t} variante={t === tamano ? 'oscuro' : 'claro'} onClick={() => setTamano(t)}>
              {t}
            </Boton>
          ))}
          <Boton className="ml-auto" onClick={() => window.print()}>
            Imprimir
          </Boton>
        </div>
      </div>

      <div className="flex justify-center print:block">
        <article
          style={{ width: a4 ? '210mm' : '105mm', height: a4 ? '297mm' : '148mm' }}
          className="flex origin-top scale-[0.8] flex-col items-center justify-between bg-white text-center shadow-lg ring-1 ring-stone-200 sm:scale-100 print:scale-100 print:shadow-none print:ring-0"
        >
          <div className={`w-full bg-[var(--marca)] text-white ${a4 ? 'p-14' : 'p-6'}`}>
            <p className={`font-black ${a4 ? 'text-6xl' : 'text-3xl'}`}>{sesion.comercio.nombre}</p>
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
    </div>
  );
}
