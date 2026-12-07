import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { describe, SITE } from '../site';

export const GET: APIRoute = async () => {
  const datasets = await getCollection('datasets');
  const urls = [
    { loc: `${SITE}/` },
    { loc: `${SITE}/data/` },
    ...datasets.map((d) => ({ loc: `${SITE}/data/${d.id}/`, lastmod: describe(d.body ?? '').lastVerified })),
  ];
  const body = urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
};
