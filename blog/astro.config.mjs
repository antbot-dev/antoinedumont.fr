// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The blog is a fully static Astro site served from https://antoinedumont.fr/blog/.
// The deploy workflow builds it and copies blog/dist into the main site's dist/blog,
// so it ships to the same OVH hosting as the home page: no new host, no DNS change.
export default defineConfig({
  site: 'https://antoinedumont.fr',
  base: '/blog',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
