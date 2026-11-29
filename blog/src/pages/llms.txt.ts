import { getPosts } from '../lib/posts';
import { SITE, url } from '../lib/site';

// Blog index for AI assistants (llmstxt.org format). The site-wide /llms.txt lives at the repo root
// and should link here; this file only lists the articles.
export async function GET() {
  const posts = await getPosts();
  const body = [
    `# ${SITE.blogTitle}`,
    '',
    `> ${SITE.description}`,
    '',
    `Written by ${SITE.author.name} (${SITE.author.jobTitle}, Paris). Every article opens with a direct answer and lists its sources. Home: ${SITE.home}`,
    '',
    '## Articles',
    '',
    ...(posts.length
      ? posts.map((p) => `- [${p.data.title}](${url(`${p.id}.md`)}): ${p.data.description}`)
      : ['- No article published yet.']),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
