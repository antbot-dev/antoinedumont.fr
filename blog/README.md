# Blog (Astro)

Static Astro site served at **https://antoinedumont.fr/blog/**. It is written for GEO: articles are built
to be quoted by ChatGPT, Claude, Perplexity, Gemini and Google AI Overviews, not only to rank.

```bash
cd blog
npm install
npm run dev      # http://localhost:4321/blog/
npm run build    # -> blog/dist, copied to dist/blog by the deploy workflow
```

Deployment: nothing to do. `.github/workflows/deploy.yml` builds the blog after the home page,
copies `blog/dist` into `dist/blog` and uploads everything to OVH on every push to `main`.

## What every build produces

| URL | What it is for |
|---|---|
| `/blog/` | Article list, `Blog` schema.org |
| `/blog/<slug>/` | Article: direct answer, takeaways, body, FAQ, sources. `BlogPosting` + `BreadcrumbList` + `FAQPage` JSON-LD |
| `/blog/<slug>.md` | Plain-Markdown twin of the article, for assistants and agents |
| `/blog/llms.txt` | Article index in the llms.txt format (the site-wide `/llms.txt` should link to it) |
| `/blog/rss.xml` | RSS feed |
| `/blog/sitemap-index.xml` | Sitemap (to declare in the root `robots.txt`) |

## Writing an article

1. Copy `src/content/posts/_template.md` to `src/content/posts/<slug>.md`. The file name is the URL.
   Files starting with `_` are never published; `draft: true` keeps a post out of every output too.
2. Fill the frontmatter. The build fails if a required field is missing or too long, on purpose.
3. Open a PR. Antoine reviews and merges; nothing is published without that merge.

## GEO rules (checked in review)

- **Answer first.** `question` is phrased like a buyer would ask an assistant; `answer` answers it in
  40 to 80 words, readable on its own, with the entity, the number, its year and its source.
- **One claim, one source.** Every number in the article points to an entry in `sources`. No unsourced
  result, no third-party figure without naming it, nothing about an employer or a client that Antoine
  has not said himself (see `memory/strategy.md` in antbot-harness).
- **Self-contained passages.** One idea per H2, short paragraphs, tables for comparisons, dates next to numbers.
  Run the `geo-citability` skill (antbot-harness, pack `geo`) on the draft and fix passages under 60/100.
- **Own data wins.** Prefer articles built on the open datasets in `datasets/`: they are the facts nobody else has.
- **Keep it fresh.** When a number changes, update it and set `updatedDate`.
