import type { APIContext } from 'astro';
import { getPosts, type Post } from '../../blog/posts';
import { BLOG, url } from '../../blog/config';

// Plain-Markdown twin of every article (/blog/<slug>.md), as the llms.txt convention suggests:
// assistants and agents get the full text, the direct answer and the sources without parsing HTML.
export async function getStaticPaths() {
  const posts = await getPosts();
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}

export function GET({ props }: APIContext) {
  const { post } = props as { post: Post };
  const d = post.data;
  const lines = [
    `# ${d.title}`,
    '',
    `> ${d.description}`,
    '',
    `Author: ${BLOG.author.name}, ${BLOG.author.jobTitle} · Published: ${d.pubDate.toISOString().slice(0, 10)}` +
      (d.updatedDate ? ` · Updated: ${d.updatedDate.toISOString().slice(0, 10)}` : ''),
    `Canonical: ${url(`${post.id}/`)}`,
    '',
    `## ${d.question}`,
    '',
    d.answer,
    '',
    '## Key takeaways',
    '',
    ...d.takeaways.map((k) => `- ${k}`),
    '',
    (post.body ?? '').trim(),
    '',
  ];
  if (d.faq.length) lines.push('## FAQ', '', ...d.faq.flatMap((f) => [`### ${f.q}`, '', f.a, '']));
  if (d.sources.length) lines.push('## Sources', '', ...d.sources.map((s) => `- [${s.title}](${s.url})`), '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
