"""Vérifie la cohérence des données de data/ (à lancer avant chaque commit : python3 scripts/valider.py)."""
import csv, json, re, sys
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "data"
lire = lambda n: list(csv.DictReader(open(D / n, encoding="utf-8")))
erreurs = []

produits = {p["id"] for p in lire("produits.csv")}
points = {p["id"]: p for p in lire("points.csv")}
sources = {s["id"]: s for s in lire("sources.csv")}
unites = {u["unite"]: u for u in lire("unites.csv")}
transports = {t["id"] for t in lire("transports.csv")}
QUALITES = {"publié", "converti", "estimé", "extrapolé"}
MESURES = {"tonnage", "valeur", "conteneurs", "puissance", "energie"}
CATEGORIES = {"energie", "metaux", "alimentation", "matieres", "manufactures", "dechets"}

for p in lire("produits.csv"):
    if p["categorie"] not in CATEGORIES: erreurs.append(f"produits.csv {p['id']}: catégorie doit être l'une de {sorted(CATEGORIES)}")
for uid, u in unites.items():
    if u["mesure"] not in MESURES: erreurs.append(f"unites.csv {uid}: mesure doit être l'une de {sorted(MESURES)}")
    try: assert float(u["facteur"]) > 0
    except Exception: erreurs.append(f"unites.csv {uid}: facteur non numérique ou nul")

for pid, p in points.items():
    try:
        lon, lat = float(p["lon"]), float(p["lat"])
        assert -180 <= lon <= 180 and -90 <= lat <= 90
    except Exception:
        erreurs.append(f"points.csv {pid}: coordonnées invalides")
for sid, s in sources.items():
    if not s["url"].startswith("https://"):
        erreurs.append(f"sources.csv {sid}: l'URL doit commencer par https://")

vus = set()
for f in lire("flux.csv"):
    i = f["id"]
    if i in vus: erreurs.append(f"flux.csv {i}: identifiant en double")
    vus.add(i)
    if not re.fullmatch(r"[a-z0-9-]+", i): erreurs.append(f"flux.csv {i}: id en minuscules, chiffres et tirets seulement")
    if f["produit"] not in produits: erreurs.append(f"flux.csv {i}: produit inconnu « {f['produit']} »")
    if f["unite"] not in unites: erreurs.append(f"flux.csv {i}: unité inconnue « {f['unite']} »")
    modes = f["transport"].split()
    if not modes: erreurs.append(f"flux.csv {i}: au moins un mode de transport est obligatoire")
    for k in modes:
        if k not in transports: erreurs.append(f"flux.csv {i}: mode de transport inconnu « {k} » (voir transports.csv)")
    if f["qualite"] not in QUALITES: erreurs.append(f"flux.csv {i}: qualité doit être l'une de {sorted(QUALITES)}")
    if f["qualite"] != "publié" and not f["methode"].strip(): erreurs.append(f"flux.csv {i}: un chiffre {f['qualite']} doit expliquer sa méthode")
    try: assert float(f["valeur"]) > 0
    except Exception: erreurs.append(f"flux.csv {i}: valeur non numérique ou nulle")
    route = f["route"].split()
    if len(route) < 2: erreurs.append(f"flux.csv {i}: la route doit avoir au moins 2 points")
    for k in route:
        if k not in points: erreurs.append(f"flux.csv {i}: point de route inconnu « {k} »")
    srcs = f["sources"].split()
    if not srcs: erreurs.append(f"flux.csv {i}: au moins une source est obligatoire")
    for k in srcs:
        if k not in sources: erreurs.append(f"flux.csv {i}: source inconnue « {k} »")
    if len(f["explication"].strip()) < 40: erreurs.append(f"flux.csv {i}: explication trop courte")

# Infrastructures : câbles (tracé lon/lat), ports et chantiers (lon, lat), canaux (point de passage de points.csv)
TYPES = {"cable", "port", "canal", "demolition"}
nb_inf = 0
if (D / "infrastructures.csv").exists():
    vus_inf = set()
    for x in lire("infrastructures.csv"):
        nb_inf += 1
        i = x["id"]
        if i in vus_inf: erreurs.append(f"infrastructures.csv {i}: identifiant en double")
        vus_inf.add(i)
        if x["type"] not in TYPES: erreurs.append(f"infrastructures.csv {i}: type doit être l'un de {sorted(TYPES)}"); continue
        if x["type"] == "cable":
            try:
                pts = [tuple(map(float, t.split("/"))) for t in x["trace"].split()]
                assert len(pts) >= 2 and all(-180 <= a <= 180 and -90 <= b <= 90 for a, b in pts)
            except Exception: erreurs.append(f"infrastructures.csv {i}: tracé invalide (au moins 2 points « lon/lat » séparés par des espaces)")
        elif x["type"] == "canal":
            if points.get(x["passage"], {}).get("point_de_passage") != "oui": erreurs.append(f"infrastructures.csv {i}: passage doit être un point de passage de points.csv")
        else:
            try: assert -180 <= float(x["lon"]) <= 180 and -90 <= float(x["lat"]) <= 90
            except Exception: erreurs.append(f"infrastructures.csv {i}: coordonnées invalides")
        if x["valeur"]:
            try: float(x["valeur"])
            except Exception: erreurs.append(f"infrastructures.csv {i}: valeur non numérique")
            if not x["unite"]: erreurs.append(f"infrastructures.csv {i}: unité manquante")
        srcs = x["sources"].split()
        if not srcs: erreurs.append(f"infrastructures.csv {i}: au moins une source est obligatoire")
        for k in srcs:
            if k not in sources: erreurs.append(f"infrastructures.csv {i}: source inconnue « {k} »")
        if len(x["explication"].strip()) < 40: erreurs.append(f"infrastructures.csv {i}: explication trop courte")

monde = json.load(open(D / "monde.json", encoding="utf-8"))

# Mon pays : pays, produits suivis, zones de flux.csv, données par pays (data/pays/)
pays = {p["iso3"]: p for p in lire("pays.csv")}
GROUPES = {"energie", "alimentation", "metaux", "industrie"}
biens = {b["code"]: b for b in lire("biens.csv")}
for c, b in biens.items():
    if b["groupe"] not in GROUPES: erreurs.append(f"biens.csv {c}: groupe doit être l'un de {sorted(GROUPES)}")
    # couleur sur la carte « Mon pays » : celle d'un produit de produits.csv, sinon couleur_clair/couleur_sombre
    if b.get("produit"):
        if b["produit"] not in produits: erreurs.append(f"biens.csv {c}: produit inconnu « {b['produit']} » (voir produits.csv)")
    elif not (re.fullmatch(r"#[0-9a-fA-F]{6}", b.get("couleur_clair") or "") and re.fullmatch(r"#[0-9a-fA-F]{6}", b.get("couleur_sombre") or "")):
        erreurs.append(f"biens.csv {c}: donner un produit (produits.csv) ou couleur_clair et couleur_sombre (#rrggbb)")
zones = {z["nom"]: z["pays"].split() for z in lire("zones.csv")}
for nom, l in zones.items():
    for i in l:
        if i not in pays: erreurs.append(f"zones.csv « {nom} »: pays inconnu {i}")
for f in lire("flux.csv"):
    for col in ("origine", "destination"):
        if f[col] not in zones: erreurs.append(f"flux.csv {f['id']}: {col} « {f[col]} » absente de zones.csv (indiquer les pays concernés)")
nb_pays = 0
if (D / "pays" / "index.csv").exists():
    for r in lire("pays/index.csv"):
        nb_pays += 1
        iso = r["pays"]
        if iso not in pays: erreurs.append(f"pays/index.csv: pays inconnu {iso}"); continue
        if not (D / "pays" / f"{iso}.csv").exists(): erreurs.append(f"pays/{iso}.csv manquant"); continue
        for n, x in enumerate(lire(f"pays/{iso}.csv"), 2):
            if x["produit"] not in biens: erreurs.append(f"pays/{iso}.csv ligne {n}: produit inconnu {x['produit']}")
            if x["sens"] not in ("import", "export", "origine"): erreurs.append(f"pays/{iso}.csv ligne {n}: sens inconnu {x['sens']}")
            if x["partenaire"] not in pays and x["partenaire"] not in ("MONDE", "HORS_UE"): erreurs.append(f"pays/{iso}.csv ligne {n}: partenaire inconnu {x['partenaire']}")
            if x["source"] not in sources: erreurs.append(f"pays/{iso}.csv ligne {n}: source inconnue {x['source']}")
# années passées (data/historique/, écrit par scripts/maj_historique.py) : même format, une ligne d'index par pays et par année
nb_hist = 0
if (D / "historique" / "index.csv").exists():
    for iso in sorted({r["pays"] for r in lire("historique/index.csv")}):
        if iso not in pays: erreurs.append(f"historique/index.csv: pays inconnu {iso}"); continue
        if not (D / "historique" / f"{iso}.csv").exists(): erreurs.append(f"historique/{iso}.csv manquant"); continue
        nb_hist += 1
        for n, x in enumerate(lire(f"historique/{iso}.csv"), 2):
            if x["produit"] not in biens: erreurs.append(f"historique/{iso}.csv ligne {n}: produit inconnu {x['produit']}")
            if x["sens"] not in ("import", "export", "origine"): erreurs.append(f"historique/{iso}.csv ligne {n}: sens inconnu {x['sens']}")
            if x["partenaire"] not in pays and x["partenaire"] not in ("MONDE", "HORS_UE"): erreurs.append(f"historique/{iso}.csv ligne {n}: partenaire inconnu {x['partenaire']}")
            if x["source"] not in sources: erreurs.append(f"historique/{iso}.csv ligne {n}: source inconnue {x['source']}")
            if not re.fullmatch(r"(19|20)\d\d", x["annee"]): erreurs.append(f"historique/{iso}.csv ligne {n}: année invalide {x['annee']}")

# réseau routier (data/routes.csv, écrit par scripts/maj_routes.py) et ses centres routiers
centres = {c["iso3"]: c for c in lire("centres_routiers.csv")}
for i, c in centres.items():
    if i not in pays: erreurs.append(f"centres_routiers.csv: pays inconnu {i}")
    try: assert -180 <= float(c["lon"]) <= 180 and -90 <= float(c["lat"]) <= 90
    except Exception: erreurs.append(f"centres_routiers.csv {i}: coordonnées invalides")
nb_routes = 0
if (D / "routes.csv").exists():
    for n, r in enumerate(lire("routes.csv"), 2):
        nb_routes += 1
        for col in ("origine", "destination"):
            if r[col] not in centres: erreurs.append(f"routes.csv ligne {n}: {r[col]} sans centre routier (ajouter une ligne à centres_routiers.csv)")
        if r["source"] not in sources: erreurs.append(f"routes.csv ligne {n}: source inconnue {r['source']}")
        try: assert float(r["kt"]) > 0
        except Exception: erreurs.append(f"routes.csv ligne {n}: kt non numérique ou nul")

# version anglaise (data/en/) : chaque ligne doit correspondre à un identifiant existant ; ce qui manque s'affiche en français
EN = D / "en"
manque_en = []
if EN.exists():
    infra_unites = {x["unite"] for x in lire("infrastructures.csv")} if (D / "infrastructures.csv").exists() else set()
    for nom, cle, ref in [("produits.csv", "id", produits), ("transports.csv", "id", transports), ("points.csv", "id", points),
                          ("sources.csv", "id", sources), ("unites.csv", "unite", set(unites) | infra_unites), ("flux.csv", "id", vus),
                          ("zones.csv", "nom", zones), ("infrastructures.csv", "id", {x["id"] for x in lire("infrastructures.csv")}),
                          ("biens.csv", "code", biens), ("centres_routiers.csv", "iso3", centres)]:
        if not (EN / nom).exists(): continue
        lignes = list(csv.DictReader(open(EN / nom, encoding="utf-8")))
        for x in lignes:
            if x.get(cle) not in ref: erreurs.append(f"en/{nom}: identifiant inconnu « {x.get(cle)} »")
            if None in x: erreurs.append(f"en/{nom} {x.get(cle)}: trop de colonnes (guillemets manquants ?)")
        if nom in ("flux.csv", "sources.csv", "produits.csv", "zones.csv"):
            faits = {x[cle] for x in lignes}
            manque_en += [f"{nom} {i}" for i in sorted(ref) if i not in faits]
if manque_en:
    print(f"À traduire dans data/en/ (affiché en français en attendant) : {', '.join(manque_en)}")

if erreurs:
    print("\n".join(erreurs)); print(f"\n{len(erreurs)} erreur(s)."); sys.exit(1)
print(f"OK : {len(vus)} flux, {nb_inf} infrastructures, {len(points)} points, {len(sources)} sources, {nb_pays} pays détaillés ({nb_hist} avec les années passées), {nb_routes} liaisons routières.")
