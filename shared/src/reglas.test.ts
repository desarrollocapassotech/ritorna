import { describe, expect, it } from 'vitest';
import { normalizarTelefono } from './telefono.ts';
import { MENSAJE_POR_DEFECTO, armarMensaje, debeRecordar, hitosTarjeta, textoProgreso, progresoTarjeta, puedeCanjear, sellosDisponibles } from './reglas.ts';
import { fechaLocal, restarDias, diasEntre } from './fechas.ts';
import { registroSchema, validar, programaSchema } from './esquemas.ts';

describe('normalizarTelefono', () => {
  it.each([
    ['0343 15 412-3456', '5493434123456'],
    ['343 4123456', '5493434123456'],
    ['+54 9 343 412 3456', '5493434123456'],
    ['5493434123456', '5493434123456'],
    ['+54 343 4123456', '5493434123456'],
    ['011 15 1234-5678', '5491112345678'],
    ['11 1234 5678', '5491112345678'],
    ['(02954) 15 412345', '5492954412345'],
    ['0054 9 11 1234 5678', '5491112345678'],
  ])('%s → %s', (entrada, esperado) => {
    expect(normalizarTelefono(entrada)).toBe(esperado);
  });

  it.each(['', '1234', '15 412 3456', 'hola', '343 412 34567 8'])('rechaza %s', (entrada) => {
    expect(normalizarTelefono(entrada)).toBeNull();
  });
});

describe('sellos y canje', () => {
  it('calcula disponibles sin pasar a negativo', () => {
    expect(sellosDisponibles(12, 10)).toBe(2);
    expect(sellosDisponibles(3, 10)).toBe(0);
  });
  it('canjea solo con sellos suficientes', () => {
    expect(puedeCanjear(9, 10)).toBe(false);
    expect(puedeCanjear(10, 10)).toBe(true);
  });
  it('la tarjeta no pasa de la meta', () => {
    expect(progresoTarjeta(13, 10)).toEqual({ obtenidos: 10, faltantes: 0, premioDisponible: true });
    expect(progresoTarjeta(4, 10)).toEqual({ obtenidos: 4, faltantes: 6, premioDisponible: false });
  });
});

describe('fechas', () => {
  it('usa la fecha de Argentina', () => {
    // 2 de enero 02:30 UTC = 1 de enero 23:30 en Argentina
    expect(fechaLocal(new Date('2027-01-02T02:30:00Z'))).toBe('2027-01-01');
    expect(fechaLocal(new Date('2027-01-02T03:30:00Z'))).toBe('2027-01-02');
  });
  it('resta días y cuenta días', () => {
    expect(restarDias('2027-03-01', 1)).toBe('2027-02-28');
    expect(diasEntre('2026-12-20', '2027-01-04')).toBe(15);
  });
});

describe('recordatorios', () => {
  const base = {
    aceptaMensajes: true,
    ultimaVisita: '2026-12-01',
    ultimaVisitaEn: '2026-12-01T15:00:00.000Z',
    ultimoRecordatorioEn: null,
    hoy: '2026-12-31',
    diasParaRecordar: 30,
  };
  it('recuerda al cumplirse los días', () => expect(debeRecordar(base)).toBe(true));
  it('no recuerda antes', () => expect(debeRecordar({ ...base, hoy: '2026-12-30' })).toBe(false));
  it('no recuerda sin consentimiento', () => expect(debeRecordar({ ...base, aceptaMensajes: false })).toBe(false));
  it('no recuerda dos veces', () =>
    expect(debeRecordar({ ...base, ultimoRecordatorioEn: '2026-12-31T12:00:00.000Z' })).toBe(false));
  const datos = { nombre: 'Ana', comercio: 'Barber Bros', dias: 30, disponibles: 6, metaSellos: 8, premio: 'Un corte gratis' };
  it('arma el mensaje', () =>
    expect(armarMensaje('Hola {nombre}, hace {dias} días en {comercio}', datos)).toBe('Hola Ana, hace 30 días en Barber Bros'));
  it('arma el mensaje por defecto con lo que le falta para el premio', () =>
    expect(armarMensaje(MENSAJE_POR_DEFECTO, datos)).toBe('¡Hola Ana! Te esperamos en Barber Bros: te faltan 2 visitas para un corte gratis.'));
  it('{progreso} en singular y con el premio listo', () => {
    expect(textoProgreso(7, 8, 'Un corte gratis')).toBe('te falta 1 visita para un corte gratis');
    expect(textoProgreso(9, 8, 'Un corte gratis')).toBe('ya tenés un corte gratis esperándote');
    expect(textoProgreso(0, 5, 'LAVADO gratis')).toBe('te faltan 5 visitas para LAVADO gratis');
  });
});

describe('registroSchema', () => {
  it('normaliza el celular y deja el consentimiento desmarcado', () => {
    const r = validar(registroSchema, { nombre: ' Ana ', telefono: '0343 15 412-3456' });
    expect(r).toEqual({ ok: true, datos: { nombre: 'Ana', telefono: '5493434123456', aceptaMensajes: false } });
  });
  it('da mensajes en castellano', () => {
    expect(validar(registroSchema, { nombre: 'Ana', telefono: '12' })).toEqual({ ok: false, mensaje: 'Celular inválido' });
    expect(validar(registroSchema, { nombre: '', telefono: '3434123456' })).toEqual({ ok: false, mensaje: 'Revisá el nombre' });
    expect(validar(programaSchema, { metaSellos: 0, premio: 'x', diasParaRecordar: 1, mensajeRecordatorio: 'x' })).toEqual({
      ok: false,
      mensaje: 'Revisá los sellos para el premio',
    });
  });
});

describe('premios parciales', () => {
  const parciales = [
    { sellos: 3, premio: '15% de descuento' },
    { sellos: 5, premio: '30% de descuento' },
  ];
  const estados = (disp: number, usados: number[] = []) =>
    hitosTarjeta(disp, 8, 'Un corte gratis', parciales, usados).map((h) => `${h.sellos}:${h.estado}`);

  it('cada hito se desbloquea al llegar a sus sellos y queda usado al canjearlo', () => {
    expect(estados(2)).toEqual(['3:bloqueado', '5:bloqueado', '8:bloqueado']);
    expect(estados(3)).toEqual(['3:disponible', '5:bloqueado', '8:bloqueado']);
    expect(estados(6, [3])).toEqual(['3:usado', '5:disponible', '8:bloqueado']);
    expect(estados(9, [3, 5])).toEqual(['3:usado', '5:usado', '8:disponible']);
  });
  it('ignora parciales que piden más sellos que la meta (si la meta bajó)', () =>
    expect(hitosTarjeta(0, 4, 'Corte', parciales).map((h) => h.sellos)).toEqual([3, 4]));
  it('{progreso} habla del próximo premio o del que ya puede usar', () => {
    expect(textoProgreso(1, 8, 'Un corte gratis', parciales)).toBe('te faltan 2 visitas para 15% de descuento');
    expect(textoProgreso(3, 8, 'Un corte gratis', parciales)).toBe('ya tenés 15% de descuento esperándote');
    expect(textoProgreso(4, 8, 'Un corte gratis', parciales, [3])).toBe('te falta 1 visita para 30% de descuento');
    expect(textoProgreso(7, 8, 'Un corte gratis', parciales, [3, 5])).toBe('te falta 1 visita para un corte gratis');
  });
  it('valida los parciales contra la meta', () => {
    const base = { metaSellos: 8, premio: 'Corte', diasParaRecordar: 30, mensajeRecordatorio: 'Hola' };
    expect(validar(programaSchema, base)).toEqual({ ok: true, datos: { ...base, premiosParciales: [] } });
    expect(validar(programaSchema, { ...base, premiosParciales: [{ sellos: 8, premio: 'x' }] }).ok).toBe(false);
    expect(validar(programaSchema, { ...base, premiosParciales: [{ sellos: 2, premio: 'x' }, { sellos: 4, premio: 'y' }, { sellos: 6, premio: 'z' }] }).ok).toBe(false);
  });
});
