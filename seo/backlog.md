# Backlog — ordered by expected contacts per hour of work

1. **Backlinks to the site from Antoine's own profiles** (query: "antoine dumont"). Add antoinedumont.fr to LinkedIn (Contact info + Featured), to antbot.dev's footer, and ask Growth.Talent to fix the title and add the website. Owner action: drafts in `outreach/`. Today nothing links to the site, which is why namesakes outrank it.
2. **Declare the blog sitemap** (blog queries, AI answers). When PR #23 merges, add `Sitemap: https://antoinedumont.fr/blog/sitemap-index.xml` to the root `robots.txt` and link `/blog/` from the home page (nav or footer), so the blog is not an orphan. Each article then gets 3 internal links (skill rule).
3. **Analytics for the conversion** (all). No analytics: email copies and LinkedIn clicks are not counted. Needs Antoine's choice of tool (free, cookieless: e.g. GoatCounter or Cloudflare Web Analytics).
4. **Google Search Console** (all). Verify the domain so positions, impressions and indexing can be read. Owner action (sign-in).
5. **A "GTM AI agents" write-up page** (query: "gtm ai agents", gap). One page with what the harness actually runs, real numbers only. Needs Antoine's numbers and screenshots.
6. **`llms.txt`** (AI answers). Handled by PR #22; nothing to do here.
7. **French version / hreflang** (French recruiters, "antoine dumont marketing"). Only if Antoine wants a French page; positioning decision.
8. **One plain-text entity sentence near the top** (query: "antoine dumont"). The hero says "Marketing that ships", never "Antoine Dumont is…". A first-paragraph line such as "Antoine Dumont is Head of Marketing at Go1 in Paris" is what Google and AI assistants quote. It changes Antoine's presentation text, so it needs his yes.
9. **`/innovorder/` in robots.txt** (hygiene). PR #22 disallows it; a crawler then never sees its `noindex` header. Harmless while nothing links to it; if it ever gets linked, allow it and rely on the header.

Done: www/`index.html` 301 and the 900 px portrait (2026-11-30).
