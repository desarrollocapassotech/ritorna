import { useState } from 'react';
import { useNavigate } from 'react-router';
import { accesoRepo } from '../repos/panel.ts';
import { mensajeDeError } from '../repos/http.ts';
import { useSinIndexar } from '../componentes/SinIndexar.tsx';
import { Aviso, Boton, LogoRitorna } from '../componentes/ui.tsx';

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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6 text-center">
      <LogoRitorna className="text-3xl" />
      {token ? (
        <>
          <p className="text-stone-600">Tocá el botón para entrar al panel de tu comercio desde este dispositivo.</p>
          <Boton variante="oscuro" grande className="w-full" onClick={entrar} disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar a mi panel'}
          </Boton>
          {error && <Aviso>{error} Pedí un nuevo link de acceso.</Aviso>}
        </>
      ) : (
        <Aviso tipo="info">Este link no tiene código de acceso. Pedí un nuevo link de acceso.</Aviso>
      )}
    </main>
  );
}
