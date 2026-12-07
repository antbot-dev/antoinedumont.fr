import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

// One entry per dataset, read straight from ../datasets/<slug>/README.md (the repo stays the source of truth).
const datasets = defineCollection({
  loader: glob({ pattern: '*/README.md', base: '../datasets', generateId: ({ entry }) => entry.split('/')[0] }),
});

export const collections = { datasets };
