import { describe, expect, it } from 'vitest';
import { normalizarTelefono } from './telefono.ts';
import { armarMensaje, debeRecordar, progresoTarjeta, puedeCanjear, sellosDisponibles } from './reglas.ts';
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
  it('arma el mensaje', () =>
    expect(armarMensaje('Hola {nombre}, hace {dias} días en {comercio}', { nombre: 'Ana', comercio: 'Peluquería', dias: 30 })).toBe(
      'Hola Ana, hace 30 días en Peluquería',
    ));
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
