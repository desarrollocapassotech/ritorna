/**
 * Normaliza un celular argentino al formato de wa.me: 549 + área + número,
 * sin el 0 del área ni el 15. Devuelve null si no se puede interpretar.
 *
 * Acepta, entre otros: "0343 15 412-3456", "+54 9 343 4123456",
 * "343 4123456", "11 1234-5678", "5493434123456".
 */
export function normalizarTelefono(entrada: string): string | null {
  let d = entrada.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54') && d.length >= 12) {
    d = d.slice(2);
    if (d.startsWith('9')) d = d.slice(1);
  }
  if (d.startsWith('0')) d = d.slice(1);

  if (d.length === 12) d = quitar15(d) ?? d;
  if (d.length !== 10) return null;
  if (d.startsWith('0') || d.startsWith('15')) return null;
  return `549${d}`;
}

function quitar15(d: string): string | null {
  // Códigos de área de 2, 3 o 4 dígitos. El AMBA (11) es el único de 2.
  const largos = d.startsWith('11') ? [2] : [3, 4, 2];
  for (const largo of largos) {
    if (d.slice(largo, largo + 2) === '15') return d.slice(0, largo) + d.slice(largo + 2);
  }
  return null;
}

/** Últimos 4 dígitos, para mostrar sin exponer el número completo. */
export function finalTelefono(telefono: string): string {
  return telefono.slice(-4);
}
