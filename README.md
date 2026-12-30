# El Cable

Portal de noticias de www.elcable.net. Sitio estático hecho con [Astro](https://astro.build), pensado para Cloudflare Pages.

## Publicar una nota

Cada nota es un archivo `.md` en `src/content/notas/`. El nombre del archivo es la dirección: `aumento-de-tarifas.md` con `seccion: economia` queda en `/economia/aumento-de-tarifas/`. Usar minúsculas, sin tildes ni espacios.

```md
---
titulo: "Título de la nota"
volanta: "Tema"                       # opcional
bajada: "Una o dos oraciones."
seccion: economia                     # politica, economia, justicia, sociedad, mundo, cultura
fecha: 2027-01-15T09:30:00-03:00      # con -03:00, hora argentina
actualizada: 2027-01-15T11:00:00-03:00  # opcional
autor: "Nombre y apellido"            # opcional; si falta, "Redacción"
imagen: /fotos/archivo.jpg            # opcional; el archivo va en public/fotos/
imagenAlt: "Qué se ve en la foto"     # obligatorio si hay imagen
epigrafe: "Epígrafe y crédito"        # opcional
destacada: true                       # opcional; encabeza la portada la destacada más reciente
borrador: true                        # opcional; no se publica
---

Texto de la nota, en Markdown.
```

Si falta un dato obligatorio, la publicación falla y sigue en línea la versión anterior. Una fecha futura no demora la salida: la nota aparece en la siguiente publicación del sitio.

Las secciones se editan en `src/sitio.ts`.

## Antes del lanzamiento

Borrar las notas de ejemplo: `rm src/content/notas/ejemplo-*.md`. Mientras quede alguna con `ejemplo: true`, el sitio muestra un aviso y pide a los buscadores que no lo indexen.

## Cloudflare Pages

| Ajuste | Valor |
| --- | --- |
| Comando de compilación | `npm run build` |
| Directorio de salida | `dist` |

## Trabajar en la computadora

Requiere Node 22.23.4 o posterior.

```sh
npm install
npm run dev
```
