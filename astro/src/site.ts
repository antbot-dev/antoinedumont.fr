import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SITE = 'https://antoinedumont.fr';
// builds run from astro/ (npm --prefix astro run build), the datasets sit next to it
export const DATASETS_DIR = join(process.cwd(), '..', 'datasets');

/** First paragraph after the title of a dataset README, used as its description. */
export function describe(body: string): { title: string; summary: string; lastVerified: string } {
  const lines = body.split('\n');
  const title = (lines.find((l) => l.startsWith('# ')) ?? '').replace(/^# /, '').trim();
  const lastVerified = (body.match(/last-verified:\s*([0-9-]+)/) ?? [])[1] ?? '';
  const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !p.startsWith('#') && !p.startsWith('last-verified') && !p.startsWith('|'));
  return { title, summary: (paras[0] ?? '').replace(/\s*\n\s*/g, ' '), lastVerified };
}

export function csv(slug: string): string {
  return readFileSync(join(DATASETS_DIR, slug, 'data.csv'), 'utf8');
}

export function rowCount(slug: string): number {
  return csv(slug).trimEnd().split('\n').length - 1;
}
