import { MARCA } from '@ritorna/shared/web';
import { LogoRitorna } from '../componentes/ui.tsx';
import { urlSitio } from '../utiles/dominios.ts';
import { EMPRESA, LEGALES } from '../utiles/sitio.ts';
import { NoEncontrada } from './NoEncontrada.tsx';

const TITULOS = { terminos: 'Términos y condiciones', privacidad: 'Política de privacidad' } as const;

/** Términos o privacidad. El texto vive en utiles/sitio.ts; sin texto, la página no existe. */
export function Legales({ tipo }: { tipo: keyof typeof TITULOS }) {
  const parrafos = LEGALES[tipo];
  if (!parrafos.length) return <NoEncontrada />;
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-cafe">
      <a href={urlSitio()} aria-label={MARCA.nombre}>
        <LogoRitorna className="h-7" />
      </a>
      <h1 className="mt-8 text-3xl font-extrabold tracking-tight">{TITULOS[tipo]}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-cafe/80">
        {parrafos.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      <p className="mt-10 text-sm text-cafe/50">
        {MARCA.nombre} · {EMPRESA.nombre} · {EMPRESA.ciudad}
      </p>
    </main>
  );
}
