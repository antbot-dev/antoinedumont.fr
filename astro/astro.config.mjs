// The industrialised part of antoinedumont.fr: generated pages (datasets for now), SEO/GEO files.
// The home page (/) is NOT here: it stays the hand-made Vite page at the repo root.
// `npm run build:cf` at the root merges both outputs into dist/ and refuses any path collision.
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://antoinedumont.fr',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
