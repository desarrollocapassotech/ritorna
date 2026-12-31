import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { DIAS_PRUEBA } from '@ritorna/shared/web';
import { accesoRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useSinIndexar } from '../componentes/SinIndexar.tsx';
import { Turnstile } from '../componentes/Turnstile.tsx';
import { CampoContrasena, CampoWhatsApp } from '../componentes/Acceso.tsx';
import { Icono } from '../componentes/iconos.tsx';
import { Aviso, BarraAccion, Boton, Campo, CampoNumero, LogoRitorna, SelectorBuscable } from '../componentes/ui.tsx';
import { RUBROS } from '../utiles/rubros.ts';
import { urlSitio } from '../utiles/dominios.ts';
import { PRECIO_MENSUAL, precioTexto } from '../utiles/sitio.ts';
import { WhatsAppFlotante } from '../componentes/WhatsAppFlotante.tsx';

const SITEKEY = __TURNSTILE_SITEKEY__;

/**
 * El comercio se da de alta solo, con datos mínimos, y entra directo a su panel (ve su QR).
 * La suscripción de Mercado Pago se pide desde el panel antes de que termine la prueba gratis.
 */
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
      window.scrollTo(0, 0);
      navegar('/admin/qr', { replace: true, state: { bienvenida: true } });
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
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 ring-inset">
          <Icono nombre="check" className="h-4 w-4" />
          {DIAS_PRUEBA} días gratis · {PRECIO_MENSUAL ? `después ${precioTexto(PRECIO_MENSUAL)}/mes` : 'sin tarjeta'}
        </p>
        <p className="mt-2 text-sm text-stone-500">Al terminar ya ves tu QR y sumás tu primer sello.</p>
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
      <WhatsAppFlotante mensaje="¡Hola! Estoy creando mi tarjeta en Ritorna y tengo una duda." arriba />
      <BarraAccion>
        <Boton type="submit" form="alta" grande variante="oscuro" icono="flecha" className="w-full" disabled={enviando}>
          {enviando ? 'Creando…' : 'Crear mi tarjeta'}
        </Boton>
      </BarraAccion>
    </main>
  );
}
