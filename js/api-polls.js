// js/api-polls.js
import { storage } from './storage.js';

const DATASET_SLUG = 'sondax-sondages-dintentions-de-vote-election-presidentielle-2027';

/**
 * Trouve le nom d'une colonne parmi plusieurs alias possibles
 */
function findCol(keys, candidates) {
  for (const c of candidates) {
    const found = keys.find((k) => k.toLowerCase() === c.toLowerCase());
    if (found) return found;
  }
  for (const c of candidates) {
    const found = keys.find((k) => k.toLowerCase().includes(c.toLowerCase()));
    if (found) return found;
  }
  return null;
}

/**
 * Regroupe les lignes Sondax (1 ligne = 1 candidat) en sondages complets
 */
function groupPolls(rows) {
  if (!rows.length) return [];

  const keys = Object.keys(rows[0]).filter((k) => !k.startsWith('__'));

  const colCand = findCol(keys, ['candidat', 'nom_candidat', 'personnalite', 'nom']);
  const colScore = findCol(keys, ['score', 'intention', 'intentions', 'pourcentage', 'pct', 'voix', 'resultat']);
  const colInst = findCol(keys, ['institut', 'nom_institut', 'organisme', 'source']);
  const colDate = findCol(keys, ['terrain_fin', 'fin_enquete', 'date_fin', 'date_publication', 'terrain_debut', 'date']);
  const colTour = findCol(keys, ['tour', 'scrutin']);
  const colHyp = findCol(keys, ['configuration', 'hypothese', 'scenario']);
  const colSample = findCol(keys, ['echantillon_configuration', 'echantillon', 'taille']);
  const colUrl = findCol(keys, ['url_source', 'notice', 'lien']);

  if (!colCand || !colScore) return [];

  const groups = new Map();

  for (const row of rows) {
    const cand = String(row[colCand] ?? '').trim();
    const rawScore = String(row[colScore] ?? '').replace('%', '').replace(',', '.').trim();
    const score = parseFloat(rawScore);

    if (!cand || isNaN(score) || score <= 0) continue;

    const institute = colInst ? String(row[colInst] ?? 'Institut').trim() : 'Institut';
    const date = colDate ? String(row[colDate] ?? '').trim() : '';
    const tour = colTour ? String(row[colTour] ?? '').trim() : '';
    const hyp = colHyp ? String(row[colHyp] ?? '').trim() : '';
    const sample = colSample ? String(row[colSample] ?? '').trim() : '';

    const groupKey = `${date}|${institute}|${tour}|${hyp}`;

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        id: groupKey,
        institute,
        date,
        tour,
        hyp,
        sample,
        candidates: [],
        urlSource: colUrl ? String(row[colUrl] ?? '').trim() : '',
      });
    }

    const group = groups.get(groupKey);
    // Évite les doublons si même candidat dans le même bloc
    if (!group.candidates.some((c) => c.name === cand)) {
      group.candidates.push({ name: cand, score });
    }
  }

  // Tri des candidats par score décroissant dans chaque sondage
  const polls = Array.from(groups.values())
    .filter((p) => p.candidates.length >= 2)
    .map((p) => {
      p.candidates.sort((a, b) => b.score - a.score);
      return p;
    });

  // Tri des sondages : plus récent en premier, et 1er tour avant les duels de 2nd tour
  polls.sort((a, b) => {
    const dateCompare = b.date.localeCompare(a.date);
    if (dateCompare !== 0) return dateCompare;
    const aIsT1 = a.candidates.length >= 4 ? 1 : 0;
    const bIsT1 = b.candidates.length >= 4 ? 1 : 0;
    return bIsT1 - aIsT1;
  });

  return polls;
}

export async function fetchLatestPolls() {
  const cached = storage.getCache('polls_grouped_2027');
  if (cached) return cached;

  const metaRes = await fetch(`https://www.data.gouv.fr/api/1/datasets/${DATASET_SLUG}/`);
  if (!metaRes.ok) throw new Error('Impossible de joindre data.gouv.fr');
  const dataset = await metaRes.json();

  const csvResource = dataset.resources.find((r) => r.format === 'csv');
  if (!csvResource) throw new Error('Ressource CSV introuvable');

   // On récupère 4 pages de 50 lignes en parallèle (limite max = 50 par requête sur tabular-api)
  const pages = [1, 2, 3, 4];
  const responses = await Promise.all(
    pages.map((page) =>
      fetch(`https://tabular-api.data.gouv.fr/api/resources/${csvResource.id}/data/?page=${page}&page_size=50`)
    )
  );

  const validJsons = await Promise.all(
    responses.filter((r) => r.ok).map((r) => r.json())
  );

  const allRows = validJsons.flatMap((j) => j.data || []);
  const polls = groupPolls(allRows);
  
  const lastModified = csvResource.last_modified || dataset.last_modified || '';
  polls.forEach((p) => {
    p.lastModified = lastModified;
  });

  if (polls.length > 0) {
    storage.setCache('polls_grouped_2027', polls, 360); // Cache 6h
  }
  return polls;
}

/**
 * Récupère la photo officielle d'un candidat via l'API REST Wikipédia (avec cache localStorage)
 */
export async function fetchCandidatePhoto(candidateName) {
  const cleanName = candidateName.replace(/\(.*\)/g, '').trim();
  const cacheKey = `photo_${cleanName.toLowerCase().replace(/\s+/g, '_')}`;
  const cached = storage.getCache(cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanName.replace(/\s+/g, '_'))}`;
    const res = await fetch(url);
    if (!res.ok) {
      storage.setCache(cacheKey, '', 10080); // 7 jours
      return null;
    }
    const data = await res.json();
    const img = data.thumbnail?.source || '';
    storage.setCache(cacheKey, img, 10080);
    return img || null;
  } catch {
    return null;
  }
}
