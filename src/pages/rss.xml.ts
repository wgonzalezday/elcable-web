import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { enlace, publicadas } from '../lib/notas';
import { SECCIONES, SITIO } from '../sitio';

export async function GET(context: APIContext) {
  const notas = (await publicadas()).filter((n) => !n.data.ejemplo).slice(0, 50);
  return rss({
    title: SITIO.nombre,
    description: SITIO.descripcion,
    site: context.site!,
    customData: '<language>es-ar</language>',
    items: notas.map((n) => ({
      title: n.data.titulo, description: n.data.bajada, pubDate: n.data.fecha,
      link: enlace(n), categories: [SECCIONES[n.data.seccion]],
    })),
  });
}
