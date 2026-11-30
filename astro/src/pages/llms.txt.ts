import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { describe, SITE } from '../site';

// llms.txt (https://llmstxt.org): a short, plain map of the site for AI assistants.
export const GET: APIRoute = async () => {
  const datasets = (await getCollection('datasets')).map((d) => ({ slug: d.id, ...describe(d.body ?? '') }));
  return new Response(`# Antoine Dumont

> Paris-based Head of Marketing & Applied AI (Go1). Engineer first, B2B SaaS marketing leader: allbound pipeline (inbound, outbound, ABM), GTM systems and AI agents in production. Builds and runs AntBot, an agent harness.

## Profile

- [Home and CV](${SITE}/): experience (Go1, Coorpacademy, Laureate), skills, contact.
- [LinkedIn](https://fr.linkedin.com/in/antoine-dumont): AI & Tech Trends newsletter, 14k+ followers.

## Open datasets (CSV, CC BY 4.0)

- [All datasets](${SITE}/data/)
${datasets.map((d) => `- [${d.title}](${SITE}/data/${d.slug}/): ${d.summary} CSV: ${SITE}/data/${d.slug}.csv`).join('\n')}
`);
};
