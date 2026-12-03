// js/api-news.js
import { storage } from './storage.js';

const SOURCES = [
  { name: 'Le Monde', url: 'https://www.lemonde.fr/politique/rss_full.xml' },
  { name: 'Le Figaro', url: 'https://www.lefigaro.fr/rss/figaro_politique.xml' },
  { name: 'Franceinfo', url: 'https://www.francetvinfo.fr/politique.rss' },
];

const KEYWORDS = [
  'présidentielle', '2027', 'élysée', 'sondage', 'parrainage', 'candidat',
  'le pen', 'bardella', 'mélenchon', 'philippe', 'attal', 'darmanin',
  'retailleau', 'glucksmann', 'faure', 'tondelier', 'roussel', 'wauquiez'
];

export async function fetchCampaignNews() {
  const cached = storage.getCache('news_json');
  if (cached) return cached;

  const requests = SOURCES.map(async (src) => {
    const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(src.url)}`;
    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error(`${src.name}: HTTP ${res.status}`);

    const data = await res.json();
    if (data.status !== 'ok') throw new Error(`${src.name}: ${data.message}`);

    return (data.items || []).map((item) => ({
      id: item.link,
      title: item.title,
      link: item.link,
      source: src.name,
      image: item.thumbnail || item.enclosure?.link || null,
      date: item.pubDate ? new Date(item.pubDate.replace(' ', 'T') + 'Z').toISOString() : new Date().toISOString(),
    }));
  });

  const results = await Promise.allSettled(requests);
  let articles = results
    .filter((r) => r.status === 'fulfilled')
    .flatMap((r) => r.value);

  // Filtre optionnel sur les mots-clés de la campagne 2027
  const filtered = articles.filter((art) =>
    KEYWORDS.some((kw) => art.title.toLowerCase().includes(kw))
  );

  // Si peu de résultats avec le filtre strict, on renvoie tout le flux Politique
  const finalArticles = (filtered.length >= 5 ? filtered : articles)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  if (finalArticles.length === 0) {
    throw new Error('Aucun article récupéré pour le moment.');
  }

  storage.setCache('news_json', finalArticles, 30); // Cache 30 min
  return finalArticles;
}
