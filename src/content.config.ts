import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CLAVES } from './sitio';

const notas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notas' }),
  schema: z.object({
    titulo: z.string().min(1),
    volanta: z.string().optional(),
    bajada: z.string().min(1),
    seccion: z.enum(CLAVES),
    fecha: z.coerce.date(),
    actualizada: z.coerce.date().optional(),
    autor: z.string().default('Redacción'),
    imagen: z.string().regex(/^(\/|https:\/\/)/, 'Usar /fotos/archivo.jpg o una dirección https://').optional(),
    imagenAlt: z.string().optional(),
    epigrafe: z.string().optional(),
    // Sólo en notas reproducidas de otro medio u organismo.
    fuente: z.object({
      nombre: z.string(),
      url: z.url(),
      licencia: z.string(),
      licenciaUrl: z.url(),
      traduccion: z.string().optional(),
      oficial: z.boolean().default(false),
    }).optional(),
    destacada: z.boolean().default(false),
    borrador: z.boolean().default(false),
    ejemplo: z.boolean().default(false),
  }).refine((n) => !n.imagen || n.imagenAlt, {
    message: 'Toda nota con imagen necesita imagenAlt (descripción de la foto)',
    path: ['imagenAlt'],
  }),
});

export const collections = { notas };
