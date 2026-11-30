import rss from '@astrojs/rss';
import { getPosts } from '../../blog/posts';
import { BLOG, url } from '../../blog/config';

export async function GET() {
  const posts = await getPosts();
  return rss({
    title: BLOG.blogTitle,
    description: BLOG.description,
    site: url(),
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
