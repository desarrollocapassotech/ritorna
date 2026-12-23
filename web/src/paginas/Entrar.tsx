import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { accesoRepo } from '../repos/panel.ts';
import { ErrorHttp, mensajeDeError } from '../repos/http.ts';
import { DIAS_PRUEBA } from '@ritorna/shared/web';
import { CuentaPendiente } from '../componentes/Suscripcion.tsx';
import { useSinIndexar } from '../componentes/SinIndexar.tsx';
import { Aviso, BarraAccion, Boton, LogoRitorna } from '../componentes/ui.tsx';
import { CampoContrasena, CampoWhatsApp } from '../componentes/Acceso.tsx';

/**
 * /entrar#token. El token se consume recién al tocar el botón (POST), así la vista
 * previa de WhatsApp no lo gasta: el fragmento # ni siquiera llega al servidor.
 */
export function Entrar() {
  useSinIndexar();
  const navegar = useNavigate();
  const [token] = useState(() => window.location.hash.slice(1));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function entrar() {
    setEnviando(true);
    setError('');
    try {
      await accesoRepo.entrar(token);
      history.replaceState(null, '', '/entrar');
      navegar('/admin', { replace: true });
    } catch (e) {
      setError(mensajeDeError(e));
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <LogoRitorna className="mx-auto h-10" />
      {token ? (
        <>
          {error && <Aviso>{error} Pedí un nuevo link de acceso.</Aviso>}
          <BarraAccion>
            <Boton variante="oscuro" grande icono="flecha" className="w-full" onClick={entrar} disabled={enviando}>
              {enviando ? 'Entrando…' : 'Entrar a mi panel'}
            </Boton>
          </BarraAccion>
        </>
      ) : (
        <EntrarConContrasena />
      )}
    </main>
  );
}

const WHATSAPP_AYUDA = __WHATSAPP_CONTACTO__;

/** Sin link: entrar con WhatsApp y contraseña. */
function EntrarConContrasena() {
  const navegar = useNavigate();
  const [telefono, setTelefono] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [olvido, setOlvido] = useState(false);
  const [pendiente, setPendiente] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await accesoRepo.entrarConContrasena(telefono, contrasena);
      navegar('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ErrorHttp && err.codigo === 'pendiente') return setPendiente(true);
      setError(mensajeDeError(err));
      setEnviando(false);
    }
  }

  const ayuda = WHATSAPP_AYUDA
    ? `https://wa.me/${WHATSAPP_AYUDA}?text=${encodeURIComponent('Hola! Me olvidé la contraseña de mi panel de Ritorna.')}`
    : '';

  if (pendiente) return <CuentaPendiente diasPrueba={DIAS_PRUEBA} />;

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Entrar a tu panel</h1>
        <p className="mt-1 text-stone-500">Con el WhatsApp y la contraseña que cargaste.</p>
      </div>
      <form id="entrar" onSubmit={entrar} className="space-y-4">
        <CampoWhatsApp valor={telefono} alCambiar={setTelefono} />
        <CampoContrasena valor={contrasena} alCambiar={setContrasena} />
        {error && <Aviso>{error}</Aviso>}
      </form>
      <div className="space-y-3 text-center text-sm text-stone-500">
        <button type="button" className="font-semibold text-tinta underline" onClick={() => setOlvido((v) => !v)}>
          Me olvidé la contraseña
        </button>
        {olvido && (
          <p className="rounded-2xl bg-stone-50 p-3 text-left">
            Si tenés el panel abierto en otro celular o computadora, cambiala en Ajustes.
            {ayuda ? (
              <>
                {' '}Si no,{' '}
                <a href={ayuda} target="_blank" rel="noopener noreferrer" className="font-semibold text-tinta underline">
                  escribinos por WhatsApp
                </a>{' '}
                y te ayudamos a entrar.
              </>
            ) : (
              ' Si no, escribinos y te ayudamos a entrar.'
            )}
          </p>
        )}
        <p>
          ¿Todavía no tenés cuenta?{' '}
          <Link to="/alta" className="font-semibold text-tinta underline">
            Crear mi tarjeta
          </Link>
        </p>
      </div>
      <BarraAccion>
        <Boton type="submit" form="entrar" variante="oscuro" grande icono="flecha" className="w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Boton>
      </BarraAccion>
    </>
  );
}
