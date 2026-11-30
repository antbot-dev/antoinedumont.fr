// Merges the Astro output (astro/dist) into the home's Vite output (dist/) for Cloudflare.
// The two parts stay separate: any file both of them produce is an error, never a silent overwrite.
import { cpSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const home = 'dist', astro = 'astro/dist';
if (!existsSync(join(home, 'index.html'))) throw new Error('dist/index.html missing: run the home build first');
if (!existsSync(astro)) throw new Error('astro/dist missing: run the Astro build first');

const files = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : [p];
});
const clashes = files(astro).map((f) => relative(astro, f)).filter((f) => existsSync(join(home, f)));
if (clashes.length) throw new Error('Home and Astro both produce: ' + clashes.join(', '));

cpSync(astro, home, { recursive: true });
// Never upload the OVH-only PHP relay and Apache files as static assets (the Worker serves /api/*).
writeFileSync(join(home, '.assetsignore'), 'api\n**/.htaccess\n');
console.log(`merged ${files(astro).length} Astro files into dist/`);
