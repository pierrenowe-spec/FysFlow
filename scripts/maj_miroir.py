"""Reconstitue le commerce des pays qui ne déclarent pas à l'ONU, à partir de ce que déclarent leurs partenaires.

Usage : COMTRADE_KEY=... python3 scripts/maj_miroir.py [--annee 2024] [--pays RUS,VEN] [--max-appels 150]

Une cinquantaine de pays (Russie, Venezuela, Syrie, Corée du Nord, Cuba…) ne publient plus leur commerce dans
UN Comtrade. Mais leurs partenaires, eux, déclarent ce qu'ils leur achètent et leur vendent : ce sont les
« données miroir ». Pour un pays X :
  - ce que X exporte vers la Chine = ce que la Chine déclare importer de X ;
  - ce que X importe de Turquie   = ce que la Turquie déclare exporter vers X.
On additionne tous les pays déclarants pour obtenir le total mondial de X.

Ce sont des ESTIMATIONS, plus fragiles que les déclarations directes :
  - le commerce avec d'autres pays qui ne déclarent pas (Russie-Bélarus, Russie-Iran…) est invisible ;
  - un importateur compte le prix rendu chez lui (fret et assurance compris), un peu plus que le prix au départ ;
  - si un partenaire n'a pas encore publié l'année voulue, on prend son année précédente ;
  - la marchandise passée par un pays tiers peut être attribuée à ce pays tiers.
Les fichiers écrits portent la source « comtradeMiroir » et la mention « miroir » dans data/pays/index.csv :
le site affiche alors un avertissement.

Seuls les pays sans déclaration propre sont traités (absents de data/pays/index.csv, ou déjà marqués « miroir »).
Si un pays se remet à déclarer, scripts/maj_monde.py remplace l'estimation par ses vrais chiffres.
UN appel Comtrade par pays (tous les déclarants, tous les produits, deux années), environ 80 en tout.
"""
import argparse, csv, os, sys, time, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from maj_monde import API, D, NB_PARTENAIRES, PAUSE, UE, USD_PAR_EUR, ecrire_index, lire_index, lire_json  # noqa: E402

PARTENAIRES = "https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json"
# Taïwan n'apparaît pas sous son nom dans Comtrade : l'ONU le compte comme « Autres pays d'Asie, n.d.a. » (code 490)
SPECIAUX = {"TWN": 490}
# déclarants dont « Other Asia, nes » n'est manifestement pas Taïwan : l'Iran y range ses ventes de pétrole
# à des acheteurs qu'il ne nomme pas (Taïwan n'achète pas de brut iranien)
EXCLUS = {"TWN": {"IRN"}}
SEUIL_MEUR = 20  # en dessous de 20 M€ d'échanges en tout, on n'écrit rien (îles inhabitées, bases…)


def champ(r, *noms):
    for n in noms:
        if r.get(n) not in (None, ""):
            return r[n]
    return None


def codes_partenaires():
    """ISO3 -> code Comtrade (M49) des partenaires encore existants."""
    out = dict(SPECIAUX)
    for r in lire_json(PARTENAIRES).get("results", []):
        iso = champ(r, "PartnerCodeIsoAlpha3", "partnerCodeIsoAlpha3")
        if not iso or champ(r, "isGroup") or champ(r, "entryExpiredDate"):
            continue
        out.setdefault(iso, champ(r, "PartnerCode", "partnerCode", "id"))
    return out


def traiter(iso, donnees, biens, connus, annee):
    """Lignes Comtrade (tous déclarants, partenaire = iso) -> (année, lignes CSV, import total, export total, part de l'année voulue)."""
    # chaque déclarant : sa déclaration la plus récente parmi les deux années demandées
    annee_de = {}
    for x in donnees:
        r, an = x.get("reporterISO"), str(x.get("period"))
        if x.get("primaryValue") and r in connus and r != iso and r not in EXCLUS.get(iso, ()):
            annee_de[r] = max(annee_de.get(r, an), an)
    t = {}  # (produit, sens vu depuis iso) -> {déclarant: [M€, kg]}
    for x in donnees:
        r, an = x.get("reporterISO"), str(x.get("period"))
        if annee_de.get(r) != an or x.get("flowCode") not in ("M", "X") or not x.get("primaryValue"):
            continue
        k = USD_PAR_EUR.get(an, USD_PAR_EUR["2024"]) * 1e6
        # le partenaire importe = iso exporte, et inversement
        sens = "export" if x["flowCode"] == "M" else "import"
        d = t.setdefault((x["cmdCode"], sens), {}).setdefault(r, [0.0, 0])
        d[0] += x["primaryValue"] / k
        d[1] += x.get("netWgt") or 0
    if not t:
        return None
    lignes = []
    for code in biens:
        for sens in ("import", "export"):
            d = t.get((code, sens))
            if not d:
                continue
            tot = sum(v for v, _ in d.values())
            kg = sum(w for _, w in d.values())
            if round(tot, 2) == 0:
                continue
            an_ligne = max(annee_de[r] for r in d)
            lignes.append([code, sens, "MONDE", round(tot, 2), "M€", round(kg / 1000) if kg else "", an_ligne, "comtradeMiroir"])
            for p, (v, w) in sorted(d.items(), key=lambda z: -z[1][0])[:NB_PARTENAIRES]:
                if round(v, 2) == 0:
                    break
                lignes.append([code, sens, p, round(v, 2), "M€", round(w / 1000) if w else "", annee_de[p], "comtradeMiroir"])
    tot = lambda s: sum(v for v, _ in t.get(("TOTAL", s), {}).values())
    # part des échanges qui vient de déclarations de l'année voulue (le reste : année précédente)
    vol = {r: 0.0 for r in annee_de}
    for s in ("import", "export"):
        for r, (v, _) in t.get(("TOTAL", s), {}).items():
            vol[r] += v
    somme = sum(vol.values()) or 1
    part = sum(v for r, v in vol.items() if annee_de[r] == annee) / somme
    an = annee if part >= 0.5 else str(int(annee) - 1)
    return an, lignes, round(tot("import")), round(tot("export")), part


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--annee", default="2024", help="année voulue ; l'année précédente sert de repli, déclarant par déclarant")
    ap.add_argument("--pays", default="", help="codes ISO3 séparés par des virgules (par défaut : tous les pays sans déclaration propre)")
    ap.add_argument("--max-appels", type=int, default=150, help="arrêt avant la limite quotidienne de 500 appels")
    a = ap.parse_args()
    cle = os.environ.get("COMTRADE_KEY", "").strip()
    if not cle:
        sys.exit("Variable COMTRADE_KEY absente : ajouter la clé dans Settings > Secrets and variables > Actions.")
    connus = {p["iso3"] for p in csv.DictReader(open(D / "pays.csv", encoding="utf-8"))}
    biens = [b["code"] for b in csv.DictReader(open(D / "biens.csv", encoding="utf-8"))]
    index = lire_index()
    sans_declaration = {p for p in connus - UE if p not in index or index[p].get("methode") == "miroir"}
    codes = codes_partenaires()
    voulus = [p.strip().upper() for p in a.pays.split(",") if p.strip()] or sorted(sans_declaration)
    ignores = [p for p in voulus if p not in sans_declaration]
    if ignores:
        print(f"Ignorés car ils déclarent eux-mêmes (voir maj_monde.py) : {', '.join(ignores)}", file=sys.stderr)
    voulus = [p for p in voulus if p in sans_declaration and p in codes]
    print(f"{len(voulus)} pays à reconstituer, {len(biens)} produits", file=sys.stderr)
    (D / "pays").mkdir(exist_ok=True)
    periodes = f"{a.annee},{int(a.annee) - 1}"
    appels = ecrits = 0
    for iso in voulus:
        if appels >= a.max_appels:
            print(f"Limite de {a.max_appels} appels atteinte : relancer demain pour les pays restants.", file=sys.stderr)
            break
        q = urllib.parse.urlencode({
            "partnerCode": codes[iso], "period": periodes, "flowCode": "M,X", "cmdCode": ",".join(["TOTAL"] + biens),
            "partner2Code": 0, "customsCode": "C00", "motCode": 0, "includeDesc": "true",
        })
        appels += 1
        try:
            rep = lire_json(f"{API}?{q}", cle)
        except Exception as e:
            print(f"{iso} : échec ({e})", file=sys.stderr)
            if "429" in str(e):
                print("Comtrade refuse de nouveaux appels (limite du jour atteinte ?) : relancer demain.", file=sys.stderr)
                break
            continue
        finally:
            time.sleep(PAUSE)
        donnees = rep.get("data") or []
        if len(donnees) >= 100000:
            print(f"{iso} : réponse tronquée à 100 000 lignes", file=sys.stderr)
        r = traiter(iso, donnees, biens, connus, a.annee)
        if not r or r[2] + r[3] < SEUIL_MEUR:
            print(f"{iso} : trop peu d'échanges déclarés par ses partenaires, ignoré", file=sys.stderr)
            continue
        an, lignes, imp, exp, part = r
        with open(D / "pays" / f"{iso}.csv", "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh, lineterminator="\r\n")
            w.writerow(["produit", "sens", "partenaire", "valeur", "unite", "tonnes", "annee", "source"])
            w.writerows(lignes)
        index[iso] = {"pays": iso, "annee": an, "import_total_meur": imp, "export_total_meur": exp, "methode": "miroir"}
        ecrits += 1
        print(f"{iso} : {an} ({part:.0%} des échanges déclarés pour {a.annee}), {len(lignes)} lignes, "
              f"importe {imp} M€, exporte {exp} M€", file=sys.stderr)
    ecrire_index(index)
    print(f"{ecrits} pays reconstitués par données miroir en {appels} appels Comtrade", file=sys.stderr)


if __name__ == "__main__":
    main()
