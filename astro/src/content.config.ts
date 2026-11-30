import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One entry per dataset, read straight from ../datasets/<slug>/README.md (the repo stays the source of truth).
const datasets = defineCollection({
  loader: glob({ pattern: '*/README.md', base: '../datasets', generateId: ({ entry }) => entry.split('/')[0] }),
});

// Blog articles (/blog/). Each field exists because answer engines (ChatGPT, Claude, Perplexity, Gemini,
// AI Overviews) quote short, self-contained, sourced passages. The article page renders them in a fixed order:
// answer first, key takeaways, body, FAQ, sources. Writing rules: astro/BLOG.md.
const posts = defineCollection({
  // Files starting with "_" are ignored, so the template and drafts can live next to published posts.
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string().max(80),
    // Meta description and RSS summary: one sentence that states the claim.
    description: z.string().min(50).max(170),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    lang: z.enum(['en', 'fr']).default('en'),
    // The question the article answers, phrased like a buyer would ask an AI assistant.
    question: z.string(),
    // 40-80 word direct answer to `question`, readable on its own: the passage we want quoted.
    answer: z.string().min(120).max(600),
    takeaways: z.array(z.string()).min(2).max(6),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    // Every number in the article must point to one of these.
    sources: z.array(z.object({ title: z.string(), url: z.url() })).default([]),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { datasets, posts };
