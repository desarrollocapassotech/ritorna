// Contraste del color del comercio (WCAG 2.1), para que cualquier color elegido sea legible.

const TEXTO_CLARO = '#ffffff';
// Con negro puro, cualquier color alcanza al menos 4,58:1 contra blanco o contra negro.
const TEXTO_OSCURO = '#000000';
const BLANCO = '#ffffff';
/** Contraste mínimo para texto normal (WCAG AA). */
export const CONTRASTE_MINIMO = 4.5;

function aRgb(hex: string): [number, number, number] {
  const limpio = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!limpio) return [17, 24, 39];
  const n = Number.parseInt(limpio, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function aHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

function luminancia(hex: string): number {
  const [r, g, b] = aRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Color del texto que va encima de un fondo del color del comercio: blanco u oscuro, el que se lea mejor. */
export function textoSobre(fondo: string): string {
  return contraste(fondo, TEXTO_CLARO) >= contraste(fondo, TEXTO_OSCURO) ? TEXTO_CLARO : TEXTO_OSCURO;
}

/** El color del comercio usado como texto o detalle sobre blanco: se oscurece hasta que se lea. */
export function tintaSobreBlanco(color: string): string {
  const base = aRgb(color);
  for (let f = 1; f > 0; f -= 0.05) {
    const candidato = aHex([base[0] * f, base[1] * f, base[2] * f]);
    if (contraste(candidato, BLANCO) >= CONTRASTE_MINIMO) return candidato;
  }
  return TEXTO_OSCURO;
}

/**
 * Colores principales de una imagen (píxeles RGBA), del más al menos presente, para sugerirlos
 * como colores del comercio a partir de su logo. Ignora lo transparente y el blanco de fondo,
 * agrupa tonos parecidos (un dorado con degradé cuenta como un solo color) y solo devuelve
 * colores bien distintos entre sí.
 */
export function coloresDominantes(rgba: ArrayLike<number>, cantidad = 2): string[] {
  const cubetas = new Map<number, { n: number; r: number; g: number; b: number }>();
  let total = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const [r, g, b, a] = [rgba[i]!, rgba[i + 1]!, rgba[i + 2]!, rgba[i + 3]!];
    if (a < 128) continue;
    if (r > 235 && g > 235 && b > 235) continue; // fondo blanco
    const clave = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const c = cubetas.get(clave) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++;
    c.r += r;
    c.g += g;
    c.b += b;
    cubetas.set(clave, c);
    total++;
  }
  if (total === 0) return [];

  const tonos = [...cubetas.values()].map((c) => ({ n: c.n, rgb: [c.r / c.n, c.g / c.n, c.b / c.n] as [number, number, number] }));
  const distancia = (x: number[], y: number[]) => Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
  // Peso de cada tono: sus píxeles más los de tonos cercanos.
  const conPeso = tonos.map((t) => ({ ...t, peso: tonos.reduce((s, o) => (distancia(t.rgb, o.rgb) < 56 ? s + o.n : s), 0) }));
  conPeso.sort((a, b) => b.peso - a.peso);

  const elegidos: (typeof conPeso)[number][] = [];
  for (const t of conPeso) {
    if (elegidos.length >= cantidad) break;
    if (t.peso < total * 0.03) break;
    if (elegidos.every((e) => distancia(e.rgb, t.rgb) > 90)) elegidos.push(t);
  }
  return elegidos.map((e) => aHex(e.rgb));
}

/**
 * Colores de pantalla de un comercio. El primario va en los fondos fuertes; el secundario en los
 * acentos y, si se lee bien encima del primario (por ejemplo dorado sobre negro), en su texto.
 */
export function paletaComercio(primario: string, secundario: string | null) {
  const acento = secundario ?? primario;
  const textoSobreMarca = secundario && contraste(secundario, primario) >= CONTRASTE_MINIMO ? secundario : textoSobre(primario);
  return {
    marca: primario,
    marcaTexto: textoSobreMarca,
    marcaTinta: tintaSobreBlanco(primario),
    acento,
    acentoTexto: textoSobre(acento),
    acentoTinta: tintaSobreBlanco(acento),
  };
}
