import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { accesoRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useSinIndexar } from '../componentes/SinIndexar.tsx';
import { Aviso, BarraAccion, Boton, Campo, LogoRitorna } from '../componentes/ui.tsx';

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
        <EntrarConClave />
      )}
    </main>
  );
}

/** Sin link: entrar con la clave de rescate que se guardó al darse de alta. */
function EntrarConClave() {
  const navegar = useNavigate();
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      await accesoRepo.entrarConClave(clave);
      navegar('/admin', { replace: true });
    } catch (err) {
      setError(mensajeDeError(err));
      setEnviando(false);
    }
  }

  return (
    <>
      <form id="clave" onSubmit={entrar} className="space-y-4">
        <Campo
          etiqueta="Clave de rescate"
          icono="candado"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
          maxLength={60}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        {error && <Aviso>{error}</Aviso>}
      </form>
      <p className="text-center text-sm text-stone-500">
        ¿Todavía no tenés cuenta?{' '}
        <Link to="/alta" className="font-semibold text-tinta underline">
          Crear mi tarjeta
        </Link>
      </p>
      <BarraAccion>
        <Boton type="submit" form="clave" variante="oscuro" grande icono="flecha" className="w-full" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Boton>
      </BarraAccion>
    </>
  );
}
