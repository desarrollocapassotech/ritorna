import { useState, type FormEvent } from 'react';
import type { ComercioPublico } from '@ritorna/shared/web';
import { clienteFinalRepo } from '../../repos/clienteFinal.ts';
import { mensajeDeError } from '../../repos/http.ts';
import { Aviso, BarraAccion, Boton, Campo, Interruptor } from '../../componentes/ui.tsx';
import { Icono } from '../../componentes/iconos.tsx';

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
  const [acepta, setAcepta] = useState(true);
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
      <div className="flex items-center gap-4 rounded-3xl bg-[var(--marca)] p-5 text-[var(--marca-texto)] shadow-lg shadow-black/10">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--marca-texto)]/15">
          <Icono nombre="premio" className="h-7 w-7" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium opacity-80">Juntá {comercio.metaSellos} sellos y ganá</p>
          <p className="text-xl font-bold leading-tight tracking-tight">{comercio.premio}</p>
        </div>
      </div>
      {aviso && <Aviso tipo="info">{aviso}</Aviso>}
      {modo === 'registro' && (
        <Campo etiqueta="Nombre" icono="clientes" required maxLength={80} autoComplete="given-name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      )}
      <Campo
        etiqueta="Celular"
        icono="celular"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="343 412 3456"
        value={telefono}
        onChange={(e) => setTelefono(e.target.value)}
      />
      {modo === 'registro' && <Interruptor icono="whatsapp" texto="Avisos por WhatsApp" activo={acepta} alCambiar={setAcepta} />}
      <p className="flex items-center gap-2 px-1 text-xs text-stone-500">
        <Icono nombre="candado" className="h-4 w-4" />
        Tus datos son solo para tu tarjeta{modo === 'registro' ? ' y, si aceptás, para avisarte.' : '.'}
      </p>
      {error && <Aviso>{error}</Aviso>}
      <BarraAccion>
        <Boton type="submit" grande icono={modo === 'registro' ? 'sello' : 'celular'} className="w-full" disabled={enviando}>
          {enviando ? 'Enviando…' : modo === 'registro' ? 'Crear mi tarjeta' : 'Recuperar mi tarjeta'}
        </Boton>
        <button
          type="button"
          className="w-full py-2.5 text-sm font-medium text-stone-500 transition hover:text-tinta"
          onClick={() => {
            setModo(modo === 'registro' ? 'recuperar' : 'registro');
            setError('');
          }}
        >
          {modo === 'registro' ? '¿Ya tenés tarjeta?' : 'Soy nuevo'}
        </button>
      </BarraAccion>
    </form>
  );
}
