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

## Bot de noticias

`bot/buscar-notas.mjs` corre cuatro veces por día en GitHub Actions (7:17, 11:17, 15:17 y 19:17) y guarda borradores. También se puede lanzar a mano desde Actions > Buscar notas > Run workflow. Sólo funciona desde la rama principal.

| Fuente | Licencia | Tope por corrida |
| --- | --- | --- |
| Argentina.gob.ar | CC BY 4.0 | 5 |
| Global Voices en Español | CC BY 3.0 | 2 |

No publica nada, no reescribe los textos y no copia fotos. Descarta las notas que Global Voices reproduce por acuerdo con otros medios. El filtro busca frases típicas y puede fallar: revisar igual.

Para publicar un borrador: abrir la corrida en Actions, tocar el enlace de la nota, cambiar `borrador: true` por `borrador: false` y confirmar con "Commit changes". Los que no interesan se pueden dejar o borrar; el bot no los vuelve a traer.

No quitar el bloque `fuente`: genera el crédito que exige la licencia. Si se modifica el texto, aclararlo en la nota.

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
