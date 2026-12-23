import { MARCA } from '@ritorna/shared/web';
import { LogoRitorna } from '../componentes/ui.tsx';

const pasos = [
  { titulo: 'Escanean el QR', texto: 'Tus clientes escanean el código del mostrador con el celular. Sin descargar nada.' },
  { titulo: 'Suman un sello', texto: 'En cada visita piden su sello y vos lo aprobás desde tu panel en un toque.' },
  { titulo: 'Ganan su premio', texto: 'Al llegar a la meta reciben el premio que elegiste. Y vuelven.' },
];

export function Home() {
  const whatsapp = __WHATSAPP_CONTACTO__;
  const mensaje = encodeURIComponent(`Hola! Quiero saber más sobre ${MARCA.nombre}.`);
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6 py-10">
      <header>
        <LogoRitorna className="text-2xl" />
      </header>
      <section className="py-16 sm:py-24">
        <h1 className="text-5xl font-black tracking-tight sm:text-7xl">{MARCA.nombre}</h1>
        <p className="mt-4 text-2xl text-stone-600 sm:text-3xl">{MARCA.slogan}</p>
        <p className="mt-6 max-w-xl text-lg text-stone-600">
          Una tarjeta de fidelización digital para tu comercio: tus clientes suman sellos con el celular y vuelven por su premio.
        </p>
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${mensaje}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex min-h-14 items-center rounded-xl bg-emerald-600 px-6 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            Escribinos por WhatsApp
          </a>
        )}
      </section>
      <section aria-labelledby="como" className="pb-16">
        <h2 id="como" className="text-sm font-semibold uppercase tracking-widest text-stone-500">
          Cómo funciona
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {pasos.map((p, i) => (
            <li key={p.titulo} className="rounded-2xl bg-white p-6 ring-1 ring-stone-200">
              <span className="text-3xl font-black text-stone-300">{i + 1}</span>
              <h3 className="mt-2 text-lg font-bold">{p.titulo}</h3>
              <p className="mt-1 text-stone-600">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>
      <footer className="mt-auto text-sm text-stone-400">
        {MARCA.nombre} · {MARCA.slogan}
      </footer>
    </main>
  );
}
