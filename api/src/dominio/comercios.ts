import { altaComercioSchema, MENSAJE_POR_DEFECTO, validar, type AltaComercioEntrada, type AltaPublica, type Configuracion } from '@ritorna/shared';
import { generarToken } from '../seguridad/tokens.ts';
import { hashContrasena } from '../seguridad/contrasena.ts';
import * as comercios from '../datos/comercios.ts';
import { codigoPg, restriccionPg, UNICO_REPETIDO, type Db } from '../datos/db.ts';
import { abrirSesion, generarLinkAcceso } from './acceso.ts';

/** Color con el que arranca un comercio nuevo; lo cambia en Ajustes. */
const COLOR_INICIAL = '#1c1917';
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
export async function darDeAlta(db: Db, reloj: Reloj, alta: AltaComercioEntrada, urlPublica: string) {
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

/** "Peluquería Juan & Hijos" → "peluqueria-juan-hijos". */
export function slugDesdeNombre(nombre: string): string {
  const s = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return s || 'comercio';
}

/**
 * Alta hecha por el propio comercio desde la web. Arma el slug con el nombre (si está tomado,
 * le suma un número), guarda WhatsApp y contraseña y abre la sesión en este dispositivo.
 */
export async function altaPublica(db: Db, reloj: Reloj, datos: AltaPublica, nombreDispositivo: string) {
  const claveHash = await hashContrasena(datos.contrasena);
  const base = slugDesdeNombre(datos.nombre);
  const alta = (slug: string): AltaComercioEntrada => ({
    slug,
    comercio: { nombre: datos.nombre, rubro: datos.rubro, colorPrimario: COLOR_INICIAL, colorSecundario: null, logoUrl: null },
    programa: {
      metaSellos: datos.metaSellos,
      premio: datos.premio,
      diasParaRecordar: 30,
      mensajeRecordatorio: MENSAJE_POR_DEFECTO,
    },
  });
  for (let i = 1; i <= 20; i++) {
    const slug = i === 1 ? base : i < 10 ? `${base}-${i}` : `${base}-${generarToken().slice(0, 4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
    const v = validar(altaComercioSchema, alta(slug));
    if (!v.ok) throw new ErrorDominio('datos_invalidos', v.mensaje);
    try {
      const comercioId = await comercios.crearComercio(db, v.datos, { telefono: datos.telefono, claveHash });
      const sesionToken = await abrirSesion(db, reloj, comercioId, nombreDispositivo);
      return { comercioId, sesionToken };
    } catch (e) {
      if (codigoPg(e) !== UNICO_REPETIDO) throw e;
      if (restriccionPg(e) === 'comercio_telefono_uq')
        throw new ErrorDominio('conflicto', 'Ya hay un comercio con ese WhatsApp. Entrá con tu contraseña.');
    }
  }
  throw new ErrorDominio('conflicto', 'No pudimos crear el comercio. Probá con otro nombre.');
}
