import { lazy, StrictMode, Suspense, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { PAGINAS_RUBRO } from '@ritorna/shared/web';
import { createBrowserRouter, RouterProvider } from 'react-router';
import './index.css';
import { Home } from './paginas/Home.tsx';
import { NoEncontrada } from './paginas/NoEncontrada.tsx';
import { Legales } from './paginas/Legales.tsx';
import { Entrar } from './paginas/Entrar.tsx';
import { Alta } from './paginas/Alta.tsx';
import { PaginaCliente } from './paginas/cliente/PaginaCliente.tsx';
import { Cargando } from './componentes/ui.tsx';
import { ProveedorToasts } from './componentes/toast.tsx';

const panel = () => import('./paginas/admin/index.ts');
const LayoutPanel = lazy(() => panel().then((m) => ({ default: m.LayoutPanel })));
const Inicio = lazy(() => panel().then((m) => ({ default: m.Inicio })));
const Clientes = lazy(() => panel().then((m) => ({ default: m.Clientes })));
const Escribir = lazy(() => panel().then((m) => ({ default: m.Escribir })));
const Configuracion = lazy(() => panel().then((m) => ({ default: m.Configuracion })));
const Qr = lazy(() => panel().then((m) => ({ default: m.Qr })));

const gestion = () => import('./paginas/gestion/index.ts');
const LayoutGestion = lazy(() => gestion().then((m) => ({ default: m.LayoutGestion })));
const ListaComercios = lazy(() => gestion().then((m) => ({ default: m.ListaComercios })));
const DetalleComercio = lazy(() => gestion().then((m) => ({ default: m.DetalleComercio })));

const conCarga = (n: ReactNode) => <Suspense fallback={<Cargando />}>{n}</Suspense>;

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  ...PAGINAS_RUBRO.map((p) => ({ path: `/${p.camino}`, element: <Home pagina={p} /> })),
  { path: '/terminos', element: <Legales tipo="terminos" /> },
  { path: '/privacidad', element: <Legales tipo="privacidad" /> },
  { path: '/c/:slug', element: <PaginaCliente /> },
  { path: '/entrar', element: <Entrar /> },
  { path: '/alta', element: <Alta /> },
  {
    path: '/admin',
    element: conCarga(<LayoutPanel />),
    children: [
      { index: true, element: conCarga(<Inicio />) },
      { path: 'clientes', element: conCarga(<Clientes />) },
      { path: 'escribir', element: conCarga(<Escribir />) },
      { path: 'configuracion', element: conCarga(<Configuracion />) },
      { path: 'qr', element: conCarga(<Qr />) },
    ],
  },
  {
    path: '/gestion',
    element: conCarga(<LayoutGestion />),
    children: [
      { index: true, element: conCarga(<ListaComercios />) },
      { path: ':id', element: conCarga(<DetalleComercio />) },
    ],
  },
  { path: '*', element: <NoEncontrada /> },
]);

const app = (
  <StrictMode>
    <ProveedorToasts>
      <RouterProvider router={router} />
    </ProveedorToasts>
  </StrictMode>
);

// Las páginas de la presentación llegan prearmadas (scripts/construir.mjs): se hidratan.
// El resto de las pantallas llega con el contenedor vacío.
const raiz = document.getElementById('root')!;
if (raiz.firstElementChild) hydrateRoot(raiz, app);
else createRoot(raiz).render(app);
