import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { DIAS_PRUEBA } from '@ritorna/shared/web';
import { accesoRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useSinIndexar } from '../componentes/SinIndexar.tsx';
import { Turnstile } from '../componentes/Turnstile.tsx';
import { CampoContrasena, CampoWhatsApp } from '../componentes/Acceso.tsx';
import { CuentaPendiente } from '../componentes/Suscripcion.tsx';
import { Icono } from '../componentes/iconos.tsx';
import { Aviso, BarraAccion, Boton, Campo, CampoNumero, LogoRitorna, SelectorBuscable } from '../componentes/ui.tsx';
import { RUBROS } from '../utiles/rubros.ts';
import { urlSitio } from '../utiles/dominios.ts';

const SITEKEY = __TURNSTILE_SITEKEY__;

/**
 * El comercio se da de alta solo: datos mínimos y después la suscripción de Mercado Pago.
 * La cuenta queda pendiente hasta que se confirma la suscripción (desde el admin).
 */
export function Alta() {
  useSinIndexar();
  const [creado, setCreado] = useState(false);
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
      setCreado(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(mensajeDeError(err));
      setIntentos((n) => n + 1);
      setEnviando(false);
    }
  }

  if (creado)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-6">
        <a href={urlSitio()} aria-label="Inicio">
          <LogoRitorna className="h-8" />
        </a>
        <CuentaPendiente nombre={nombre.trim()} premio={premio.trim()} meta={meta} diasPrueba={DIAS_PRUEBA} />
      </main>
    );

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 pt-8 pb-32">
      <a href={urlSitio()} aria-label="Inicio">
        <LogoRitorna className="h-8" />
      </a>
      <div>
        <p className="text-sm font-semibold text-stone-500">Paso 1 de 2</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Creá la tarjeta de tu comercio</h1>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 ring-inset">
          <Icono nombre="check" className="h-4 w-4" />
          {DIAS_PRUEBA} días sin pagar nada
        </p>
      </div>
      <form id="alta" onSubmit={crear} className="space-y-4">
        <Campo etiqueta="Nombre del comercio" icono="tienda" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <SelectorBuscable etiqueta="Rubro" icono="tienda" valor={rubro} opciones={RUBROS} alCambiar={setRubro} />
        <div className="grid grid-cols-[6rem_1fr] items-end gap-2">
          <CampoNumero etiqueta="Visitas" min={1} max={50} required valor={meta} alCambiar={setMeta} />
          <Campo etiqueta="Premio" icono="premio" required maxLength={120} placeholder="Un corte gratis" value={premio} onChange={(e) => setPremio(e.target.value)} />
        </div>
        <div className="space-y-4 pt-2">
          <p className="text-sm text-stone-500">Para entrar a tu panel.</p>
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
        <Boton type="submit" form="alta" grande variante="oscuro" icono="flecha" className="w-full" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Seguir'}
        </Boton>
      </BarraAccion>
    </main>
  );
}
