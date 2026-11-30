import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { describe, SITE } from '../site';
import { getPosts } from '../blog/posts';

// llms.txt (https://llmstxt.org): a short, plain map of the site for AI assistants.
export const GET: APIRoute = async () => {
  const posts = await getPosts();
  const datasets = (await getCollection('datasets')).map((d) => ({ slug: d.id, ...describe(d.body ?? '') }));
  return new Response(`# Antoine Dumont

> Paris-based Head of Marketing & Applied AI (Go1). Engineer first, B2B SaaS marketing leader: allbound pipeline (inbound, outbound, ABM), GTM systems and AI agents in production. Builds and runs AntBot, an agent harness.

## Profile

- [Home and CV](${SITE}/): experience (Go1, Coorpacademy, Laureate), skills, contact.
- [LinkedIn](https://fr.linkedin.com/in/antoine-dumont): AI & Tech Trends newsletter, 14k+ followers.

## Open datasets (CSV, CC BY 4.0)

- [All datasets](${SITE}/data/)
${datasets.map((d) => `- [${d.title}](${SITE}/data/${d.slug}/): ${d.summary} CSV: ${SITE}/data/${d.slug}.csv`).join('\n')}

## Blog (answer-first articles, each with its sources)

- [Blog index for AI assistants](${SITE}/blog/llms.txt)
${posts.map((p) => `- [${p.data.title}](${SITE}/blog/${p.id}.md): ${p.data.description}`).join('\n')}
`);
};
