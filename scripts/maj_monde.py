"""Télécharge les échanges des pays hors UE depuis l'ONU (UN Comtrade) et écrit data/pays/*.csv.

Usage : COMTRADE_KEY=... python3 scripts/maj_monde.py [--annee 2024] [--pays USA,CHN] [--max-appels 300]

Complète scripts/maj_pays.py (Eurostat, 27 pays de l'UE) avec le même format de fichier, pour tous les autres
pays qui déclarent leur commerce à l'ONU. Les produits suivis sont ceux de data/biens.csv.

Économie d'appels (niveau gratuit de Comtrade : 500 appels par jour, 100 000 lignes par appel) :
UN SEUL appel par pays, qui demande d'un coup tous les produits, les deux sens, tous les partenaires et deux années
(l'année choisie et la précédente, pour les pays qui n'ont pas encore publié la plus récente). Environ 200 appels
en tout ; --max-appels arrête le script avant la limite (les pays restants gardent leurs anciennes données).

Les valeurs Comtrade sont en dollars : elles sont converties en euros au cours moyen annuel de la BCE, pour pouvoir
être comparées aux pays de l'UE. La clé d'API est lue dans la variable d'environnement COMTRADE_KEY (secret du dépôt
GitHub) : elle n'est jamais écrite dans un fichier. Le script tourne dans GitHub Actions (workflow « Mettre à jour
les données mondiales »), car l'API Comtrade n'est pas joignable depuis tous les environnements.
"""
import argparse, csv, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
D = RACINE / "data"
API = "https://comtradeapi.un.org/data/v1/get/C/A/HS"
REPORTERS = "https://comtradeapi.un.org/files/v1/app/reference/Reporters.json"
UE = set("AUT BEL BGR CYP CZE DEU DNK EST ESP FIN FRA GRC HRV HUN IRL ITA LTU LUX LVA MLT NLD POL PRT ROU SWE SVN SVK".split())
NB_PARTENAIRES = 6  # partenaires gardés par produit et par sens (les plus gros), comme pour l'UE
# dollars pour un euro, moyenne annuelle des cours de référence de la BCE
USD_PAR_EUR = {"2021": 1.1827, "2022": 1.0530, "2023": 1.0813, "2024": 1.0824, "2025": 1.1293}
PAUSE = 2.5  # secondes entre deux appels (le niveau gratuit refuse les rafales)


def lire_json(url, cle=None, essais=4):
    req = urllib.request.Request(url, headers={"Ocp-Apim-Subscription-Key": cle} if cle else {})
    for i in range(essais):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                sys.exit("Clé Comtrade refusée (401/403) : vérifier le secret COMTRADE_KEY et l'abonnement « comtrade - v1 ».")
            if i == essais - 1:
                raise
            attente = 60 if e.code == 429 else 10 * (i + 1)  # 429 = trop d'appels d'un coup
            print(f"  HTTP {e.code}, nouvel essai dans {attente} s", file=sys.stderr)
            time.sleep(attente)
        except Exception as e:  # réseau : on réessaie
            if i == essais - 1:
                raise
            print(f"  nouvel essai ({e})", file=sys.stderr)
            time.sleep(10 * (i + 1))


def codes_declarants():
    """ISO3 -> code Comtrade (M49) des pays déclarants encore existants."""
    out = {}
    for r in lire_json(REPORTERS).get("results", []):
        iso = r.get("reporterCodeIsoAlpha3")
        if not iso or r.get("isGroup") or r.get("entryExpiredDate"):
            continue
        out[iso] = r.get("reporterCode", r.get("id"))
    return out


def lire_index():
    f = D / "pays" / "index.csv"
    return {r["pays"]: r for r in csv.DictReader(open(f, encoding="utf-8"))} if f.exists() else {}


def ecrire_index(rows):
    cols = ["pays", "annee", "import_total_meur", "export_total_meur", "dependance_energetique", "annee_energie", "methode"]
    # methode : vide = déclaré par le pays lui-même ; « miroir » = reconstitué par scripts/maj_miroir.py
    with open(D / "pays" / "index.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\r\n")
        w.writerow(cols)
        for iso in sorted(rows):
            w.writerow([rows[iso].get(c, "") for c in cols])


def traiter(iso, donnees, biens, connus):
    """Lignes Comtrade d'un pays -> (année retenue, lignes du CSV, total importé, total exporté) ou None."""
    # année la plus récente pour laquelle le pays a déclaré ses importations totales
    annees = sorted({str(x["period"]) for x in donnees if x.get("cmdCode") == "TOTAL" and x.get("flowCode") == "M"
                     and str(x.get("partnerCode")) == "0" and x.get("primaryValue")}, reverse=True)
    if not annees:
        return None
    an = annees[0]
    k = USD_PAR_EUR.get(an, USD_PAR_EUR["2024"]) * 1e6  # dollars -> millions d'euros
    t = {}  # (produit, sens) -> {partenaire: (M€, tonnes)}
    for x in donnees:
        if str(x.get("period")) != an or x.get("flowCode") not in ("M", "X") or not x.get("primaryValue"):
            continue
        p = "MONDE" if str(x.get("partnerCode")) == "0" else x.get("partnerISO")
        if str(x.get("partnerCode")) == "490":
            p = "TWN"  # l'ONU compte Taïwan comme « Other Asia, nes » (code 490)
        if p != "MONDE" and (p not in connus or p == iso):
            continue  # zones non attribuées (« Other Asia, nes »…), soutes, réimportations
        kg = x.get("netWgt") or 0
        sens = "import" if x["flowCode"] == "M" else "export"
        t.setdefault((x["cmdCode"], sens), {})[p] = (x["primaryValue"] / k, round(kg / 1000) if kg else "")
    lignes = []
    for code in biens:
        for sens in ("import", "export"):
            d = t.get((code, sens))
            if not d or "MONDE" not in d:
                continue
            v, tn = d["MONDE"]
            lignes.append([code, sens, "MONDE", round(v, 2), "M€", tn, an, "comtrade"])
            for p, (v, tn) in sorted(((p, x) for p, x in d.items() if p != "MONDE"), key=lambda z: -z[1][0])[:NB_PARTENAIRES]:
                if round(v, 2) == 0:
                    break
                lignes.append([code, sens, p, round(v, 2), "M€", tn, an, "comtrade"])
    tot = lambda s: round(t.get(("TOTAL", s), {}).get("MONDE", (0, ""))[0])
    return an, lignes, tot("import"), tot("export")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--annee", default="2024", help="année voulue ; l'année précédente sert de repli")
    ap.add_argument("--pays", default="", help="codes ISO3 séparés par des virgules (par défaut : tous les pays hors UE)")
    ap.add_argument("--max-appels", type=int, default=300, help="arrêt avant la limite quotidienne de 500 appels")
    a = ap.parse_args()
    cle = os.environ.get("COMTRADE_KEY", "").strip()
    if not cle:
        sys.exit("Variable COMTRADE_KEY absente : ajouter la clé dans Settings > Secrets and variables > Actions.")
    connus = {p["iso3"] for p in csv.DictReader(open(D / "pays.csv", encoding="utf-8"))}
    biens = [b["code"] for b in csv.DictReader(open(D / "biens.csv", encoding="utf-8"))]
    declarants = codes_declarants()
    voulus = [p.strip().upper() for p in a.pays.split(",") if p.strip()] or sorted(connus - UE)
    voulus = [p for p in voulus if p in declarants and p in connus]
    print(f"{len(voulus)} pays à interroger, {len(biens)} produits", file=sys.stderr)
    (D / "pays").mkdir(exist_ok=True)
    index = lire_index()
    periodes = f"{a.annee},{int(a.annee) - 1}"
    appels = ecrits = 0
    for iso in voulus:
        if appels >= a.max_appels:
            print(f"Limite de {a.max_appels} appels atteinte : relancer demain pour les pays restants.", file=sys.stderr)
            break
        q = urllib.parse.urlencode({
            "reporterCode": declarants[iso], "period": periodes, "flowCode": "M,X", "cmdCode": ",".join(["TOTAL"] + biens),
            "partner2Code": 0, "customsCode": "C00", "motCode": 0, "includeDesc": "true",
        })
        appels += 1
        try:
            rep = lire_json(f"{API}?{q}", cle)
        except Exception as e:
            print(f"{iso} : échec ({e})", file=sys.stderr)
            continue
        finally:
            time.sleep(PAUSE)
        donnees = rep.get("data") or []
        if len(donnees) >= 100000:
            print(f"{iso} : réponse tronquée à 100 000 lignes", file=sys.stderr)
        r = traiter(iso, donnees, biens, connus)
        if not r:
            print(f"{iso} : rien de déclaré pour {periodes}", file=sys.stderr)
            continue
        an, lignes, imp, exp = r
        with open(D / "pays" / f"{iso}.csv", "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh, lineterminator="\r\n")
            w.writerow(["produit", "sens", "partenaire", "valeur", "unite", "tonnes", "annee", "source"])
            w.writerows(lignes)
        index[iso] = {"pays": iso, "annee": an, "import_total_meur": imp, "export_total_meur": exp}
        ecrits += 1
        print(f"{iso} : {an}, {len(lignes)} lignes", file=sys.stderr)
    ecrire_index(index)
    print(f"{ecrits} pays écrits dans data/pays/ en {appels} appels Comtrade", file=sys.stderr)


if __name__ == "__main__":
    main()
