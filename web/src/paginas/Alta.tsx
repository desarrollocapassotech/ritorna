import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { accesoRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useSinIndexar } from '../componentes/SinIndexar.tsx';
import { Turnstile } from '../componentes/Turnstile.tsx';
import { CampoContrasena, CampoWhatsApp } from '../componentes/Acceso.tsx';
import { Aviso, BarraAccion, Boton, Campo, CampoNumero, LogoRitorna, SelectorBuscable } from '../componentes/ui.tsx';
import { RUBROS } from '../utiles/rubros.ts';
import { urlSitio } from '../utiles/dominios.ts';

const SITEKEY = __TURNSTILE_SITEKEY__;

/** El comercio se da de alta solo: datos mínimos, después completa todo en Ajustes. */
export function Alta() {
  useSinIndexar();
  const navegar = useNavigate();
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('');
  const [premio, setPremio] = useState('');
  const [meta, setMeta] = useState(8);
  const [token, setToken] = useState('');
  const [intentos, setIntentos] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [telefono, setTelefono] = useState('');
  const [contrasena, setContrasena] = useState('');

  async function crear(e: FormEvent) {
    e.preventDefault();
    if (!rubro) return setError('Elegí el rubro');
    if (SITEKEY && !token) return setError('Esperá a que termine la verificación');
    setEnviando(true);
    setError('');
    try {
      await accesoRepo.alta({ nombre, rubro, premio, metaSellos: meta, telefono, contrasena, turnstile: token || undefined });
      navegar('/admin', { replace: true });
    } catch (err) {
      setError(mensajeDeError(err));
      setIntentos((n) => n + 1);
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pt-8 pb-32">
      <a href={urlSitio()} aria-label="Inicio">
        <LogoRitorna className="h-8" />
      </a>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Creá la tarjeta de tu comercio</h1>
        <p className="mt-1 text-stone-500">60 días gratis. Colores, logo y más premios los cambiás después.</p>
      </div>
      <form id="alta" onSubmit={crear} className="space-y-4">
        <Campo etiqueta="Nombre del comercio" icono="tienda" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <SelectorBuscable etiqueta="Rubro" icono="tienda" valor={rubro} opciones={RUBROS} alCambiar={setRubro} />
        <div className="grid grid-cols-[6rem_1fr] items-end gap-2">
          <CampoNumero etiqueta="Visitas" min={1} max={50} required valor={meta} alCambiar={setMeta} />
          <Campo etiqueta="Premio" icono="premio" required maxLength={120} placeholder="Un corte gratis" value={premio} onChange={(e) => setPremio(e.target.value)} />
        </div>
        <div className="space-y-4 pt-2">
          <p className="text-sm text-stone-500">Con estos datos entrás a tu panel desde cualquier celular o computadora.</p>
          <CampoWhatsApp valor={telefono} alCambiar={setTelefono} />
          <CampoContrasena nueva valor={contrasena} alCambiar={setContrasena} />
        </div>
        {SITEKEY && <Turnstile sitekey={SITEKEY} alToken={setToken} reiniciar={intentos} />}
        {error && <Aviso>{error}</Aviso>}
      </form>
      <p className="text-center text-sm text-stone-500">
        ¿Ya tenés cuenta?{' '}
        <Link to="/entrar" className="font-semibold text-tinta underline">
          Entrar
        </Link>
      </p>
      <BarraAccion>
        <Boton type="submit" form="alta" grande variante="oscuro" icono="check" className="w-full" disabled={enviando}>
          {enviando ? 'Creando…' : 'Crear mi tarjeta'}
        </Boton>
      </BarraAccion>
    </main>
  );
}
