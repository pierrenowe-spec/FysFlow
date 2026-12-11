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
MESURES = {"tonnage", "valeur", "conteneurs"}
CATEGORIES = {"matieres", "manufactures"}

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

json.load(open(D / "monde.json", encoding="utf-8"))

if erreurs:
    print("\n".join(erreurs)); print(f"\n{len(erreurs)} erreur(s)."); sys.exit(1)
print(f"OK : {len(vus)} flux, {len(points)} points, {len(sources)} sources.")
