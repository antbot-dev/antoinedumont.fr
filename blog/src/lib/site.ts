// One place for the facts every page repeats. Keep in sync with the home page (index.html at the repo root).
export const SITE = {
  name: 'Antoine Dumont',
  blogTitle: 'Antoine Dumont · Blog',
  description:
    'Applied AI for marketing and go-to-market: field notes, open data and agent playbooks by Antoine Dumont, Head of Marketing & Applied AI in Paris.',
  origin: 'https://antoinedumont.fr',
  home: 'https://antoinedumont.fr/',
  ogImage: 'https://antoinedumont.fr/og-card.jpg',
  author: {
    name: 'Antoine Dumont',
    jobTitle: 'Head of Marketing & Applied AI',
    url: 'https://antoinedumont.fr/',
    // Same profiles as the Person schema on the home page; add more there and here together.
    sameAs: ['https://fr.linkedin.com/in/antoine-dumont', 'https://antbot.dev/'],
  },
};

/** Absolute URL of a path inside the blog, e.g. url('my-post/') -> https://antoinedumont.fr/blog/my-post/ */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return new URL(base + path.replace(/^\//, ''), SITE.origin).toString();
}

export function formatDate(d: Date, lang: string): string {
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { year: 'numeric', month: 'long', day: 'numeric' });
}
