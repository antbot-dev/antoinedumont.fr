import type { APIRoute } from 'astro';
import { SITE } from '../site';

// Search engines and AI crawlers are welcome; the API and the private /innovorder/ page are not.
export const GET: APIRoute = () =>
  new Response(`User-agent: *
Allow: /
Disallow: /api/
Disallow: /innovorder/

Sitemap: ${SITE}/sitemap.xml
`);
