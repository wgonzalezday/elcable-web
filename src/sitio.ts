// Configuración general del portal. Para agregar, quitar o renombrar una
// sección alcanza con editar esta lista; la clave es la que va en cada nota.
export const SITIO = {
  nombre: 'El Cable',
  descripcion: 'Portal de noticias de la Argentina: política, economía, justicia, sociedad, mundo y cultura.',
};

export const SECCIONES = {
  politica: 'Política',
  economia: 'Economía',
  justicia: 'Justicia',
  sociedad: 'Sociedad',
  mundo: 'Mundo',
  cultura: 'Cultura',
} as const;

export type Seccion = keyof typeof SECCIONES;
export const CLAVES = Object.keys(SECCIONES) as [Seccion, ...Seccion[]];
export const NOTAS_POR_PAGINA = 20;
