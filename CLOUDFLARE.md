# antoinedumont.fr on Cloudflare

Target: leave the OVH hosting. The site runs on Cloudflare Workers; the `.fr` domain stays registered at OVH,
only its DNS moves to Cloudflare. No mailbox is used on the domain.

## Two parts, one site

| Part | Where | Who edits it | Served at |
|---|---|---|---|
| Home / CV | repo root (`index.html`, `src/`, `public/`), Vite | hand-made, driven from Claude | `/`, `/innovorder/`, images, audio |
| Industrialised pages | `astro/`, Astro (static) | generated from the repo's data | `/data/…`, `robots.txt`, `sitemap.xml`, `llms.txt`, `404.html`, `_headers` |
| Blog | `astro/src/content/posts/`, same Astro build | one Markdown file per article, see `astro/BLOG.md` | `/blog/…` |
| AntBot chat API | `worker/` | | `/api/antbot.php` (same URL as on OVH) |
| Secret Santa de Jules | `public/secret-santa/` + `worker/secret-santa.ts` (PHP fallback `public/api/secret-santa.php`) | | `/secret-santa/`, `/api/secret-santa.php`; data deleted on 31 Dec 2026 |

`npm run build:cf` builds the home, builds Astro, then merges `astro/dist` into `dist/`.
The merge fails if both parts produce the same file, so neither can overwrite the other.
`npm run build` (the OVH build) is unchanged.

## Local check (cloud session, never the Mac)

```bash
npm ci && npm run build:cf
echo 'OPENROUTER_API_KEY=sk-...' > .dev.vars   # optional; ANTBOT_ENDPOINT=... points the chat at a mock
npx wrangler dev
```

## Cutover steps

1. Merge this PR. Nothing changes for visitors: OVH still serves the site.
2. Create the Cloudflare account, then an API token with the "Edit Cloudflare Workers" template.
   Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub Actions secrets.
3. Run "Deploy to Cloudflare" (Actions tab, Run workflow). The site answers on `antoinedumont-fr.<account>.workers.dev`.
   Check: home, chat, `/innovorder/`, `/data/`, `robots.txt`, `llms.txt`.
4. Inventory of the OVH `www` folder (old files the SFTP mirror never deleted), redirects added for those still linked.
5. Add `antoinedumont.fr` as a site on Cloudflare (Free plan). Check the imported DNS records.
   Mail is not used: the OVH MX/SPF records can be dropped, and a "no mail" SPF (`v=spf1 -all`) plus
   `_dmarc` `v=DMARC1; p=reject` stop anyone sending mail as the domain.
6. **Needs Antoine's go:** in the OVH Manager, replace the DNS servers (ns101 / dns101.ovh.net) with the two Cloudflare ones.
7. Once the zone is active, uncomment `routes` in `wrangler.jsonc` (apex + www as custom domains) and add a
   Cloudflare Redirect Rule `www.antoinedumont.fr/*` → `https://antoinedumont.fr/${1}` (301). Deploy.
8. Remove `.github/workflows/deploy.yml` (OVH) and `public/api/antbot.php` + `.htaccess`. Keep the OVH hosting
   2 to 4 weeks as a fallback, then cancel it (the domain stays at OVH).

## Cost

Workers Free: static assets are not billed; the Worker (only `/api/*`) has 100,000 requests a day, and the chat
is capped at 600 messages a day. Durable Objects (SQLite) for the chat quotas are on the Free plan.
Workers Paid (5 $/month) only if a future need (D1, more traffic) requires it. Figures to re-check on
Cloudflare's pricing page at cutover.
