import { enlace, publicadas } from '../lib/notas';
import { SECCIONES } from '../sitio';

export async function GET() {
  return Response.json((await publicadas()).map((n) => ({
    t: n.data.titulo, b: n.data.bajada, a: n.data.autor, s: SECCIONES[n.data.seccion],
    f: n.data.fecha.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' }), u: enlace(n),
  })));
}
