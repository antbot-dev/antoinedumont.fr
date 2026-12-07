# SEO log

- 2026-11-23 · Setup: `seo/` state created (context, competitors, keyword map, AI prompts, backlog).
- 2026-11-23 · Added `/robots.txt` (allow all, points to sitemap) and `/sitemap.xml` (home only; `/innovorder/` stays out, it is noindex). Both were 404. https://antoinedumont.fr/robots.txt
- 2026-11-23 · Structured data: Person wrapped in ProfilePage, stable `@id`, occupation, GTM AI agents in knowsAbout, LinkedIn newsletter in sameAs, photo instead of the OG card as image. https://antoinedumont.fr/
- 2026-11-23 · Title adds "Paris"; meta description names Go1 and the 15 years. https://antoinedumont.fr/
- 2026-11-30 · Root `.htaccess`: `www.antoinedumont.fr/*` and `/index.html` now 301 to `https://antoinedumont.fr/` (tested on a local Apache; the live site still serves both as 200). https://antoinedumont.fr/
- 2026-11-30 · Person image: new 900×900 portrait `/antoine-dumont.jpg` (from the site's own cutout) replaces the 352 px `profile-photo.jpg`, as an ImageObject. https://antoinedumont.fr/antoine-dumont.jpg
- 2026-11-30 · Structured data as one `@graph`: WebSite node (site name "Antoine Dumont"), ProfilePage → Person by `@id`, `email` (already shown on the page). https://antoinedumont.fr/
- 2026-11-30 · LinkedIn links use the same URL as `sameAs` (www.linkedin.com instead of fr.linkedin.com); `rel="me"` on the LinkedIn and antbot.dev contact links. https://antoinedumont.fr/#contact
- 2026-11-30 · `robots.txt` and `sitemap.xml` aligned byte for byte with PR #22 (its version wins), so #17 and #22 merge without a conflict.
- 2026-12-07 · Removed `public/robots.txt` and `public/sitemap.xml` from this branch: since #25 the Astro build owns them, and the copies made `npm run build:cf` fail ("Home and Astro both produce: robots.txt, sitemap.xml"). The live (Cloudflare) robots.txt already disallows `/api/` and `/innovorder/`.
- 2026-12-07 · Home footer links to `/data/` ("Open datasets on AI adoption and GTM tools"): the four `/data/` URLs in the sitemap had no link from the home page. https://antoinedumont.fr/
