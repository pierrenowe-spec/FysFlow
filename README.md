# FysFlow : les flux physiques du monde

Site en ligne : https://pierrenowe-spec.github.io/FysFlow/

Une carte du monde interactive des grands flux physiques : pétrole, gaz, céréales, oléagineux, minerais, et les biens manufacturés (conteneurs, vêtements, semi-conducteurs, smartphones, voitures, batteries), filtrables par mode de transport. Son but est pédagogique : montrer d'où vient ce que nous consommons, par quelles routes et quels détroits, avec une source publique pour chaque chiffre.

## Voir le site en local

Le site est statique, sans dépendance ni étape de compilation. Il faut juste un petit serveur web, car la page lit ses données avec `fetch` :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Organisation

| Chemin | Contenu |
|---|---|
| `index.html`, `style.css`, `app.js` | La page et la carte (SVG, projection Natural Earth I, aucune bibliothèque) |
| `data/flux.csv` | Un flux par ligne : produit, origine, destination, volume, unité, année, mode(s) de transport, route, sources, explication |
| `data/points.csv` | Ports, points de route et détroits (longitude, latitude, description) |
| `data/sources.csv` | Les sources citées, avec leur URL et la date de consultation |
| `data/produits.csv` | Les produits, leur catégorie (`matieres` ou `manufactures`) et leurs couleurs (thème clair et sombre) |
| `data/transports.csv` | Les modes de transport (pétrolier, vraquier, porte-conteneurs, oléoduc, train, camion, avion…) et leurs couleurs |
| `data/unites.csv` | Les unités, leur mesure (`tonnage`, `valeur` ou `conteneurs`) et leur facteur de conversion vers Mt/an, Md$/an ou M EVP/an |
| `data/monde.json` | Fond de carte Natural Earth 1:110m (domaine public), sans l'Antarctique |
| `scripts/valider.py` | Vérifie la cohérence des données ; lancé automatiquement par GitHub Actions |

Ajouter un flux se fait sans toucher au code : voir [CONTRIBUER.md](CONTRIBUER.md).

## Principes

- **Chaque chiffre a une source** publique, citée avec son lien.
- **Le chiffre publié reste visible.** La conversion en Mt/an sert seulement à comparer et à dessiner l'épaisseur des lignes.
- **Tonnes, dollars et conteneurs ne se mélangent pas.** Les biens manufacturés sont publiés en valeur (Md$) ou en conteneurs (EVP) : chaque mesure a ses propres totaux et son propre style de ligne.
- **La qualité est affichée** : `publié` (repris tel quel), `converti` (changement d'unité), `estimé` ou `extrapolé` (calculé, méthode obligatoire).
- **Les routes sont schématiques** : elles indiquent les passages obligés, pas la trajectoire exacte des navires.

## L'assistant « Poser une question »

Le bouton **Poser une question** ouvre une colonne où une IA (Claude, d'Anthropic) répond à partir des fichiers `data/*.csv` et cite ses sources.

- `assistant.js`, `assistant.css` : la colonne, côté site. L'adresse du serveur se règle dans `index.html`, attribut `data-api` de `<aside id="ia">`. Vide, la colonne affiche « pas encore branché ».
- `worker/` : le petit serveur (Cloudflare Worker) qui garde la clé API secrète, relit les données publiées sur `main` au plus une fois par heure, limite chaque visiteur à 8 questions par minute et n'accepte que les appels venant du site.

Mise en ligne (une seule fois) : créer un Worker Cloudflare relié à ce dépôt avec `worker` comme dossier racine, ajouter le secret `ANTHROPIC_API_KEY`, puis copier l'adresse du Worker dans `data-api`. Fixer une limite de dépense mensuelle dans la console Anthropic.
