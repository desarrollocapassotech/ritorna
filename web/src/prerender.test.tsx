// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { PAGINAS_RUBRO } from '@ritorna/shared/web';
import { paginas } from './prerender.tsx';
import { Home } from './paginas/Home.tsx';
import { ProveedorToasts } from './componentes/toast.tsx';

// El HTML prearmado tiene que coincidir con lo que dibuja el navegador: si no, React lo descarta y la página parpadea.
describe('presentación prearmada', () => {
  // jsdom no trae estas APIs del navegador.
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  HTMLMediaElement.prototype.pause = () => {};

  it('trae el título, el botón y las preguntas en el HTML', () => {
    const home = paginas().find((p) => p.camino === '/')!;
    expect(home.html).toContain('Tarjeta de sellos digital para');
    expect(home.html).toContain('Crear mi tarjeta gratis');
    expect(home.html).toContain('¿Cómo cancelo?');
    const barberias = paginas().find((p) => p.camino === '/barberias')!;
    expect(barberias.titulo).toContain('barberías');
    expect(barberias.html).toContain('para <!-- -->barberías</h1>');
  });

  for (const camino of ['/', `/${PAGINAS_RUBRO[1].camino}`]) {
    it(`se hidrata sin diferencias: ${camino}`, async () => {
      const pagina = paginas().find((p) => p.camino === camino)!;
      const raiz = document.createElement('div');
      raiz.innerHTML = pagina.html!.replace(/^(<link rel="preload"[^>]*\/>)+/, '');
      document.body.replaceChildren(raiz);
      // El navegador toma el atributo muted del HTML como estado inicial; jsdom no.
      raiz.querySelectorAll('video').forEach((v) => (v.muted = true));
      const errores = vi.spyOn(console, 'error').mockImplementation(() => {});
      const fallas: unknown[] = [];
      const rubro = PAGINAS_RUBRO.find((p) => `/${p.camino}` === camino);
      const router = createMemoryRouter([{ path: camino, element: <Home pagina={rubro ?? null} /> }], { initialEntries: [camino] });
      await act(async () => {
        hydrateRoot(
          raiz,
          <StrictMode>
            <ProveedorToasts>
              <RouterProvider router={router} />
            </ProveedorToasts>
          </StrictMode>,
          { onRecoverableError: (e) => fallas.push(e) },
        );
      });
      expect(fallas).toEqual([]);
      expect(errores.mock.calls.filter((c) => /hydrat/i.test(String(c[0])))).toEqual([]);
      errores.mockRestore();
    });
  }
});
