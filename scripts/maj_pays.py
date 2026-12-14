"""Télécharge les échanges par pays depuis Eurostat et écrit data/pays/*.csv.

Usage : python3 scripts/maj_pays.py [--annee 2024] [--annee-energie 2024]

Sources (API publique d'Eurostat, sans clé) :
- Comext DS-045409 : commerce de chaque pays de l'UE par produit (data/biens.csv) et par partenaire, en euros et en tonnes ;
- nrg_ti_oil, nrg_ti_gas, nrg_ti_sff : importations de pétrole brut, de gaz et de charbon par pays d'ORIGINE
  (Comext attribue souvent ces produits au pays de l'UE où ils ont été dédouanés, comme les Pays-Bas pour Rotterdam) ;
- nrg_ind_id : taux de dépendance énergétique (part de l'énergie consommée qui est importée).

Le script ne dépend que de la bibliothèque standard. Il tourne dans GitHub Actions (workflow « Mettre à jour les
données par pays »), car l'API Eurostat n'est pas joignable depuis tous les environnements.
"""
import argparse, csv, json, sys, time, urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
D = RACINE / "data"
API = "https://ec.europa.eu/eurostat/api/"
UE = "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split()
# codes Eurostat qui ne sont pas des codes ISO 3166 alpha-2
ALIAS = {"EL": "GR", "UK": "GB", "XS": "RS", "XK": "XK"}
NB_PARTENAIRES = 6  # partenaires gardés par produit et par sens (les plus gros)
ENERGIE = [  # (produit HS, jeu Eurostat, filtre siec, unité Eurostat, unité écrite, facteur)
    ("2709", "nrg_ti_oil", "O4100_TOT", "THS_T", "kt", 1),
    ("2711", "nrg_ti_gas", "G3000", "MIO_M3", "Mm3", 1),
    ("2701", "nrg_ti_sff", "C0100", "THS_T", "kt", 1),
]
SOURCE_ENERGIE = {"nrg_ti_oil": "nrgTiOil", "nrg_ti_gas": "nrgTiGas", "nrg_ti_sff": "nrgTiSff"}


def lire_json(url, essais=4):
    for i in range(essais):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return json.load(r)
        except Exception as e:  # réseau ou 5xx : on réessaie
            if i == essais - 1:
                raise
            print(f"  nouvel essai ({e})", file=sys.stderr)
            time.sleep(5 * (i + 1))


def cellules(j):
    """Parcourt un JSON-stat Eurostat : rend une fonction (dict dimension -> code) -> valeur."""
    ids, taille = j["id"], j["size"]
    index = {k: j["dimension"][k]["category"]["index"] for k in ids}
    valeurs = j.get("value", {})

    def val(**coord):
        n = 0
        for k, s in zip(ids, taille):
            c = coord.get(k)
            pos = index[k][c] if c is not None else 0
            n = n * s + pos
        v = valeurs.get(str(n)) if isinstance(valeurs, dict) else valeurs[n]
        return v or 0

    return val, index


def iso2_vers_iso3():
    return {p["iso2"]: p["iso3"] for p in csv.DictReader(open(D / "pays.csv", encoding="utf-8"))}


def partenaires_tries(val, index, dim, **fixe):
    """Partenaires-pays (codes à deux lettres), du plus gros au plus petit."""
    out = []
    for p in index[dim]:
        if len(p) != 2:
            continue  # agrégats : WORLD, EXT_EU27_2020, TOTAL…
        v = val(**{dim: p}, **fixe)
        if v > 0:
            out.append((ALIAS.get(p, p), p, v))
    return sorted(out, key=lambda x: -x[2])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--annee", default="2024")
    ap.add_argument("--annee-energie", default="2024")
    ap.add_argument("--pays", default=",".join(UE), help="codes Eurostat séparés par des virgules")
    a = ap.parse_args()
    i3 = iso2_vers_iso3()
    biens = [b["code"] for b in csv.DictReader(open(D / "biens.csv", encoding="utf-8"))]
    (D / "pays").mkdir(exist_ok=True)
    index_rows = []
    for rep in a.pays.split(","):
        iso = i3[ALIAS.get(rep, rep)]
        print(f"{rep} → {iso}", file=sys.stderr)
        lignes = []
        url = (f"{API}comext/dissemination/statistics/1.0/data/DS-045409?reporter={rep}&flow=1&flow=2&freq=A"
               f"&time={a.annee}&indicators=VALUE_IN_EUROS&indicators=QUANTITY_IN_100KG&product=TOTAL&"
               + "&".join("product=" + b for b in biens))
        val, idx = cellules(lire_json(url))
        totaux = {}
        for code in biens + ["TOTAL"]:
            if code not in idx["product"]:
                print(f"  produit absent : {code}", file=sys.stderr)
                continue
            for flow, sens in (("1", "import"), ("2", "export")):
                f = dict(product=code, flow=flow)
                eur = lambda p: val(partner=p, indicators="VALUE_IN_EUROS", **f)
                t = lambda p: val(partner=p, indicators="QUANTITY_IN_100KG", **f) / 10
                if code == "TOTAL":
                    totaux[sens] = eur("WORLD") / 1e6
                    continue
                if eur("WORLD") <= 0:
                    continue
                lignes.append([code, sens, "MONDE", round(eur("WORLD") / 1e6, 2), "M€", round(t("WORLD")), a.annee, "comext"])
                lignes.append([code, sens, "HORS_UE", round(eur("EXT_EU27_2020") / 1e6, 2), "M€", round(t("EXT_EU27_2020")), a.annee, "comext"])
                gardes = 0
                for p2, brut, v in partenaires_tries(lambda partner, **k: val(partner=partner, indicators="VALUE_IN_EUROS", **k), idx, "partner", **f):
                    if p2 not in i3:
                        continue  # zones confidentielles ou non attribuées (QS, QV…)
                    if round(v / 1e6, 2) == 0:
                        break  # triés : le reste est nul aussi
                    lignes.append([code, sens, i3[p2], round(v / 1e6, 2), "M€", round(t(brut)), a.annee, "comext"])
                    gardes += 1
                    if gardes == NB_PARTENAIRES:
                        break
        # énergie par pays d'origine
        geo = {"GR": "EL"}.get(rep, rep)
        for code, jeu, siec, unite, u, k in ENERGIE:
            url = f"{API}dissemination/statistics/1.0/data/{jeu}?geo={geo}&time={a.annee_energie}&siec={siec}&unit={unite}"
            try:
                v2, ix2 = cellules(lire_json(url))
            except Exception as e:
                print(f"  {jeu} indisponible : {e}", file=sys.stderr)
                continue
            tot = v2(partner="TOTAL")
            if tot <= 0:
                continue
            lignes.append([code, "origine", "MONDE", round(tot * k, 1), u, "", a.annee_energie, SOURCE_ENERGIE[jeu]])
            gardes = 0
            for p2, brut, v in partenaires_tries(lambda partner, **kk: v2(partner=partner), ix2, "partner"):
                if p2 not in i3:
                    continue
                lignes.append([code, "origine", i3[p2], round(v * k, 1), u, "", a.annee_energie, SOURCE_ENERGIE[jeu]])
                gardes += 1
                if gardes == 8:
                    break
        dep = ""
        try:
            v3, _ = cellules(lire_json(f"{API}dissemination/statistics/1.0/data/nrg_ind_id?geo={geo}&time={a.annee_energie}&siec=TOTAL&unit=PC"))
            dep = round(v3(), 1)
        except Exception as e:
            print(f"  nrg_ind_id indisponible : {e}", file=sys.stderr)
        with open(D / "pays" / f"{iso}.csv", "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh, lineterminator="\r\n")
            w.writerow(["produit", "sens", "partenaire", "valeur", "unite", "tonnes", "annee", "source"])
            w.writerows(lignes)
        index_rows.append([iso, a.annee, round(totaux.get("import", 0)), round(totaux.get("export", 0)), dep, a.annee_energie, ""])
        time.sleep(0.5)
    COLS = ["pays", "annee", "import_total_meur", "export_total_meur", "dependance_energetique", "annee_energie", "methode"]
    # garde les pays écrits par scripts/maj_monde.py et maj_miroir.py (Comtrade, hors UE)
    f = D / "pays" / "index.csv"
    faits = {r[0] for r in index_rows}
    autres = [[r.get(c) or "" for c in COLS] for r in csv.DictReader(open(f, encoding="utf-8")) if r["pays"] not in faits] if f.exists() else []
    with open(f, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\r\n")
        w.writerow(COLS)
        w.writerows(sorted(index_rows + autres, key=lambda r: r[0]))
    print(f"{len(index_rows)} pays écrits dans data/pays/", file=sys.stderr)


if __name__ == "__main__":
    main()
