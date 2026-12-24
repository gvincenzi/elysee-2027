// js/main.js
import { storage } from './storage.js';
import { fetchLatestPolls, fetchCandidatePhoto } from './api-polls.js?v=2';

const pollsContainer = document.getElementById('polls-container');
const newsContainer = document.getElementById('news-container');
const parrainagesContainer = document.getElementById('parrainages-container');
const agendaContainer = document.getElementById('agenda-container');

const searchInput = document.getElementById('search-input');
const favFilterBtn = document.getElementById('fav-filter-btn');
const favCountEl = document.getElementById('fav-count');
const themeBtn = document.getElementById('theme-btn');

let pollsCache = [];
let selectedPollIndex = 0;
let showAllCandidates = false;
let idxT1 = 0;
let idxT2 = 0;
let showAllT1 = false;
let playT1 = false;
let playT2 = false;
let timerT1 = null;
let timerT2 = null;
let selectedCandidate = null;

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str ?? '');
  return div.innerHTML;
}

/* ==========================================
   1. COMPTE À REBOURS & THÈME
   ========================================== */
function startCountdown() {
  const target = new Date('2027-04-11T08:00:00').getTime();
  const elDays = document.getElementById('cd-days');
  const elHours = document.getElementById('cd-hours');
  const elMins = document.getElementById('cd-mins');
  const elSecs = document.getElementById('cd-secs');

  const tick = () => {
    const d = Math.max(0, target - Date.now());
    elDays.textContent = String(Math.floor(d / 86400000)).padStart(3, '0');
    elHours.textContent = String(Math.floor((d / 3600000) % 24)).padStart(2, '0');
    elMins.textContent = String(Math.floor((d / 60000) % 60)).padStart(2, '0');
    elSecs.textContent = String(Math.floor((d / 1000) % 60)).padStart(2, '0');

    const daysStr = String(Math.floor(d / 86400000));
    elDays.textContent = daysStr.padStart(3, '0');
    const mobileBadge = document.getElementById('cd-mobile-days');
    if (mobileBadge) mobileBadge.textContent = `J-${daysStr}`;
  };

  tick();
  setInterval(tick, 1000);
}

function initTheme() {
  const saved = localStorage.getItem('p2027_theme') || 'dark';
  applyTheme(saved);
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(next);
    localStorage.setItem('p2027_theme', next);
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeBtn.innerHTML = theme === 'light'
    ? '🌙 <span class="btn-label">Sombre</span>'
    : '☀️ <span class="btn-label">Clair</span>';
}

/* ==========================================
   2. SONDAGES : DERNIER SONDAGE & TOP 5
   ========================================== */

function formatPollDate(rawDate) {
  if (!rawDate) return '';
  const hasTime = /\d{2}:\d{2}/.test(rawDate);
  const parsed = new Date(rawDate);
  if (isNaN(parsed.getTime())) return rawDate;

  return parsed.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(hasTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function getPartyColor(name) {
  const n = name.toLowerCase();
  if (n.includes('le pen') || n.includes('bardella')) return '#0d378a';
  if (n.includes('mélenchon') || n.includes('melenchon') || n.includes('bompart')) return '#cc2443';
  if (n.includes('philippe') || n.includes('attal') || n.includes('darmanin')) return '#0ea5e9';
  if (n.includes('glucksmann') || n.includes('faure')) return '#ec4899';
  if (n.includes('retailleau') || n.includes('wauquiez')) return '#2563eb';
  if (n.includes('tondelier') || n.includes('jadot')) return '#16a34a';
  if (n.includes('roussel')) return '#dc2626';
  if (n.includes('zemmour')) return '#334155';
  return '#6366f1';
}

function getInitials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

function isSecondTour(poll) {
  return /2|second/i.test(poll.tour || '') || poll.candidates.length === 2;
}

function getMarginOfError(sample) {
  const n = parseInt(sample, 10);
  if (!n || n <= 0) return '';
  const margin = (98 / Math.sqrt(n)).toFixed(1);
  return `±${margin} pts`;
}

function buildPollCarouselHtml({ id, badge, title, polls, currentIndex, showAll, isT1, isPlaying }) {
  if (!polls.length) {
    return `
      <div class="glass-card poll-hero-card">
        <span class="poll-tour-badge">${badge}</span>
        <h3 class="poll-tour-title">${title}</h3>
        <p style="color:var(--text-muted);margin-top:0.75rem;">Aucun sondage disponible pour ce tour.</p>
      </div>
    `;
  }

  const safeIdx = Math.min(currentIndex, polls.length - 1);
  const poll = polls[safeIdx];
  const displayed = (isT1 && !showAll) ? poll.candidates.slice(0, 5) : poll.candidates;
  const maxVal = Math.max(...poll.candidates.map((c) => c.score), isT1 ? 35 : 60);

  const margin = getMarginOfError(poll.sample);

  const subtitleParts = poll.isAverage
    ? [
        `<span>Calculée sur les <strong>${poll.sampleCount}</strong> derniers relevés</span>`,
        poll.date ? `<span>Dernier relevé : <strong>${escapeHtml(formatPollDate(poll.date))}</strong></span>` : '',
      ].filter(Boolean)
    : [
        poll.institute ? `<span>Institut : <button type="button" class="institute-btn" data-institute="${escapeHtml(poll.institute)}" title="Voir la fiche de l'institut">${escapeHtml(poll.institute)}</button></span>`: '',
        poll.date ? `<span>Publié le <strong>${escapeHtml(formatPollDate(poll.date))}</strong></span>` : '',
        poll.sample ? `<span>Échantillon : <strong>${escapeHtml(poll.sample)} pers.</strong>${margin ? ` (${margin})` : ''}</span>` : '',
        poll.hyp ? `<span>Scénario : <strong>${escapeHtml(poll.hyp)}</strong></span>` : '',
      ].filter(Boolean);

  const dotsCount = Math.min(polls.length, 10);

  return `
    <div class="glass-card poll-hero-card" id="card-${id}">
      <div class="poll-carousel-head">
        <div class="poll-slide-animate">
          <span class="poll-tour-badge">${badge}</span>
          <h3 class="poll-tour-title">${title}</h3>
          <div class="poll-subtitle">
            ${subtitleParts.join(' <span>•</span> ') || '<span>Intention de vote 2027</span>'}
          </div>
        </div>

        <div class="carousel-controls">
          ${polls.length > 1 ? `
            <button class="carousel-play-btn ${isPlaying ? '' : 'paused'}" data-play="${id}" title="Play / Pause">
              ${isPlaying ? '⏸ Pause' : '▶ Play'}
            </button>
          ` : ''}
          <button class="carousel-btn" data-carousel="${id}" data-dir="-1" title="Sondage plus récent">←</button>
          <span class="carousel-counter">${safeIdx + 1} / ${polls.length}</span>
          <button class="carousel-btn" data-carousel="${id}" data-dir="1" title="Sondage précédent">→</button>
        </div>
      </div>

      <div class="top5-list poll-slide-animate">
        ${displayed.map((c, idx) => {
          const isHighlight = isT1 ? idx < 2 : idx === 0;
          const color = getPartyColor(c.name);
          const tagText = isT1 ? 'Qualifié 2nd tour' : 'En tête du duel';
          const isSelected = selectedCandidate && c.name.toLowerCase() === selectedCandidate.toLowerCase();

          return `
            <div class="rank-row ${isHighlight ? 'qualifie' : ''} ${isSelected ? 'selected-cand' : ''}">
              <div class="rank-num">#${idx + 1}</div>
              <div class="cand-avatar clickable" data-cand="${escapeHtml(c.name)}" style="background:${color}" title="Voir les meilleurs résultats de ${escapeHtml(c.name)}">
                ${escapeHtml(getInitials(c.name))}
              </div>
              <div class="cand-info">
                <span class="cand-name">${escapeHtml(c.name)}</span>
                ${isHighlight ? `<span class="cand-tag">${tagText}</span>` : ''}
              </div>
              <div class="poll-track">
                <div class="poll-fill" style="width:${(c.score / maxVal) * 100}%; background:${color};"></div>
              </div>
              <div class="poll-pct">${c.score.toFixed(1)}%</div>
            </div>
          `;
        }).join('')}
      </div>

      ${!isT1 && displayed.length >= 2 ? `
        <div class="duel-mobile-box poll-slide-animate">
          <div class="duel-names-row">
            <div class="duel-cand-pill clickable" data-cand="${escapeHtml(displayed[0].name)}">
              <div class="cand-avatar" data-cand="${escapeHtml(displayed[0].name)}" style="width:28px;height:28px;font-size:0.65rem;background:${getPartyColor(displayed[0].name)}">${escapeHtml(getInitials(displayed[0].name))}</div>
              <span>${escapeHtml(displayed[0].name)}</span>
            </div>
            <span class="duel-vs">VS</span>
            <div class="duel-cand-pill clickable" data-cand="${escapeHtml(displayed[1].name)}">
              <div class="cand-avatar" data-cand="${escapeHtml(displayed[1].name)}" style="width:28px;height:28px;font-size:0.65rem;background:${getPartyColor(displayed[1].name)}">${escapeHtml(getInitials(displayed[1].name))}</div>
              <span>${escapeHtml(displayed[1].name)}</span>
            </div>
          </div>
          <div class="duel-split-bar">
            <div class="duel-split-left" style="width:${displayed[0].score}%; background:${getPartyColor(displayed[0].name)};">${displayed[0].score.toFixed(1)}%</div>
            <div class="duel-split-right" style="width:${displayed[1].score}%; background:${getPartyColor(displayed[1].name)};">${displayed[1].score.toFixed(1)}%</div>
          </div>
        </div>
      ` : ''}

      ${isT1 && poll.candidates.length > 5 ? `
        <div class="poll-footer-actions">
          <span style="font-size:0.8rem;color:var(--text-muted);">Affichage : ${displayed.length} sur ${poll.candidates.length} personnalités testées</span>
          <button class="action-btn" id="toggle-all-t1">
            ${showAll ? 'Réduire au Top 5' : `Voir les ${poll.candidates.length} candidats`}
          </button>
        </div>
      ` : ''}

      ${polls.length > 1 ? `
        <div class="carousel-dots">
          ${Array.from({ length: dotsCount }, (_, i) => `
            <button class="carousel-dot ${i === safeIdx ? 'active' : ''}" data-carousel="${id}" data-goto="${i}" aria-label="Sondage ${i + 1}"></button>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function loadAvatarsInside(rootEl) {
  rootEl.querySelectorAll('.cand-avatar').forEach(async (avatarEl) => {
    const name = avatarEl.dataset.cand;
    const imgUrl = await fetchCandidatePhoto(name);
    if (imgUrl) {
      avatarEl.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(name)}" loading="lazy" />`;
    }
  });
}

function bindCarouselEvents(id, list, polls) {
  const card = document.getElementById(`card-${id}`);
  if (!card) return;

  loadAvatarsInside(card);

  card.querySelectorAll('.clickable').forEach((avatar) => {
    avatar.addEventListener('click', () => {
      selectCandidate(avatar.dataset.cand, polls);
    });
  });

  // Frecce (con loop circolare)
  card.querySelectorAll('.carousel-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = Number(btn.dataset.dir);
      if (id === 't1') {
        idxT1 = (idxT1 + dir + list.length) % list.length;
      } else {
        idxT2 = (idxT2 + dir + list.length) % list.length;
      }
      refreshSingleCarousel(id, polls);
    });
  });

  // Pallini
  card.querySelectorAll('.carousel-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      const target = Number(dot.dataset.goto);
      if (id === 't1') idxT1 = target;
      else idxT2 = target;
      refreshSingleCarousel(id, polls);
    });
  });

  // Bottone Play / Pause
  card.querySelector('[data-play]')?.addEventListener('click', () => {
    if (id === 't1') playT1 = !playT1;
    else playT2 = !playT2;
    refreshSingleCarousel(id, polls);
    setupAutoPlay(polls);
  });

  // Top 5 / Tutti (solo 1er tour)
  if (id === 't1') {
    card.querySelector('#toggle-all-t1')?.addEventListener('click', () => {
      showAllT1 = !showAllT1;
      refreshSingleCarousel('t1', polls);
    });
  }

  // Instituti
  card.querySelectorAll('.institute-btn').forEach((btn) => {
    btn.addEventListener('click', () => openDrawer('institute', btn.dataset.institute));
  });
}

function refreshSingleCarousel(id, polls) {
  const pollsT1 = getT1List(polls);
  const pollsT2 = polls.filter((p) => isSecondTour(p));
  const isT1 = id === 't1';
  const list = isT1 ? pollsT1 : pollsT2;

  const oldCard = document.getElementById(`card-${id}`);
  if (!oldCard) return;

  const html = buildPollCarouselHtml({
    id,
    badge: isT1 ? '1er Tour • 11 Avril 2027' : '2nd Tour • 25 Avril 2027',
    title: isT1 ? 'Classement du 1er tour (Top 5)' : 'Duels testés au 2nd tour',
    polls: list,
    currentIndex: isT1 ? idxT1 : idxT2,
    showAll: isT1 ? showAllT1 : true,
    isT1,
    isPlaying: isT1 ? playT1 : playT2,
  });

  oldCard.outerHTML = html;
  bindCarouselEvents(id, list, polls);
}

function setupAutoPlay(polls) {
  clearInterval(timerT1);
  clearInterval(timerT2);

  const pollsT1 = getT1List(polls);
  const pollsT2 = polls.filter((p) => isSecondTour(p));

  if (playT1 && pollsT1.length > 1) {
    timerT1 = setInterval(() => {
      idxT1 = (idxT1 + 1) % pollsT1.length;
      refreshSingleCarousel('t1', polls);
    }, 6000);
  }

  if (playT2 && pollsT2.length > 1) {
    timerT2 = setInterval(() => {
      idxT2 = (idxT2 + 1) % pollsT2.length;
      refreshSingleCarousel('t2', polls);
    }, 6000);
  }
}

function renderPolls(polls) {
  const latestBadge = document.getElementById('latest-poll-date');

  if (!polls.length) {
    if (latestBadge) latestBadge.hidden = true;
    pollsContainer.innerHTML = `<div class="glass-card" style="padding:2rem;">Aucun sondage disponible depuis cette date.</div>`;
    return;
  }

  const latestDate = polls[0]?.date || polls[0]?.lastModified;
  if (latestBadge && latestDate) {
    latestBadge.innerHTML = `🕒 Dernier sondage : <strong>${escapeHtml(formatPollDate(latestDate))}</strong>`;
    latestBadge.hidden = false;
  }

  const rawT1 = polls.filter((p) => !isSecondTour(p));
  const pollsT1 = getT1List(polls);
  const pollsT2 = polls.filter((p) => isSecondTour(p));

  if (!selectedCandidate) {
    selectedCandidate = pollsT1[0]?.candidates[0]?.name || pollsT2[0]?.candidates[0]?.name || null;
  }

  pollsContainer.innerHTML = `
    <div class="polls-stack">
      ${buildPollCarouselHtml({
        id: 't1',
        badge: '1er Tour • 11 Avril 2027',
        title: 'Classement du 1er tour (Top 5)',
        polls: pollsT1,
        currentIndex: idxT1,
        showAll: showAllT1,
        isT1: true,
        isPlaying: playT1,
      })}
      <div class="polls-right-col">
        ${buildPollCarouselHtml({
          id: 't2',
          badge: '2nd Tour • 25 Avril 2027',
          title: 'Duels testés au 2nd tour',
          polls: pollsT2,
          currentIndex: idxT2,
          showAll: true,
          isT1: false,
          isPlaying: playT2,
        })}
        ${buildCandidateFocusHtml(selectedCandidate, rawT1, pollsT2)}
      </div>
    </div>
  `;

  bindCarouselEvents('t1', pollsT1, polls);
  bindCarouselEvents('t2', pollsT2, polls);
  setupAutoPlay(polls);

  if (selectedCandidate) {
    const avatarEl = document.querySelector('[data-focus-cand]');
    if (avatarEl) {
      fetchCandidatePhoto(selectedCandidate).then((imgUrl) => {
        if (imgUrl) avatarEl.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(selectedCandidate)}" />`;
      });
    }
  }

  if (sinceInput && polls[0]?.date) {
    const maxDate = String(polls[0].date).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(maxDate)) {
      sinceInput.max = maxDate;
      if (sinceInput.value > maxDate) {
        sinceInput.value = maxDate;
      }
    }
  }
}

function findBestResults(candidateName, pollsT1, pollsT2) {
  const target = candidateName.trim().toLowerCase();
  let bestT1 = null;
  let bestT2 = null;

  for (const poll of pollsT1) {
    const found = poll.candidates.find((c) => c.name.trim().toLowerCase() === target);
    if (found && (!bestT1 || found.score > bestT1.score)) {
      bestT1 = { score: found.score, institute: poll.institute, date: poll.date, hyp: poll.hyp };
    }
  }

  for (const poll of pollsT2) {
    const found = poll.candidates.find((c) => c.name.trim().toLowerCase() === target);
    if (found && (!bestT2 || found.score > bestT2.score)) {
      const opponent = poll.candidates.find((c) => c.name.trim().toLowerCase() !== target);
      bestT2 = {
        score: found.score,
        institute: poll.institute,
        date: poll.date,
        opponent: opponent ? opponent.name : null,
      };
    }
  }

  return { bestT1, bestT2 };
}

function computeT1Average(pollsT1) {
  if (pollsT1.length < 2) return null;

  const stats = new Map();

  for (const poll of pollsT1) {
    for (const c of poll.candidates) {
      if (!stats.has(c.name)) stats.set(c.name, { sum: 0, count: 0 });
      const entry = stats.get(c.name);
      entry.sum += c.score;
      entry.count += 1;
    }
  }

  const candidates = Array.from(stats.entries())
    .filter(([, s]) => s.count >= 2)
    .map(([name, s]) => ({
      name,
      score: Math.round((s.sum / s.count) * 10) / 10,
    }))
    .sort((a, b) => b.score - a.score);

  if (candidates.length < 2) return null;

  return {
    id: 'average-t1',
    isAverage: true,
    sampleCount: pollsT1.length,
    institute: 'Moyenne des instituts',
    date: pollsT1[0]?.date || '',
    tour: '1er tour',
    hyp: '',
    sample: '',
    candidates,
  };
}

function getT1List(polls) {
  const rawT1 = polls.filter((p) => !isSecondTour(p));
  const avg = computeT1Average(rawT1);
  return avg ? [avg, ...rawT1] : rawT1;
}


function buildCandidateFocusHtml(candidateName, pollsT1, pollsT2) {
  if (!candidateName) return '';
  const color = getPartyColor(candidateName);
  const { bestT1, bestT2 } = findBestResults(candidateName, pollsT1, pollsT2);

  return `
    <div class="glass-card candidate-focus-card poll-slide-animate" id="candidate-focus-card">
      <div class="focus-header">
        <div class="focus-avatar" data-focus-cand="${escapeHtml(candidateName)}" style="background:${color}">
          ${escapeHtml(getInitials(candidateName))}
        </div>
        <div>
          <div class="focus-kicker">Focus Candidat</div>
          <h3 class="focus-name">${escapeHtml(candidateName)}</h3>
          <div class="focus-hint">Cliquez sur n'importe quel portrait pour comparer</div>
        </div>
      </div>

      <div class="focus-stats-grid">
        <div class="focus-stat-box">
          <span class="focus-stat-label">Meilleur score • 1er tour</span>
          ${bestT1 ? `
            <span class="focus-stat-score">${bestT1.score.toFixed(1)}%</span>
            <span class="focus-stat-meta">
              ${escapeHtml(bestT1.institute)}${bestT1.date ? ` • ${escapeHtml(formatPollDate(bestT1.date))}` : ''}${bestT1.hyp ? ` (Scén. ${escapeHtml(bestT1.hyp)})` : ''}
            </span>
          ` : `
            <span class="focus-stat-score" style="font-size:1.2rem;color:var(--text-muted)">—</span>
            <span class="focus-stat-meta">Non testé au 1er tour</span>
          `}
        </div>

        <div class="focus-stat-box">
          <span class="focus-stat-label">Meilleur score • 2nd tour</span>
          ${bestT2 ? `
            <span class="focus-stat-score">${bestT2.score.toFixed(1)}%</span>
            <span class="focus-stat-meta">
              ${bestT2.opponent ? `Face à <strong>${escapeHtml(bestT2.opponent)}</strong>` : ''}
              ${bestT2.institute ? `<br>${escapeHtml(bestT2.institute)}${bestT2.date ? ` • ${escapeHtml(formatPollDate(bestT2.date))}` : ''}` : ''}
            </span>
          ` : `
            <span class="focus-stat-score" style="font-size:1.2rem;color:var(--text-muted)">—</span>
            <span class="focus-stat-meta">Aucun duel testé au 2nd tour</span>
          `}
        </div>
      </div>
    </div>
  `;
}

async function selectCandidate(name, polls) {
  selectedCandidate = name;
  const pollsT1 = polls.filter((p) => !isSecondTour(p));
  const pollsT2 = polls.filter((p) => isSecondTour(p));

  if (window.innerWidth <= 768) {
    openDrawer('candidate', name);
    return;
  }

  const focusEl = document.getElementById('candidate-focus-card');
  if (focusEl) {
    focusEl.outerHTML = buildCandidateFocusHtml(name, pollsT1, pollsT2);
    const newFocus = document.getElementById('candidate-focus-card');
    const avatarEl = newFocus?.querySelector('[data-focus-cand]');
    if (avatarEl) {
      const imgUrl = await fetchCandidatePhoto(name);
      if (imgUrl) avatarEl.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(name)}" />`;
    }
  }

  pollsContainer.querySelectorAll('.rank-row').forEach((row) => {
    const cand = row.querySelector('.cand-avatar')?.dataset.cand || '';
    row.classList.toggle('selected-cand', cand.toLowerCase() === name.toLowerCase());
  });
}

/* ==========================================
   3. KIOSQUE & DRAWER (NEWS / PARRAINAGES / AGENDA / INSTITUS)
   ========================================== */
const drawer = document.getElementById('drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const drawerKicker = document.getElementById('drawer-kicker');
const drawerTitle = document.getElementById('drawer-title');
const drawerBody = document.getElementById('drawer-body');
const drawerClose = document.getElementById('drawer-close');

let currentDrawerTab = null;

const KIOSQUE_GROUPS = [
  {
    category: 'Presse & Médias Nationaux',
    links: [
      { name: 'Le Monde', desc: 'Rubrique Politique & Élections', url: 'https://www.lemonde.fr/politique/' },
      { name: 'Le Figaro', desc: 'Actualité politique française', url: 'https://www.lefigaro.fr/politique' },
      { name: 'Franceinfo', desc: 'Fil politique en continu', url: 'https://www.francetvinfo.fr/politique/' },
      { name: 'Libération', desc: 'Analyses et décryptages', url: 'https://www.liberation.fr/politique/' },
    ],
  },
  {
    category: 'Chaînes d’info & TV Parlementaires',
    links: [
      { name: 'BFMTV', desc: 'Direct info & politique', url: 'https://www.bfmtv.com/politique/' },
      { name: 'LCI (TF1 Info)', desc: 'Émissions, débats & analyses', url: 'https://www.tf1info.fr/politique/' },
      { name: 'Public Sénat', desc: 'Débats, interviews & Parlement', url: 'https://www.publicsenat.fr/actualites/politique' },
      { name: 'LCP — Assemblée nationale', desc: 'Émissions politiques & directs', url: 'https://lcp.fr/' },
    ],
  },
  {
    category: 'Radio & Podcasts Politiques',
    links: [
      { name: 'France Inter', desc: 'Le 7/10 & émissions politiques', url: 'https://www.radiofrance.fr/franceinter/politique' },
      { name: 'France Culture', desc: 'Grands entretiens & analyses', url: 'https://www.radiofrance.fr/franceculture/politique' },
    ],
  },
];

const INSTITUTES_INFO = {
  ifop: {
    fullName: 'Ifop (Institut français d’opinion publique)',
    founded: 'Fondé en 1938 (plus ancien institut français)',
    sponsors: 'LCI, Le Figaro, Sud Radio, L’Opinion',
    method: 'Questionnaires en ligne sur panel représentatif (méthode des quotas) et entretiens téléphoniques.',
    url: 'https://www.ifop.com/',
  },
  opinionway: {
    fullName: 'OpinionWay',
    founded: 'Fondé en 2000',
    sponsors: 'CNews, Les Échos, Radio Classique, Le Journal du Dimanche',
    method: 'Enquêtes auto-administrées en ligne sur échantillon représentatif (méthode des quotas).',
    url: 'https://www.opinion-way.com/',
  },
  ipsos: {
    fullName: 'Ipsos BVA',
    founded: 'Fondé en 1975',
    sponsors: 'Le Parisien',
    method: 'Panel en ligne et/ou téléphone, redressé selon la méthode des quotas INSEE.',
    url: 'https://www.ipsos.com/fr-fr',
  },
  elabe: {
    fullName: 'Elabe',
    founded: 'Fondé en 2015',
    sponsors: 'BFMTV, La Tribune Dimanche',
    method: 'Questionnaires auto-administrés en ligne auprès d’un panel national représentatif.',
    url: 'https://elabe.fr/',
  },
  cluster17: {
    fullName: 'Cluster17',
    founded: 'Fondé en 2020',
    sponsors: 'Politico, Le Point, Le Grand Continent',
    method: 'Sondages en ligne segmentés par clusters sociopolitiques et méthode des quotas.',
    url: 'https://cluster17.com/',
  },
  harris: {
    fullName: 'Toluna Harris Interactive',
    founded: 'Présent en France depuis 1998',
    sponsors: 'M6, RTL, L’Express',
    method: 'Enquêtes en ligne sur panel propriétaire (méthode des quotas).',
    url: 'https://harris-interactive.fr/',
  },
  yougov: {
    fullName: 'YouGov France',
    founded: 'Fondé en 2000 (Royaume-Uni)',
    sponsors: 'Le HuffPost',
    method: 'Panel en ligne propriétaire avec redressement par quotas et modélisation.',
    url: 'https://fr.yougov.com/',
  },
  odoxa: {
    fullName: 'Odoxa',
    founded: 'Fondé en 2014',
    sponsors: 'Public Sénat, Le Nouvel Obs, Presse régionale, Mascaret',
    method: 'Enquêtes par Internet sur échantillons représentatifs (méthode des quotas).',
    url: 'https://www.odoxa.fr/',
  },
  verian: {
    fullName: 'Verian (ex-Kantar Public)',
    founded: 'Institut d’études politiques et sociales',
    sponsors: 'L’Hémicycle',
    method: 'Enquêtes sur échantillon représentatif selon la méthode des quotas.',
    url: 'https://www.veriangroup.com/',
  },
};

function getInstituteMeta(name) {
  const n = (name || '').toLowerCase();
  const key = Object.keys(INSTITUTES_INFO).find((k) => n.includes(k));
  return key
    ? INSTITUTES_INFO[key]
    : {
        fullName: name,
        founded: 'Institut de sondage politique',
        sponsors: 'Médias nationaux et presse spécialisée',
        method: 'Enquête d’opinion soumise au contrôle de la Commission des sondages (méthode des quotas).',
        url: 'https://sondax.fr/instituts.html',
      };
}

function renderInstituteDrawer(instituteName) {
  const info = getInstituteMeta(instituteName);
  const matching = pollsCache.filter(
    (p) => !p.isAverage && p.institute.toLowerCase() === instituteName.toLowerCase()
  );

  // Nombre d'enquêtes distinctes (par date + institut)
  const uniqueDates = new Set(matching.map((p) => p.date).filter(Boolean));
  const samples = matching.map((p) => parseInt(p.sample, 10)).filter((n) => !isNaN(n) && n > 0);
  const avgSample = samples.length
    ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)
    : null;
  const avgMargin = avgSample ? getMarginOfError(avgSample) : '—';
  const latestPoll = matching[0];
  const latestNotice = matching.find((p) => p.urlSource)?.urlSource;

  drawerBody.innerHTML = `
    <div class="glass-card" style="padding:1.4rem; display:flex; flex-direction:column; gap:0.7rem;">
      <div style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em; color:#60a5fa; font-weight:700;">
        ${escapeHtml(info.founded)}
      </div>
      <h3 style="font-family:var(--font-serif); font-size:1.35rem;">${escapeHtml(info.fullName)}</h3>
      <p style="color:var(--text-muted); font-size:0.9rem; line-height:1.55;">
        <strong>Principaux commanditaires :</strong> <span style="color:var(--text);">${escapeHtml(info.sponsors)}</span>
      </p>
      <p style="color:var(--text-muted); font-size:0.9rem; line-height:1.55;">
        <strong>Méthodologie habituelle :</strong> ${escapeHtml(info.method)}
      </p>
    </div>

    <div class="focus-stats-grid">
      <div class="focus-stat-box">
        <span class="focus-stat-label">Relevés récents suivis</span>
        <span class="focus-stat-score">${uniqueDates.size || matching.length}</span>
        <span class="focus-stat-meta">${matching.length} configurations testées (1er & 2nd tour)</span>
      </div>
      <div class="focus-stat-box">
        <span class="focus-stat-label">Échantillon moyen</span>
        <span class="focus-stat-score">${avgSample ? `${avgSample}` : '—'}</span>
        <span class="focus-stat-meta">Marge d'erreur moyenne : <strong>${escapeHtml(avgMargin)}</strong></span>
      </div>
    </div>

    <div class="glass-card" style="padding:1.25rem 1.4rem; display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; justify-content:space-between;">
      <div style="font-size:0.85rem; color:var(--text-muted);">
        Dernier relevé : <strong style="color:var(--text);">${latestPoll?.date ? escapeHtml(formatPollDate(latestPoll.date)) : '—'}</strong>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:0.6rem;">
        ${latestNotice ? `
          <a href="${escapeHtml(latestNotice)}" target="_blank" rel="noopener" class="action-btn" style="text-decoration:none;">
            📄 Dernière notice officielle ↗
          </a>
        ` : ''}
        <a href="${escapeHtml(info.url)}" target="_blank" rel="noopener" class="action-btn" style="text-decoration:none;">
          🌐 Site officiel ↗
        </a>
        <a href="https://sondax.fr/instituts.html" target="_blank" rel="noopener" class="action-btn" style="text-decoration:none;">
          📊 Historique Sondax ↗
        </a>
      </div>
    </div>
  `;
}


function renderKiosqueDrawer() {
  drawerBody.innerHTML = KIOSQUE_GROUPS.map((group) => `
    <div>
      <div class="kiosque-section-title">${escapeHtml(group.category)}</div>
      <div class="kiosque-grid">
        ${group.links.map((item) => {
          const domain = new URL(item.url).hostname;
          const logoUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
          return `
            <a class="glass-card kiosque-card" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">
              <div class="kiosque-left">
                <img class="kiosque-logo" src="${logoUrl}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.style.display='none'" />
                <div>
                  <div class="kiosque-name">${escapeHtml(item.name)}</div>
                  <div class="kiosque-desc">${escapeHtml(item.desc)}</div>
                </div>
              </div>
              <span class="kiosque-arrow">↗</span>
            </a>
          `;
        }).join('')}
      </div>
    </div>
  `).join('');
}

function renderParrainagesDrawer() {
  const items = [
    { name: 'Ouverture officielle', role: 'Lendemain du décret (fév. 2027)', count: 0, depts: 0, color: '#64748b' },
    { name: 'Seuil légal requis', role: 'Validation Conseil constitutionnel', count: 500, depts: 30, color: '#2563eb' },
  ];

  drawerBody.innerHTML = `
    <div class="glass-card" style="padding:1.35rem;">
      <p style="color:var(--text-muted);font-size:0.9rem;line-height:1.5;">
        La collecte officielle débutera au plus tard le <strong>1er février 2027</strong> (lendemain du décret) et s'achèvera le <strong>5 mars 2027 à 18h</strong>.
        Chaque candidat doit réunir au moins <strong>500 signatures d'élus</strong> réparties sur au moins <strong>30 départements</strong> (max. 50 par département).
      </p>
    </div>
    <div class="grid-2">
      ${items.map((c) => {
        const pct = Math.min(100, (c.count / 500) * 100);
        const circ = 2 * Math.PI * 32;
        const offset = circ - (pct / 100) * circ;
        return `
          <div class="glass-card parrainage-card">
            <div>
              <div style="font-weight:700;font-size:1.05rem;">${escapeHtml(c.name)}</div>
              <div style="color:var(--text-muted);font-size:0.84rem;margin-top:0.2rem;">${escapeHtml(c.role)}</div>
              <div style="font-family:var(--font-mono);font-size:0.78rem;margin-top:0.6rem;color:#60a5fa;">${c.depts} / 30 départements min.</div>
            </div>
            <div class="ring-wrap">
              <svg><circle class="ring-bg" cx="38" cy="38" r="32"/><circle class="ring-fg" cx="38" cy="38" r="32" stroke="${c.color}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/></svg>
              <div class="ring-val">${c.count}</div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

const EVENTS = [
  { title: 'Ouverture du recueil des parrainages', date: '2027-02-01', desc: 'Au plus tard le lendemain du décret de convocation des électeurs (fin janvier).' },
  { title: 'Clôture des parrainages (500 signatures)', date: '2027-03-05', desc: 'Date limite de dépôt au Conseil constitutionnel à 18h (et fin des inscriptions sur les listes).' },
  { title: '1er Tour — Élection Présidentielle', date: '2027-04-11', desc: 'Ouverture des bureaux de vote de 8h à 19h/20h.' },
  { title: '2nd Tour — Élection Présidentielle', date: '2027-04-25', desc: 'Second tour et proclamation des résultats.' },
];

function downloadIcs(ev) {
  const d = ev.date.replace(/-/g, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT',
    `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${ev.title}`, `DESCRIPTION:${ev.desc}`,
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${d}-presidentielle-2027.ics`;
  a.click();
}

function renderAgendaDrawer() {
  drawerBody.innerHTML = `<div class="grid-2">
    ${EVENTS.map((ev, i) => `
      <div class="glass-card agenda-card">
        <span class="agenda-date">${new Date(ev.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <h3 style="font-family:var(--font-serif);font-size:1.2rem;">${escapeHtml(ev.title)}</h3>
        <p style="color:var(--text-muted);font-size:0.86rem;">${escapeHtml(ev.desc)}</p>
        <button class="ics-btn" data-idx="${i}">📅 Ajouter à mon agenda (.ics)</button>
      </div>
    `).join('')}
  </div>`;

  drawerBody.querySelectorAll('.ics-btn').forEach((btn) => {
    btn.addEventListener('click', () => downloadIcs(EVENTS[Number(btn.dataset.idx)]));
  });
}

function renderAboutDrawer() {
  drawerBody.innerHTML = `
    <div class="glass-card" style="padding:1.4rem; display:flex; flex-direction:column; gap:0.75rem;">
      <h3 style="font-family:var(--font-serif); font-size:1.25rem;">Projet citoyen & Open Source</h3>
      <p style="color:var(--text-muted); font-size:0.9rem; line-height:1.55;">
        <strong>Élysée 2027</strong> est un observatoire indépendant, gratuit et sans publicité, développé sans affiliation politique ni institutionnelle.
        Son code source est librement accessible et réutilisable sous <strong>licence MIT</strong>.
      </p>
            <div style="display:flex; flex-wrap:wrap; gap:0.6rem; margin-top:0.25rem;">
        <a href="https://github.com/gvincenzi/elysee-2027" target="_blank" rel="noopener" class="action-btn" style="text-decoration:none; flex:0 1 auto;">
          💻 Code source sur GitHub ↗
        </a>
        <a href="https://www.data.gouv.fr/reuses/elysee-2027" target="_blank" rel="noopener" class="action-btn" style="text-decoration:none; flex:0 1 auto;">
          🏛️ Fiche officielle data.gouv.fr ↗
        </a>
      </div>
    </div>

    <div class="glass-card" style="padding:1.4rem; display:flex; flex-direction:column; gap:0.65rem;">
      <h3 style="font-family:var(--font-serif); font-size:1.25rem;">Sources des données (Open Data)</h3>
      <ul style="color:var(--text-muted); font-size:0.88rem; line-height:1.65; padding-left:1.15rem;">
        <li><strong>Sondages :</strong> Jeu de données ouvert <em>Sondax 2027</em> sur <a href="https://www.data.gouv.fr/" target="_blank" rel="noopener" style="color:#60a5fa;">data.gouv.fr</a> (API Tabulaire officielle).</li>
        <li><strong>Portraits des candidats :</strong> API REST publique de <a href="https://fr.wikipedia.org/" target="_blank" rel="noopener" style="color:#60a5fa;">Wikipédia France</a>.</li>
        <li><strong>Kiosque presse :</strong> liens directs vers les rédactions nationales françaises.</li>
        <li><strong>Parrainages (à venir en 2027) :</strong> Publications officielles du Conseil constitutionnel sur <a href="https://www.data.gouv.fr/" target="_blank" rel="noopener" style="color:#60a5fa;">data.gouv.fr</a>.</li>
      </ul>
    </div>

    <div class="glass-card" style="padding:1.4rem; display:flex; flex-direction:column; gap:0.6rem;">
      <h3 style="font-family:var(--font-serif); font-size:1.25rem;">Auteur, Licence & Confidentialité</h3>
      <p style="color:var(--text-muted); font-size:0.88rem; line-height:1.55;">
        Conçu et développé par <a href="https://gvincenzi.github.io/fr/" target="_blank" rel="noopener" style="color:#60a5fa; font-weight:700; text-decoration:none;">Giuseppe Vincenzi ↗</a> • Licence <strong>MIT</strong>.<br>
        <strong>Vie privée :</strong> Ce site ne possède ni base de données, ni outil de suivi, ni cookie publicitaire. Vos préférences (thème, cache) restent strictement stockées dans le <code>localStorage</code> de votre navigateur.
      </p>
    </div>
  `;
}

function openDrawer(tab, param = null) {
  currentDrawerTab = tab;
  document.getElementById('mobile-home-btn')?.classList.remove('active');
  document.querySelectorAll('[data-drawer]').forEach((b) => {
    b.classList.toggle('active', b.dataset.drawer === tab);
  });

  if (tab === 'news') {
    drawerKicker.textContent = 'Presse, TV & Radio';
    drawerTitle.textContent = 'Kiosque Élysée 2027';
    renderKiosqueDrawer();
  } else if (tab === 'parrainages') {
    drawerKicker.textContent = 'Conseil Constitutionnel';
    drawerTitle.textContent = 'Course aux 500 parrainages';
    renderParrainagesDrawer();
  } else if (tab === 'agenda') {
    drawerKicker.textContent = 'Calendrier Officiel';
    drawerTitle.textContent = 'Prochains rendez-vous';
    renderAgendaDrawer();
  } else if (tab === 'about') {
    drawerKicker.textContent = 'Transparence & Open Source';
    drawerTitle.textContent = 'À propos & Mentions légales';
    renderAboutDrawer();
  } else if (tab === 'institute' && param) {
    drawerKicker.textContent = 'Institut de sondage';
    drawerTitle.textContent = param;
    renderInstituteDrawer(param);
  } else if (tab === 'candidate' && param) {
    drawerKicker.textContent = 'Focus Candidat';
    drawerTitle.textContent = param;
    const pollsT1 = pollsCache.filter((p) => !isSecondTour(p));
    const pollsT2 = pollsCache.filter((p) => isSecondTour(p));
    drawerBody.innerHTML = buildCandidateFocusHtml(param, pollsT1, pollsT2);
    const avatarEl = drawerBody.querySelector('[data-focus-cand]');
    if (avatarEl) {
      fetchCandidatePhoto(param).then((imgUrl) => {
        if (imgUrl) avatarEl.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(param)}" />`;
      });
    }
  }

  drawer.classList.add('open');
  drawerBackdrop.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  currentDrawerTab = null;
  drawer.classList.remove('open');
  drawerBackdrop.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  document.querySelectorAll('[data-drawer]').forEach((b) => b.classList.remove('active'));
  document.getElementById('mobile-home-btn')?.classList.add('active');
}

/* ==========================================
   4. CHARGEMENT INITIAL & ÉVÉNEMENTS
   ========================================== */
   
function getDefaultSinceDate() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString().slice(0, 10);
}

let sinceDate = getDefaultSinceDate();

const sinceInput = document.getElementById('history-since-date');
if (sinceInput) {
  sinceInput.max = new Date().toISOString().slice(0, 10);
  sinceInput.value = sinceDate;
  sinceInput.addEventListener('change', (e) => {
    if (!e.target.value) return;
    sinceDate = e.target.value;
    pollsContainer.innerHTML = `<div class="skeleton" style="height:420px"></div>`;
    loadAllData();
  });
}

async function loadAllData() {
  try {
    pollsCache = await fetchLatestPolls(sinceDate);
    idxT1 = 0;
    idxT2 = 0;
    renderPolls(pollsCache);
  } catch (err) {
    pollsContainer.innerHTML = `<div class="glass-card" style="padding:2rem;color:var(--rouge)">Erreur sondages : ${escapeHtml(err.message)}</div>`;
  }
}

document.querySelectorAll('[data-drawer]').forEach((btn) => {
  btn.addEventListener('click', () => openDrawer(btn.dataset.drawer));
});

drawerClose.addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && currentDrawerTab) closeDrawer();
});

document.getElementById('refresh-btn').addEventListener('click', () => {
  storage.clearCache();
  loadAllData();
});

/* ==========================================
   5. PARTAGE INTELLIGENT (MOBILE NATIF / DESKTOP MENU)
   ========================================== */
const SHARE_URL = 'https://gvincenzi.github.io/elysee-2027/';
const shareTriggerBtn = document.getElementById('share-trigger-btn');
const sharePopover = document.getElementById('share-popover');
const shareCopyBtn = document.getElementById('share-copy-btn');
const shareCopyLabel = document.getElementById('share-copy-label');

function getSharePayload() {
  const target = new Date('2027-04-11T08:00:00').getTime();
  const daysLeft = Math.max(0, Math.floor((target - Date.now()) / 86400000));

  return {
    title: 'Élysée 2027 — Observatoire de la campagne',
    text: `Présidentielle 2027 (J-${daysLeft} avant le 1er tour) : suivez la moyenne des sondages, les duels et le calendrier de la campagne en temps réel sur Élysée 2027`,
    url: SHARE_URL,
  };
}

function closeSharePopover() {
  if (!sharePopover) return;
  sharePopover.classList.remove('open');
  sharePopover.setAttribute('aria-hidden', 'true');
}

if (shareTriggerBtn && sharePopover) {
  shareTriggerBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const payload = getSharePayload();

    // Partage natif sur mobile (iOS / Android)
    if (window.innerWidth <= 768 && navigator.share) {
      try {
        await navigator.share(payload);
      } catch {
        // L'utilisateur a annulé le partage
      }
      return;
    }

    // Menu réseaux + copie sur Desktop
    document.getElementById('share-x').href =
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(payload.text)}&url=${encodeURIComponent(payload.url)}`;
    document.getElementById('share-linkedin').href =
      `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${payload.text} ${payload.url}`)}`;
    document.getElementById('share-whatsapp').href =
      `https://wa.me/?text=${encodeURIComponent(`${payload.text} ${payload.url}`)}`;

    const isOpen = sharePopover.classList.toggle('open');
    sharePopover.setAttribute('aria-hidden', String(!isOpen));
  });

  shareCopyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      shareCopyLabel.textContent = '✓ Lien copié !';
      setTimeout(() => {
        shareCopyLabel.textContent = 'Copier le lien';
        closeSharePopover();
      }, 1400);
    } catch {
      window.prompt('Copiez le lien :', SHARE_URL);
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.share-wrap')) closeSharePopover();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSharePopover();
  });
}

initTheme();
startCountdown();
loadAllData();