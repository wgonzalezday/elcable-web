import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.elcable.net',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (url) => !url.includes('/buscar/') })],
});
