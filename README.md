# PhysFlow (Physical Flows) : les flux physiques du monde

Site en ligne : https://pierrenowe-spec.github.io/FysFlow/ (en anglais : https://pierrenowe-spec.github.io/FysFlow/?lang=en)

Une carte du monde interactive des grands flux physiques : pétrole, gaz, charbon, uranium, électricité, ammoniac, céréales, oléagineux et autres produits alimentaires, minerai de fer et métaux de la transition (cuivre, lithium, cobalt, nickel, terres rares), et les biens manufacturés (conteneurs, vêtements, semi-conducteurs, smartphones, voitures, batteries, médicaments, panneaux solaires), mais aussi les déchets (ferraille, plastique, électronique), filtrables par mode de transport. Une couche « Infrastructures » ajoute les câbles sous-marins, les grands ports, les canaux et les chantiers de démolition navale. Pour chacun des 27 pays de l'Union européenne, un sélecteur « Mon pays » montre ce qui y entre et ce qui en sort, et d'où : énergie, alimentation, métaux, biens manufacturés. Son but est pédagogique : montrer d'où vient ce que nous consommons, par quelles routes et quels détroits, avec une source publique pour chaque chiffre. Le site existe en français et en anglais (sélecteur de langue en haut à droite ; voir CONTRIBUER.md).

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
| `data/produits.csv` | Les produits, leur catégorie (`energie`, `metaux`, `alimentation`, `manufactures` ou `dechets` ; `matieres` reste accepté) et leurs couleurs (thème clair et sombre) |
| `data/transports.csv` | Les modes de transport (pétrolier, vraquier, porte-conteneurs, oléoduc, ligne électrique, train, camion, avion…) et leurs couleurs |
| `data/unites.csv` | Les unités, leur mesure (`tonnage`, `valeur`, `conteneurs`, `puissance` ou `energie`) et leur facteur de conversion vers Mt/an, Md$/an, M EVP/an, GW/an ou TWh/an |
| `data/infrastructures.csv` | Une couche à part, activable : câbles sous-marins de données (tracé schématique), grands ports à conteneurs, canaux de Suez et de Panama, chantiers de démolition navale, chacun avec sa source. Ce ne sont pas des flux de marchandises |
| `data/zones.csv` | Pour chaque origine ou destination écrite dans `flux.csv` (« Europe », « Golfe persique »…), les pays concernés (codes ISO à 3 lettres) |
| `data/pays.csv` | Les pays : codes ISO, nom en français, point d'ancrage sur la carte |
| `data/biens.csv` | Les 29 produits suivis par pays (code douanier SH), leur groupe et une phrase d'explication |
| `data/pays/` | Un fichier par pays de l'UE (`BEL.csv`…) : importations et exportations par produit et par partenaire, plus l'origine réelle du pétrole, du gaz et du charbon ; `index.csv` résume chaque pays. Généré par `scripts/maj_pays.py` |
| `data/routes.csv` | Le réseau routier européen : tonnes transportées par camion entre deux pays (chargement → déchargement), en milliers de tonnes, toutes les paires d'au moins 100 000 t. Généré par `scripts/maj_routes.py` |
| `data/centres_routiers.csv` | Pour chaque pays du réseau routier, le carrefour d'où partent ses lignes sur la carte |
| `data/monde.json` | Fond de carte Natural Earth 1:110m (domaine public), sans l'Antarctique |
| `scripts/maj_pays.py` | Télécharge les données par pays depuis l'API d'Eurostat ; lancé par le workflow GitHub Actions « Mettre à jour les données par pays » (onglet Actions, « Run workflow ») |
| `scripts/maj_monde.py` | Télécharge depuis UN Comtrade les échanges des pays hors UE qui déclarent à l'ONU ; workflow « Mettre à jour les données mondiales » (secret `COMTRADE_KEY`) |
| `scripts/maj_miroir.py` | Estime les pays qui ne déclarent pas à partir des déclarations de leurs partenaires (données miroir) ; workflow « Estimer les pays qui ne déclarent pas » (secret `COMTRADE_KEY`) |
| `scripts/maj_routes.py` | Télécharge le fret routier international depuis Eurostat (`road_go_ia_rc`) ; lancé par le workflow « Mettre à jour le réseau routier » |
| `scripts/valider.py` | Vérifie la cohérence des données ; lancé automatiquement par GitHub Actions |

Ajouter un flux se fait sans toucher au code : voir [CONTRIBUER.md](CONTRIBUER.md).

## Mon pays : les données par pays

Le sélecteur « Mon pays » (ou un clic sur un pays de la carte) affiche les échanges du pays pour 29 produits essentiels, en euros, avec leurs principaux fournisseurs et clients. Source : Eurostat Comext (commerce extérieur de l'UE), année 2024. Deux précautions :

- **Le commerce entre pays de l'UE est attribué au pays d'expédition**, pas au pays de production : du café brésilien débarqué à Rotterdam puis livré en Belgique compte comme venant des Pays-Bas. Ces partenaires sont marqués d'un astérisque. Pour le pétrole brut, le gaz et le charbon, PhysFlow utilise donc les statistiques de l'énergie d'Eurostat, qui donnent le **pays d'origine**.
- Les pays hors UE viennent de **UN Comtrade** (ONU), tels que chaque pays les déclare (`scripts/maj_monde.py`, workflow « Mettre à jour les données mondiales »).
- **Pays qui ne déclarent pas** (Russie, Venezuela, Syrie, Cuba, Corée du Nord…) : leur commerce est **estimé par données miroir**, c'est-à-dire à partir de ce que leurs partenaires déclarent leur acheter et leur vendre (`scripts/maj_miroir.py`, workflow « Estimer les pays qui ne déclarent pas »). Le site les signale par un encadré « Estimation ». Ces chiffres sont incomplets : le commerce entre deux pays qui ne déclarent ni l'un ni l'autre (Russie-Bélarus, Russie-Iran…) est invisible. Taïwan, que l'ONU compte comme « Autres pays d'Asie », est traité de la même façon.

Pour mettre à jour (nouvelle année, nouveau produit dans `biens.csv`) : onglet **Actions** du dépôt, workflow « Mettre à jour les données par pays », **Run workflow**. Le workflow enregistre lui-même les nouveaux fichiers dans `data/pays/`.

**Mise à jour automatique** : le 2 de chaque mois, GitHub relance tout seul les trois chargements (réseau routier à 3 h, pays de l'UE à 4 h, reste du monde à 5 h, heure UTC). Chaque lancement vérifie les données avec `scripts/valider.py` avant d'enregistrer quoi que ce soit : si la vérification échoue, rien n'est modifié et GitHub envoie un e-mail. S'il n'y a rien de nouveau, rien n'est enregistré.

## Partager

Le bouton « Partager », en haut à gauche de la carte, donne un lien direct vers ce qu'on regarde, des boutons pour les réseaux et l'image de la carte en PNG. L'adresse suit la carte : `#pays=BEL` (un pays), `&produit=petrole` ou `&produit=cat:energie` (un produit ou une famille), `&transport=camion`, `&bien=0901` (un produit de « Mon pays », code SH), `&sens=export` ou `tous`, `&flux=sa-cn-petrole` (un flux), `&passage=ORM` (un détroit). Par exemple : https://pierrenowe-spec.github.io/FysFlow/#pays=BEL&produit=cat:energie

L'aperçu affiché sur les réseaux et messageries vient des balises Open Graph d'`index.html` et de l'image `apercu.png` (1200 × 630). Pour la refaire, ouvrir le site, cliquer sur Partager puis « Télécharger l'image de la carte », et recadrer en 1200 × 630.

## Principes

- **Chaque chiffre a une source** publique, citée avec son lien.
- **Le chiffre publié reste visible.** La conversion en Mt/an sert seulement à comparer et à dessiner l'épaisseur des lignes.
- **Tonnes, dollars, conteneurs, gigawatts et électricité ne se mélangent pas.** Les biens manufacturés sont publiés en valeur (Md$) ou en conteneurs (EVP), les panneaux solaires en gigawatts (GW), l'électricité en TWh : chaque mesure a ses propres totaux et son propre style de ligne.
- **La qualité est affichée** : `publié` (repris tel quel), `converti` (changement d'unité), `estimé` ou `extrapolé` (calculé, méthode obligatoire).
- **Les routes sont schématiques** : elles indiquent les passages obligés, pas la trajectoire exacte des navires.
