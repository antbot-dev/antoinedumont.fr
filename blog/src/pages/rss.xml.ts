import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts } from '../lib/posts';
import { SITE } from '../lib/site';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: SITE.blogTitle,
    description: SITE.description,
    site: new URL(import.meta.env.BASE_URL, context.site).toString(),
    trailingSlash: true,
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.pubDate,
      link: `${p.id}/`,
      categories: p.data.tags,
    })),
    customData: '<language>en</language>',
  });
}
