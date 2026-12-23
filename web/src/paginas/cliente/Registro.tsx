import { useState, type FormEvent } from 'react';
import type { ComercioPublico } from '@ritorna/shared/web';
import { clienteFinalRepo } from '../../repos/clienteFinal.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, Boton, Campo } from '../../componentes/ui.tsx';

export function Registro({
  slug,
  comercio,
  aviso,
  alTerminar,
}: {
  slug: string;
  comercio: ComercioPublico;
  aviso?: string;
  alTerminar: () => void;
}) {
  const [modo, setModo] = useState<'registro' | 'recuperar'>('registro');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      if (modo === 'registro') await clienteFinalRepo.registrar(slug, { nombre, telefono, aceptaMensajes: acepta });
      else await clienteFinalRepo.recuperar(slug, telefono);
      alTerminar();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="rounded-2xl bg-[var(--marca)] p-5 text-white">
        <p className="text-sm opacity-80">Juntá {comercio.metaSellos} sellos y ganá</p>
        <p className="text-2xl font-bold">{comercio.premio}</p>
      </div>
      {aviso && <Aviso tipo="info">{aviso}</Aviso>}
      <h2 className="pt-2 text-xl font-bold">{modo === 'registro' ? 'Sacá tu tarjeta' : 'Recuperá tu tarjeta'}</h2>
      {modo === 'registro' && (
        <Campo etiqueta="Tu nombre" required maxLength={80} autoComplete="given-name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      )}
      <Campo
        etiqueta="Tu celular"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="Ej: 343 412 3456"
        value={telefono}
        onChange={(e) => setTelefono(e.target.value)}
      />
      {modo === 'registro' && (
        <label className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-stone-200">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--marca)]" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
          <span className="text-sm text-stone-700">Acepto que {comercio.nombre} me escriba por WhatsApp para recordarme volver.</span>
        </label>
      )}
      <p className="text-xs text-stone-500">
        {comercio.nombre} usa tu nombre y celular solo para tu tarjeta de sellos
        {modo === 'registro' ? ' y, si aceptás, para escribirte por WhatsApp.' : '.'}
      </p>
      {error && <Aviso>{error}</Aviso>}
      <Boton type="submit" grande className="w-full" disabled={enviando}>
        {enviando ? 'Enviando…' : modo === 'registro' ? 'Crear mi tarjeta' : 'Recuperar mi tarjeta'}
      </Boton>
      <button
        type="button"
        className="w-full py-2 text-sm text-stone-600 underline"
        onClick={() => {
          setModo(modo === 'registro' ? 'recuperar' : 'registro');
          setError('');
        }}
      >
        {modo === 'registro' ? 'Ya tengo tarjeta en otro celular o navegador' : 'Soy nuevo, quiero mi tarjeta'}
      </button>
    </form>
  );
}
