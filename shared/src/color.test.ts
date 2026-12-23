import { describe, expect, it } from 'vitest';
import { CONTRASTE_MINIMO, coloresDominantes, contraste, paletaComercio, textoSobre, tintaSobreBlanco } from './color.ts';

describe('contraste del color del comercio', () => {
  it('usa texto blanco sobre colores oscuros y oscuro sobre colores claros', () => {
    expect(textoSobre('#7c3aed')).toBe('#ffffff');
    expect(textoSobre('#111827')).toBe('#ffffff');
    expect(textoSobre('#fde047')).toBe('#000000');
    expect(textoSobre('#ffffff')).toBe('#000000');
  });

  it('el texto elegido siempre se lee sobre el color', () => {
    for (const c of ['#7c3aed', '#0284c7', '#fde047', '#22c55e', '#f97316', '#ffffff', '#000000', '#808080']) {
      expect(contraste(c, textoSobre(c))).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    }
  });

  it('oscurece colores claros para usarlos sobre blanco y deja igual los oscuros', () => {
    expect(tintaSobreBlanco('#111827')).toBe('#111827');
    for (const c of ['#fde047', '#22c55e', '#ffffff', '#0284c7']) {
      expect(contraste(tintaSobreBlanco(c), '#ffffff')).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    }
  });

  it('un color inválido no rompe la pantalla', () => {
    expect(textoSobre('rojo')).toBe('#ffffff');
    expect(contraste(tintaSobreBlanco('rojo'), '#ffffff')).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
  });
});

describe('colores dominantes de un logo', () => {
  const pixeles = (...grupos: [number, number[], number?][]) =>
    grupos.flatMap(([n, [r, g, b], a = 255]) => Array.from({ length: n }, () => [r!, g!, b!, a]).flat());

  it('toma el fondo negro y el dorado de un logo, aunque el dorado tenga degradé', () => {
    const datos = pixeles([600, [8, 8, 8]], [150, [212, 175, 55]], [120, [196, 160, 48]], [100, [228, 190, 70]]);
    const [primario, secundario] = coloresDominantes(datos);
    expect(primario).toBe('#080808');
    expect(contraste(secundario!, '#d4af37')).toBeLessThan(1.3);
  });

  it('ignora lo transparente y el fondo blanco', () => {
    const datos = pixeles([900, [255, 255, 255]], [500, [0, 0, 0], 0], [200, [224, 98, 42]], [80, [58, 42, 36]]);
    expect(coloresDominantes(datos)).toEqual(['#e0622a', '#3a2a24']);
  });

  it('no repite tonos parecidos ni toma colores casi ausentes', () => {
    const datos = pixeles([500, [29, 78, 216]], [300, [37, 99, 235]], [5, [220, 38, 38]]);
    expect(coloresDominantes(datos)).toHaveLength(1);
  });

  it('una imagen vacía o toda blanca no sugiere nada', () => {
    expect(coloresDominantes([])).toEqual([]);
    expect(coloresDominantes(pixeles([100, [250, 250, 250]]))).toEqual([]);
  });
});

describe('paleta del comercio', () => {
  it('sin secundario, todo sale del primario', () => {
    expect(paletaComercio('#7c3aed', null)).toMatchObject({ marca: '#7c3aed', marcaTexto: '#ffffff', acento: '#7c3aed' });
  });
  it('dorado sobre negro: el texto de los botones va en dorado', () => {
    expect(paletaComercio('#0a0a0a', '#d4af37')).toMatchObject({ marcaTexto: '#d4af37', acento: '#d4af37' });
  });
  it('si el secundario no se lee sobre el primario, el texto vuelve a blanco o negro', () => {
    const p = paletaComercio('#1d4ed8', '#2563eb');
    expect(p.marcaTexto).toBe('#ffffff');
    expect(contraste(p.acentoTinta, '#ffffff')).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
  });
});
