"""Télécharge le fret routier international entre pays européens depuis Eurostat et écrit data/routes.csv.

Usage : python3 scripts/maj_routes.py [--annee 2024] [--seuil 300]

Source (API publique d'Eurostat, sans clé) : road_go_ia_rc, « International road freight transport of
reporting country, by country of loading and unloading (t, tkm) ». Chaque pays déclarant (UE, Norvège,
Suisse, Liechtenstein) enquête sur SES camions, où qu'ils roulent : pour une paire de pays (chargement ->
déchargement), on additionne donc les tonnes déclarées par tous les pays, ce qui compte aussi les camions
d'un pays tiers (« transport croisé ») sans double compte. Ne sont pas couverts : les camions immatriculés
hors de ces pays (Turquie, Ukraine, Biélorussie, Royaume-Uni depuis 2021…), et les valeurs confidentielles.

Le script ne dépend que de la bibliothèque standard. Il tourne dans GitHub Actions (workflow
« Mettre à jour le réseau routier »), car l'API Eurostat n'est pas joignable depuis tous les environnements.
"""
import argparse, csv, json, sys, time, urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
D = RACINE / "data"
API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
ALIAS = {"EL": "GR", "UK": "GB", "XS": "RS", "XK": "XK"}


def lire_json(url, essais=4):
    for i in range(essais):
        try:
            with urllib.request.urlopen(url, timeout=300) as r:
                return json.load(r)
        except Exception as e:
            if i == essais - 1:
                raise
            print(f"  nouvel essai ({e})", file=sys.stderr)
            time.sleep(5 * (i + 1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--annee", default="2024")
    ap.add_argument("--seuil", type=float, default=100, help="en milliers de tonnes : paires plus petites ignorées")
    a = ap.parse_args()
    iso2 = {p["iso2"]: p["iso3"] for p in csv.DictReader(open(D / "pays.csv", encoding="utf-8"))}

    j = None
    for an in (a.annee, str(int(a.annee) - 1)):
        url = f"{API}road_go_ia_rc?format=JSON&lang=EN&unit=THS_T&time={an}"
        print("GET", url)
        try:
            j = lire_json(url)
        except Exception as e:
            print("  échec :", e)
            continue
        if j.get("value"):
            annee = an
            break
    if not j or not j.get("value"):
        sys.exit("Aucune donnée reçue")

    ids, taille = j["id"], j["size"]
    print("dimensions :", list(zip(ids, taille)))
    for k in ids:
        cat = j["dimension"][k]["category"]
        print(f"  {k}: {list(cat['index'])[:60]}")
    # dimensions des pays de chargement et de déchargement
    dl = next(k for k in ids if "load" in k.lower() and "unl" not in k.lower())
    du = next(k for k in ids if "unl" in k.lower())
    fixe = {}
    for k in ids:
        if k in (dl, du, "geo"):
            continue
        cats = list(j["dimension"][k]["category"]["index"])
        if len(cats) > 1:
            fixe[k] = "TOTAL" if "TOTAL" in cats else cats[0]
            print(f"  {k} fixé à {fixe[k]} (parmi {cats})")
    index = {k: j["dimension"][k]["category"]["index"] for k in ids}
    inv = {k: {v: c for c, v in index[k].items()} for k in ids}
    valeurs = j["value"]
    somme, declarants = {}, {}
    for n, v in valeurs.items():
        n = int(n)
        coord = {}
        for k, s in reversed(list(zip(ids, taille))):
            coord[k] = inv[k][n % s]
            n //= s
        if any(coord[k] != c for k, c in fixe.items()):
            continue
        g, o, d = coord.get("geo", ""), coord[dl], coord[du]
        if len(g) != 2 or len(o) != 2 or len(d) != 2 or o == d or v is None:
            continue  # agrégats (EU27_2020, TOTAL…) et national
        o, d = iso2.get(ALIAS.get(o, o)), iso2.get(ALIAS.get(d, d))
        if not o or not d:
            continue
        somme[(o, d)] = somme.get((o, d), 0) + v
        declarants.setdefault((o, d), set()).add(g)

    lignes = sorted(((o, d, v) for (o, d), v in somme.items() if v >= a.seuil), key=lambda x: -x[2])
    print(f"{len(somme)} paires, {len(lignes)} au-dessus de {a.seuil} kt ; total {sum(somme.values())/1000:.0f} Mt")
    for o, d, v in lignes[:25]:
        print(f"  {o} -> {d} : {v/1000:.1f} Mt ({len(declarants[(o, d)])} pays déclarants)")
    with open(D / "routes.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\r\n")
        w.writerow(["origine", "destination", "kt", "annee", "source"])
        for o, d, v in lignes:
            w.writerow([o, d, round(v), annee, "roadGoIaRc"])


if __name__ == "__main__":
    main()
