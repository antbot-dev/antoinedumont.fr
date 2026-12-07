import { getPosts } from '../../blog/posts';
import { BLOG, url } from '../../blog/config';

// Blog index for AI assistants (llmstxt.org format). The site-wide /llms.txt links here.
export async function GET() {
  const posts = await getPosts();
  const body = [
    `# ${BLOG.blogTitle}`,
    '',
    `> ${BLOG.description}`,
    '',
    `Written by ${BLOG.author.name} (${BLOG.author.jobTitle}, Paris). Every article opens with a direct answer and lists its sources. Home: ${BLOG.home}`,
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
