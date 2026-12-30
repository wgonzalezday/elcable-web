import { getCollection, type CollectionEntry } from 'astro:content';

export type Nota = CollectionEntry<'notas'>;

/** Notas publicadas, de la más nueva a la más vieja. */
export async function publicadas(): Promise<Nota[]> {
  const notas = await getCollection('notas', (n) => !n.data.borrador);
  return notas.sort((a, b) => +b.data.fecha - +a.data.fecha);
}

export const enlace = (n: Nota) => `/${n.data.seccion}/${n.id}/`;

const TZ = 'America/Argentina/Buenos_Aires';
export const hora = (d: Date) =>
  d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
export const diaCorto = (d: Date) =>
  d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone: TZ });
export const fechaLarga = (d: Date) =>
  `${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })}, ${hora(d)}`;
