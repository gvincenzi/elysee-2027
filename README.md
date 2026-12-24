<p align="center">
  <img src="./icon.svg" width="110" height="110" alt="Logo Élysée 2027" />
</p>

<h1 align="center">🇫🇷 Élysée 2027 — Observatoire de la campagne</h1>

<p align="center">
  Tableau de bord (« cockpit ») moderne, 100 % statique et PWA pour suivre la campagne de l'élection présidentielle française de 2027.
</p>

<p align="center">
  <a href="https://gvincenzi.github.io/elysee-2027/" target="_blank">
    <strong>🌐 Accéder au site en direct : gvincenzi.github.io/elysee-2027</strong>
  </a>
  <br />
  <a href="https://www.data.gouv.fr/reuses/elysee-2027" target="_blank">
    🏛️ Réutilisation officielle sur data.gouv.fr
  </a>
</p>

---

Conçu sans base de données ni serveur backend, le projet s'appuie exclusivement sur des **API publiques Open Data** et sur le **`localStorage`** du navigateur pour la mise en cache et les préférences utilisateur.

## ✨ Fonctionnalités principales

- **Compte à rebours en direct** jusqu'au 1er tour (11 avril 2027) et repères du 2nd tour (25 avril 2027).
- **Baromètre des sondages (1er & 2nd tour)** :
  - **Sélecteur de période dynamique** (« Période depuis le ») permettant de remonter dans l'historique des sondages (réinitialisé sur les 7 derniers jours à chaque ouverture et borné à la date du dernier relevé disponible).
  - **Moyenne des instituts (1er tour)** calculée automatiquement sur l'ensemble des sondages de la période sélectionnée.
  - Carrousels interactifs (avec option *Play / Pause*) présentant le Top 5 au 1er tour (extensible à toutes les personnalités testées) et les duels du 2nd tour.
  - **Précision statistique** : dates réelles de terrain (`terrain_fin`) et calcul automatique de la marge d'erreur (indice de confiance à 95 %) d'après la taille de l'échantillon.
  - **Fiches détaillées des instituts** : cliquez sur le nom d'un institut pour consulter ses principaux commanditaires, sa méthodologie, ses statistiques sur la période et le lien vers sa notice officielle.
  - **Focus Candidat interactif** : cliquez sur n'importe quel portrait pour afficher ses meilleurs scores enregistrés au 1er et au 2nd tour.
- **Panneau latéral (Drawer Glassmorphism)** accessible depuis la barre de navigation (et barre dédiée en bas sur mobile) :
  - **Kiosque** : accès direct avec logos aux rubriques politiques des principaux médias nationaux (Presse, Chaînes d'info & TV parlementaires, Radio & Podcasts).
  - **Parrainages** : suivi préparatoire de la règle des 500 signatures d'élus (ouverture prévue en février 2027).
  - **Agenda** : calendrier officiel avec export direct au format `.ics` (Google Calendar, Apple Calendar, Outlook).
  - **À propos & Mentions légales (`ⓘ`)** : transparence sur les sources Open Data, la licence MIT et la confidentialité (zéro cookie, zéro traceur).
- **Expérience Mobile & PWA** : interface adaptée aux smartphones avec barre de navigation inférieure, duel bicolore au 2nd tour, et installation possible sur l'écran d'accueil (`manifest.json`).
- **Thème Sombre / Clair** : mode sombre par défaut avec bascule mémorisée dans le `localStorage`.

---

## 🛠️ Stack technique

- **HTML5** sémantique & **PWA** (`manifest.json`)
- **CSS3 modulaire** (Variables CSS, Grid/Flexbox, Glassmorphism, `clamp()` adaptatif au viewport)
- **JavaScript Vanilla (ES6 Modules)** — zéro dépendance, zéro framework
- **Stockage client** : `localStorage` avec système de cache à expiration (TTL)

### Structure du projet

```text
/
├── index.html          # Structure principale et tiroir latéral
├── manifest.json       # Configuration PWA (installation mobile)
├── icon.svg            # Logo vectoriel & favicon (histogramme tricolore 2027)
├── icon-180.png        # Icône iOS / Apple Touch Icon
├── css/
│   ├── base.css        # Variables de thèmes, typographie, fond Aurora
│   ├── layout.css      # Topbar sticky, sélecteur de période et conteneur adaptatif
│   ├── countdown.css   # Section Hero Countdown tricolore
│   ├── polls.css       # Carrousels 1er/2nd tour, barres et Focus Candidat
│   ├── drawer.css      # Panneau latéral, Kiosque, Fiches instituts, Parrainages et Agenda
│   └── mobile.css      # Ergonomie dédiée aux écrans mobiles (< 768px)
└── js/
    ├── main.js         # Contrôleur principal, moyenne, carrousels et UI
    ├── storage.js      # Gestion du cache localStorage (TTL)
    └── api-polls.js    # Chargement progressif par date, regroupement & portraits
```

---

## 📊 Sources des données

Les données affichées proviennent exclusivement de sources ouvertes et publiques :

- **Sondages d'intentions de vote** : Jeu de données ouvert *Sondax — Élection présidentielle 2027* hébergé sur [data.gouv.fr](https://www.data.gouv.fr/) et interrogé via l'API Tabulaire officielle (`tabular-api.data.gouv.fr`).
- **Portraits des candidats** : Récupérés dynamiquement via l'[API REST de Wikipédia France](https://fr.wikipedia.org/api/rest_v1/).
- **Kiosque médias** : Liens directs vers *Le Monde*, *Le Figaro*, *Franceinfo*, *Libération*, *BFMTV*, *LCI*, *Public Sénat*, *LCP*, *France Inter* et *France Culture*.
- **Parrainages (à venir en 2027)** : Données officielles du Conseil constitutionnel publiées sur [data.gouv.fr](https://www.data.gouv.fr/).

---

## 🚀 Lancer le projet en local

Le projet utilisant les **modules ES6** (`<script type="module">`), il doit être servi via un serveur HTTP local (l'ouverture directe en `file://` est bloquée par les navigateurs).

```bash
# Cloner le dépôt
git clone https://github.com/gvincenzi/elysee-2027.git
cd elysee-2027

# Lancer un serveur local (au choix) :
npx serve .
# ou avec Python :
python3 -m http.server 8000
```

Ouvrez ensuite `http://localhost:8000` (ou le port affiché) dans votre navigateur.

---

## 👤 Auteur

[**Giuseppe Vincenzi**](https://gvincenzi.github.io/fr/)

---

## 📄 Licence

Ce projet est distribué sous licence **MIT**. Voir le fichier [LICENSE](./LICENSE) pour plus d'informations.