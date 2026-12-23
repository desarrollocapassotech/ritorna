import { altaComercioSchema, validar, type AltaComercio, type Configuracion } from '@ritorna/shared';
import * as comercios from '../datos/comercios.ts';
import { codigoPg, UNICO_REPETIDO, type Db } from '../datos/db.ts';
import { generarLinkAcceso } from './acceso.ts';
import { ErrorDominio } from './errores.ts';
import type { Reloj } from './reloj.ts';

export async function configuracion(db: Db, comercioId: string): Promise<Configuracion> {
  const c = await comercios.obtenerConfiguracion(db, comercioId);
  if (!c) throw new ErrorDominio('no_encontrado', 'Comercio no encontrado');
  return c;
}

export async function guardarConfiguracion(
  db: Db,
  comercioId: string,
  datos: { comercio: Parameters<typeof comercios.actualizarConfiguracion>[2]; programa: Parameters<typeof comercios.actualizarConfiguracion>[3] },
): Promise<Configuracion> {
  await comercios.actualizarConfiguracion(db, comercioId, datos.comercio, datos.programa);
  return configuracion(db, comercioId);
}

/** Alta de comercio con su programa. Devuelve el primer link de acceso. */
export async function darDeAlta(db: Db, reloj: Reloj, alta: AltaComercio, urlPublica: string) {
  const v = validar(altaComercioSchema, alta);
  if (!v.ok) throw new ErrorDominio('datos_invalidos', v.mensaje);
  const datos = v.datos;
  let id: string;
  try {
    id = await comercios.crearComercio(db, datos);
  } catch (e) {
    if (codigoPg(e) === UNICO_REPETIDO) throw new ErrorDominio('conflicto', `Ya existe un comercio con el slug "${datos.slug}"`);
    throw e;
  }
  return { comercioId: id, link: await generarLinkAcceso(db, reloj, id, urlPublica) };
}

export async function idPorSlug(db: Db, slug: string): Promise<string> {
  const c = await comercios.buscarIdPorSlug(db, slug);
  if (!c) throw new ErrorDominio('no_encontrado', `No existe el comercio "${slug}"`);
  return c.id;
}
