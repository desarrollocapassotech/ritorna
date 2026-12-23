import { MARCA } from '@ritorna/shared/web';
import { Icono, type NombreIcono } from '../componentes/iconos.tsx';
import { Navigate } from 'react-router';
import { enDominioApp, urlApp } from '../utiles/dominios.ts';
import { LogoRitorna } from '../componentes/ui.tsx';

const pasos: { icono: NombreIcono; titulo: string }[] = [
  { icono: 'escanear', titulo: 'Escanean el QR' },
  { icono: 'sello', titulo: 'Suman sellos' },
  { icono: 'premio', titulo: 'Ganan su premio' },
];

export function Home() {
  // En el dominio de la app no hay presentación: la raíz es el panel.
  if (enDominioApp()) return <Navigate to="/admin" replace />;
  const whatsapp = __WHATSAPP_CONTACTO__;
  const link = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola! Quiero saber más sobre ${MARCA.nombre}.`)}` : '';
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between">
        <LogoRitorna className="h-8" />
        <nav className="flex items-center gap-1">
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition hover:bg-stone-200/60">
              <Icono nombre="whatsapp" className="h-5 w-5" />
              <span className="hidden sm:inline">Contacto</span>
            </a>
          )}
          <a href={urlApp('/entrar')} className="rounded-xl px-3 py-2 text-sm font-semibold transition hover:bg-stone-200/60">
            Entrar
          </a>
        </nav>
      </header>

      <section className="py-16 sm:py-28">
        <LogoRitorna variante="r" className="h-16 sm:h-20" />
        <h1 className="mt-8 text-5xl font-extrabold tracking-tight text-cafe sm:text-7xl">{MARCA.slogan}</h1>
        <p className="mt-5 text-lg text-stone-500 sm:text-xl">Tarjeta de sellos digital para tu comercio.</p>
        <a
          href={urlApp('/alta')}
          className="mt-10 inline-flex min-h-14 items-center gap-3 rounded-xl bg-ladrillo-oscuro px-6 text-lg font-semibold text-white shadow-lg shadow-ladrillo/25 transition hover:bg-[#9c3c14] active:scale-[0.98]"
        >
          <Icono nombre="sello" className="h-6 w-6" />
          Crear mi tarjeta gratis
        </a>
      </section>

      <section aria-label="Cómo funciona" className="pb-16">
        <ol className="grid gap-3 sm:grid-cols-3">
          {pasos.map((p, i) => (
            <li key={p.titulo} className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:flex-col sm:items-start sm:p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-crema text-ladrillo-oscuro">
                <Icono nombre={p.icono} className="h-6 w-6" />
              </span>
              <div>
                <span className="text-xs font-semibold text-stone-400">Paso {i + 1}</span>
                <h2 className="text-lg font-semibold tracking-tight">{p.titulo}</h2>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-auto flex items-center gap-2 pt-4 text-sm text-stone-400">
        <LogoRitorna variante="r" className="h-4" />
        {MARCA.nombre} · {MARCA.slogan}
      </footer>
    </main>
  );
}
