// Los archivos estáticos de Cloudflare no responden pedidos por rango (Range) y sin eso el navegador
// no puede saltar a otro punto de un video. Para videos, el Worker recorta la respuesta y devuelve 206.

const RANGO = /^bytes=(\d*)-(\d*)$/;

export async function conRango(pedido: Request, res: Response): Promise<Response> {
  if (res.status !== 200 || !res.headers.get('Content-Type')?.startsWith('video/')) return res;
  const rango = pedido.headers.get('Range')?.trim().match(RANGO);
  if (!rango) {
    const r = new Response(res.body, res);
    r.headers.set('Accept-Ranges', 'bytes');
    return r;
  }
  const datos = await res.arrayBuffer();
  const total = datos.byteLength;
  const [, a = '', b = ''] = rango;
  let desde: number;
  let hasta: number;
  if (a === '') {
    // "bytes=-N": los últimos N
    desde = Math.max(0, total - Number(b));
    hasta = total - 1;
  } else {
    desde = Number(a);
    hasta = b === '' ? total - 1 : Math.min(Number(b), total - 1);
  }
  const cabeceras = new Headers(res.headers);
  cabeceras.set('Accept-Ranges', 'bytes');
  if ((a === '' && b === '') || desde > hasta || desde >= total) {
    cabeceras.set('Content-Range', `bytes */${total}`);
    cabeceras.delete('Content-Length');
    return new Response(null, { status: 416, headers: cabeceras });
  }
  cabeceras.set('Content-Range', `bytes ${desde}-${hasta}/${total}`);
  cabeceras.set('Content-Length', String(hasta - desde + 1));
  return new Response(datos.slice(desde, hasta + 1), { status: 206, headers: cabeceras });
}
