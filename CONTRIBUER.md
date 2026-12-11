# Ajouter ou corriger un flux

1. **La source.** Si elle n'existe pas encore, ajoutez une ligne à `data/sources.csv` : un identifiant court (`eiaCN`), un titre lisible, l'URL en `https://` et la date de consultation.
2. **Les points de route.** La route est une suite d'identifiants de `data/points.csv`, séparés par des espaces, de l'origine à la destination. Réutilisez les points existants (détroits, couloirs maritimes) et n'ajoutez que les ports manquants. Mettez `oui` dans `point_de_passage` uniquement pour un détroit ou un canal, avec une description.
3. **Le flux.** Ajoutez une ligne à `data/flux.csv` :
   - `id` : `origine-destination-produit` en minuscules (ex. `br-cn-soja`) ;
   - `produit` : un identifiant de `data/produits.csv` ;
   - `valeur` et `unite` : le chiffre **tel que publié** par la source, dans une unité de `data/unites.csv` ;
   - `transport` : un ou plusieurs identifiants de `data/transports.csv` séparés par des espaces (ex. `oleoduc petrolier`), le mode principal en premier ; `mode` reste une description libre ;
   - `annee` : `2024` ou une campagne agricole comme `2023/24` ;
   - `qualite` : `publié`, `converti`, `estimé` ou `extrapolé`, et `methode` dès que ce n'est pas `publié` ;
   - `route` et `sources` : identifiants séparés par des espaces ;
   - `explication` : deux ou trois phrases qui aident à comprendre pourquoi ce flux existe.
4. **Les pays concernés.** Si l'origine ou la destination écrite dans le flux est nouvelle, ajoutez-la à `data/zones.csv` avec les codes ISO à 3 lettres des pays concernés (voir `data/pays.csv`) : c'est ce qui fait apparaître le flux quand on choisit l'un de ces pays.
5. **Vérifier** : `python3 scripts/valider.py`, puis regarder le rendu en local.

Les longitudes vont de -180 à 180. Une route qui traverse le Pacifique est coupée proprement à l'antiméridien par le code.

# Ajouter une infrastructure

Les infrastructures (`data/infrastructures.csv`) ne sont pas des flux : ce sont des équipements fixes, affichés dans une couche que l'on active avec les boutons « Infrastructures ». Une ligne par équipement :

- `type` : `cable` (câble sous-marin), `port`, `canal` ou `demolition` (chantier de démolition navale) ;
- `cable` : remplir `trace`, une suite de points `lon/lat` séparés par des espaces, en restant en mer (le tracé est schématique) ; `valeur` est la capacité en Tbit/s si elle est publiée, `annee` l'année de mise en service ;
- `port` et `demolition` : remplir `lon` et `lat` ; `valeur` en M EVP (ports) ou en nombre de navires démolis ;
- `canal` : `passage` est l'identifiant du point de passage dans `data/points.csv` (`SUE`, `PAN`) ; ses chiffres s'affichent quand on clique sur ce point ;
- `sources` et `explication` comme pour un flux.

# La version anglaise

Le site existe en français et en anglais (sélecteur en haut à droite, ou `?lang=en` dans l'adresse). Les textes de l'interface sont dans `app.js` (fonction `LG('français','English')`) et dans `index.html` (blocs `data-lang="fr"` / `data-lang="en"`). Les textes des données sont traduits dans `data/en/`, un fichier par fichier de `data/`, avec seulement l'identifiant et les colonnes de texte (par ex. `data/en/flux.csv` : `id,methode,mode,explication`). Quand vous ajoutez un flux, une source ou un produit, ajoutez aussi sa ligne anglaise ; sinon le texte français s'affiche dans la version anglaise, et `scripts/valider.py` le signale. Les noms de pays anglais viennent du navigateur (codes ISO de `data/pays.csv`).
