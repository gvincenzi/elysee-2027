<p align="center">
  <img src="./icon.svg" width="110" height="110" alt="Logo Élysée 2027" />
</p>

<h1 align="center">🇫🇷 Élysée 2027 — Observatoire de la campagne</h1>

<p align="center">
  Tableau de bord (« cockpit ») moderne et 100 % statique pour suivre en temps réel la campagne de l'élection présidentielle française de 2027.
</p>

---

Conçu sans base de données ni serveur backend, le projet s'appuie exclusivement sur des **API publiques Open Data** et sur le **`localStorage`** du navigateur pour la mise en cache et la personnalisation.

## ✨ Fonctionnalités principales

- **Compte à rebours en direct** jusqu'au 1er tour (18 avril 2027) et repères du 2nd tour (2 mai 2027).
- **Baromètre des sondages (1er & 2nd tour)** :
  - Deux carrousels automatiques avec transition fluide, contrôles *Play / Pause* et navigation manuelle.
  - Classement du Top 5 au 1er tour (extensible à l'ensemble des personnalités testées) et duels du 2nd tour.
  - **Focus Candidat interactif** : cliquez sur n'importe quel portrait pour afficher ses meilleurs scores enregistrés au 1er et au 2nd tour.
- **Bandeau « En Direct »** : fil d'actualité défilant en continu en bas de l'écran.
- **Panneau latéral (Drawer Glassmorphism)** accessible depuis la barre de navigation :
  - **Actualités** : grille éditoriale filtrable par mot-clé avec sauvegarde d'articles (*Lire plus tard*).
  - **Parrainages** : suivi préparatoire de la règle des 500 signatures d'élus (ouverture en février 2027).
  - **Prochains RDV** : calendrier officiel avec export direct au format `.ics` (Google Calendar, Apple Calendar, Outlook).
- **Thème Sombre / Clair** : mode sombre par défaut avec bascule mémorisée dans le `localStorage`.
- **Compatible Mobile & PWA** : icône vectorielle dédiée (`icon.svg`) et support iOS (`apple-touch-icon`).

---

## 🛠️ Stack technique

- **HTML5** sémantique
- **CSS3** (Variables CSS, Grid/Flexbox, Glassmorphism, `clamp()` adaptatif au viewport)
- **JavaScript Vanilla (ES6 Modules)** — zéro dépendance, zéro framework
- **Stockage client** : `localStorage` avec système de cache à expiration (TTL) pour limiter les appels réseau

### Structure du projet

```text
/
├── index.html          # Structure principale et tiroir latéral
├── icon.svg            # Logo vectoriel & favicon (histogramme tricolore 2027)
├── icon-180.png        # Icône iOS / Apple Touch Icon (optionnel)
├── css/
│   └── style.css       # Design system tricolore, thème sombre/clair, responsive
└── js/
    ├── main.js         # Contrôleur principal, carrousels, Focus Candidat, UI
    ├── storage.js      # Gestion du cache localStorage (TTL) et des favoris
    ├── api-polls.js    # Récupération & regroupement des sondages + photos
    └── api-news.js     # Agrégation des actualités politiques
```

---

## 📊 Sources des données

Les données affichées proviennent exclusivement de sources ouvertes et publiques :

- **Sondages d'intentions de vote** : Jeu de données ouvert *Sondax — Élection présidentielle 2027* hébergé sur [data.gouv.fr](https://www.data.gouv.fr/) et interrogé via l'API Tabulaire officielle (`tabular-api.data.gouv.fr`).
- **Portraits des candidats** : Récupérés dynamiquement via l'[API REST de Wikipédia France](https://fr.wikipedia.org/api/rest_v1/).
- **Actualités politiques** : Flux RSS de **Le Monde**, **Le Figaro** et **Franceinfo**, convertis en JSON via [rss2json](https://rss2json.com/).
- **Parrainages (à venir en 2027)** : Données officielles du Conseil constitutionnel publiées sur [data.gouv.fr](https://www.data.gouv.fr/).

---

## 🚀 Lancer le projet en local

Le projet utilisant les **modules ES6** (`<script type="module">`), il doit être servi via un serveur HTTP local (l'ouverture directe en `file://` est bloquée par les navigateurs).

```bash
# Cloner le dépôt
git clone https://github.com/VOTRE-NOM-UTILISATEUR/elysee-2027.git
cd elysee-2027

# Lancer un serveur local (au choix) :
npx serve .
# ou avec Python :
python3 -m http.server 8000
```

Ouvrez ensuite `http://localhost:8000` (ou le port affiché) dans votre navigateur.

---

## 👤 Auteur

**Giuseppe Vincenzi**

---

## 📄 Licence

Ce projet est distribué sous licence **MIT**. Voir le fichier [LICENSE](./LICENSE) pour plus d'informations.