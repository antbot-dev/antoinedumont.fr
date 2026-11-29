const LABELS = {
  en: { takeaways: 'Key takeaways', faq: 'FAQ', sources: 'Sources', updated: 'Updated', published: 'Published', raw: 'Markdown version', by: 'Written by' },
  fr: { takeaways: 'À retenir', faq: 'Questions fréquentes', sources: 'Sources', updated: 'Mis à jour le', published: 'Publié le', raw: 'Version Markdown', by: 'Écrit par' },
} as const;

export function t(lang: string) {
  return LABELS[lang === 'fr' ? 'fr' : 'en'];
}
