# FysFlow : les flux physiques du monde

Site en ligne : https://pierrenowe-spec.github.io/FysFlow/

Une carte du monde interactive des grands flux physiques : pétrole, gaz, céréales, oléagineux, minerais. Son but est pédagogique : montrer d'où vient ce que nous consommons, par quelles routes et quels détroits, avec une source publique pour chaque chiffre.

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
| `data/flux.csv` | Un flux par ligne : produit, origine, destination, volume, unité, année, route, sources, explication |
| `data/points.csv` | Ports, points de route et détroits (longitude, latitude, description) |
| `data/sources.csv` | Les sources citées, avec leur URL et la date de consultation |
| `data/produits.csv` | Les produits et leurs couleurs (thème clair et sombre) |
| `data/unites.csv` | Les unités et leur conversion en millions de tonnes par an |
| `data/monde.json` | Fond de carte Natural Earth 1:110m (domaine public), sans l'Antarctique |
| `scripts/valider.py` | Vérifie la cohérence des données ; lancé automatiquement par GitHub Actions |

Ajouter un flux se fait sans toucher au code : voir [CONTRIBUER.md](CONTRIBUER.md).

## Principes

- **Chaque chiffre a une source** publique, citée avec son lien.
- **Le chiffre publié reste visible.** La conversion en Mt/an sert seulement à comparer et à dessiner l'épaisseur des lignes.
- **La qualité est affichée** : `publié` (repris tel quel), `converti` (changement d'unité), `estimé` ou `extrapolé` (calculé, méthode obligatoire).
- **Les routes sont schématiques** : elles indiquent les passages obligés, pas la trajectoire exacte des navires.
