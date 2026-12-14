"""Télécharge les années passées (2015 à 2023 par défaut) et écrit data/historique/, pour le curseur d'années de « Mon pays ».

Usage : python3 scripts/maj_historique.py --source eurostat [--de 2015] [--a 2023] [--pays FR,DE]
        COMTRADE_KEY=... python3 scripts/maj_historique.py --source comtrade [--de 2015] [--a 2023] [--pays USA,CHN] [--max-appels 300]

data/pays/ garde l'année la plus récente (scripts/maj_pays.py et scripts/maj_monde.py). Ce script écrit, pour chaque pays :
- data/historique/<ISO3>.csv : mêmes colonnes que data/pays/<ISO3>.csv, une série de lignes par année ;
- data/historique/index.csv : une ligne par pays et par année (totaux importés et exportés, dépendance énergétique).

Mêmes sources et même méthode que l'année récente : Eurostat (Comext + énergie par pays d'origine) pour les 27 pays de l'UE,
UN Comtrade pour les autres (valeurs en dollars converties en euros au cours moyen BCE de chaque année). Les euros ne sont
pas corrigés de l'inflation : comparer les parts (%) d'une année à l'autre est plus sûr que comparer les montants.

Reprise : un pays dont le fichier contient déjà toutes les années demandées est sauté (sauf --forcer). Si la limite
d'appels Comtrade est atteinte, relancer le lendemain : le script reprend où il s'était arrêté.
"""
import argparse, csv, os, sys, time, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import maj_pays as eu  # noqa: E402
import maj_monde as mo  # noqa: E402

D = eu.D
H = D / "historique"
COLS = ["produit", "sens", "partenaire", "valeur", "unite", "tonnes", "annee", "source"]
ICOLS = ["pays", "annee", "import_total_meur", "export_total_meur", "dependance_energetique"]
# dollars pour un euro, moyenne annuelle des cours de référence de la BCE (complète maj_monde.USD_PAR_EUR)
mo.USD_PAR_EUR.update({"2015": 1.1095, "2016": 1.1069, "2017": 1.1297, "2018": 1.1810, "2019": 1.1195, "2020": 1.1422})


def annees_presentes(iso):
    f = H / f"{iso}.csv"
    if not f.exists():
        return set()
    return {r["annee"] for r in csv.DictReader(open(f, encoding="utf-8"))}


def ecrire_pays(iso, lignes):
    """Remplace dans data/historique/<iso>.csv les années présentes dans `lignes`, garde les autres."""
    H.mkdir(exist_ok=True)
    f = H / f"{iso}.csv"
    neuves = {str(l[6]) for l in lignes}
    anciennes = [list(r.values()) for r in csv.DictReader(open(f, encoding="utf-8")) if r["annee"] not in neuves] if f.exists() else []
    tout = sorted(anciennes + [[str(x) for x in l] for l in lignes], key=lambda l: l[6])  # tri stable par année
    with open(f, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\r\n")
        w.writerow(COLS)
        w.writerows(tout)


def maj_index(nouvelles):
    """nouvelles : {(iso, annee): [iso, annee, imp, exp, dep]}"""
    f = H / "index.csv"
    rows = {(r["pays"], r["annee"]): [r[c] for c in ICOLS] for r in csv.DictReader(open(f, encoding="utf-8"))} if f.exists() else {}
    rows.update(nouvelles)
    with open(f, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\r\n")
        w.writerow(ICOLS)
        w.writerows(rows[k] for k in sorted(rows))


def eurostat(annees, pays, forcer):
    i3 = eu.iso2_vers_iso3()
    biens = [b["code"] for b in csv.DictReader(open(D / "biens.csv", encoding="utf-8"))]
    temps = "&".join("time=" + a for a in annees)
    for rep in pays:
        iso = i3[eu.ALIAS.get(rep, rep)]
        if not forcer and set(annees) <= annees_presentes(iso):
            print(f"{iso} : déjà à jour", file=sys.stderr)
            continue
        print(f"{rep} → {iso}", file=sys.stderr)
        lignes, index = [], {}
        geo = {"GR": "EL"}.get(rep, rep)
        # énergie par pays d'origine et dépendance énergétique : un appel par jeu pour toutes les années
        energie = []
        for code, jeu, siec, unite, u, k in eu.ENERGIE:
            try:
                energie.append((code, jeu, u, k) + eu.cellules(eu.lire_json(
                    f"{eu.API}dissemination/statistics/1.0/data/{jeu}?geo={geo}&{temps}&siec={siec}&unit={unite}")))
            except Exception as e:
                print(f"  {jeu} indisponible : {e}", file=sys.stderr)
        try:
            dep_val, dep_idx = eu.cellules(eu.lire_json(f"{eu.API}dissemination/statistics/1.0/data/nrg_ind_id?geo={geo}&{temps}&siec=TOTAL&unit=PC"))
        except Exception as e:
            print(f"  nrg_ind_id indisponible : {e}", file=sys.stderr)
            dep_val = dep_idx = None
        for an in annees:
            url = (f"{eu.API}comext/dissemination/statistics/1.0/data/DS-045409?reporter={rep}&flow=1&flow=2&freq=A"
                   f"&time={an}&indicators=VALUE_IN_EUROS&indicators=QUANTITY_IN_100KG&product=TOTAL&"
                   + "&".join("product=" + b for b in biens))
            try:
                val, idx = eu.cellules(eu.lire_json(url))
            except Exception as e:
                print(f"  {an} : Comext indisponible ({e})", file=sys.stderr)
                continue
            totaux = {}
            for code in biens + ["TOTAL"]:
                if code not in idx["product"]:
                    continue
                for flow, sens in (("1", "import"), ("2", "export")):
                    f = dict(product=code, flow=flow)
                    e_ = lambda p: val(partner=p, indicators="VALUE_IN_EUROS", **f)
                    t = lambda p: val(partner=p, indicators="QUANTITY_IN_100KG", **f) / 10
                    if code == "TOTAL":
                        totaux[sens] = e_("WORLD") / 1e6
                        continue
                    if e_("WORLD") <= 0:
                        continue
                    lignes.append([code, sens, "MONDE", round(e_("WORLD") / 1e6, 2), "M€", round(t("WORLD")), an, "comext"])
                    lignes.append([code, sens, "HORS_UE", round(e_("EXT_EU27_2020") / 1e6, 2), "M€", round(t("EXT_EU27_2020")), an, "comext"])
                    gardes = 0
                    for p2, brut, v in eu.partenaires_tries(lambda partner, **k: val(partner=partner, indicators="VALUE_IN_EUROS", **k), idx, "partner", **f):
                        if p2 not in i3:
                            continue
                        if round(v / 1e6, 2) == 0:
                            break
                        lignes.append([code, sens, i3[p2], round(v / 1e6, 2), "M€", round(t(brut)), an, "comext"])
                        gardes += 1
                        if gardes == eu.NB_PARTENAIRES:
                            break
            for code, jeu, u, k, v2, ix2 in energie:
                if an not in ix2.get("time", {}):
                    continue
                tot = v2(partner="TOTAL", time=an)
                if tot <= 0:
                    continue
                lignes.append([code, "origine", "MONDE", round(tot * k, 1), u, "", an, eu.SOURCE_ENERGIE[jeu]])
                gardes = 0
                for p2, brut, v in eu.partenaires_tries(lambda partner, **kk: v2(partner=partner, time=an), ix2, "partner"):
                    if p2 not in i3:
                        continue
                    lignes.append([code, "origine", i3[p2], round(v * k, 1), u, "", an, eu.SOURCE_ENERGIE[jeu]])
                    gardes += 1
                    if gardes == 8:
                        break
            dep = ""
            if dep_val and an in dep_idx.get("time", {}):
                dep = round(dep_val(time=an), 1) or ""
            index[(iso, an)] = [iso, an, round(totaux.get("import", 0)), round(totaux.get("export", 0)), dep]
            time.sleep(0.5)
        if lignes:
            ecrire_pays(iso, lignes)
            maj_index(index)
            print(f"  {len(index)} années, {len(lignes)} lignes", file=sys.stderr)


def comtrade(annees, pays, forcer, max_appels):
    cle = os.environ.get("COMTRADE_KEY", "").strip()
    if not cle:
        sys.exit("Variable COMTRADE_KEY absente : ajouter la clé dans Settings > Secrets and variables > Actions.")
    connus = {p["iso3"] for p in csv.DictReader(open(D / "pays.csv", encoding="utf-8"))}
    biens = [b["code"] for b in csv.DictReader(open(D / "biens.csv", encoding="utf-8"))]
    declarants = mo.codes_declarants()
    voulus = pays or sorted(connus - mo.UE)
    voulus = [p for p in voulus if p in declarants and p in connus]
    print(f"{len(voulus)} pays à interroger, années {annees[0]} à {annees[-1]}", file=sys.stderr)
    appels = 0

    def demander(iso, periodes):
        """Toutes les lignes d'un pays pour ces années ; coupe la période en deux si la réponse dépasse 100 000 lignes."""
        nonlocal appels
        if appels >= max_appels:
            raise RuntimeError("limite")
        q = urllib.parse.urlencode({
            "reporterCode": declarants[iso], "period": ",".join(periodes), "flowCode": "M,X", "cmdCode": ",".join(["TOTAL"] + biens),
            "partner2Code": 0, "customsCode": "C00", "motCode": 0, "includeDesc": "true",
        })
        appels += 1
        try:
            donnees = mo.lire_json(f"{mo.API}?{q}", cle).get("data") or []
        finally:
            time.sleep(mo.PAUSE)
        if len(donnees) >= 100000 and len(periodes) > 1:
            m = len(periodes) // 2
            print(f"  {iso} : réponse tronquée, découpage {periodes[0]}-{periodes[m - 1]} / {periodes[m]}-{periodes[-1]}", file=sys.stderr)
            return demander(iso, periodes[:m]) + demander(iso, periodes[m:])
        return donnees

    for iso in voulus:
        manque = [a for a in annees if forcer or a not in annees_presentes(iso)]
        if not manque:
            continue
        try:
            donnees = demander(iso, manque)
        except RuntimeError:
            print(f"Limite de {max_appels} appels atteinte : relancer demain pour les pays restants.", file=sys.stderr)
            break
        except Exception as e:
            print(f"{iso} : échec ({e})", file=sys.stderr)
            continue
        lignes, index = [], {}
        for an in manque:
            r = mo.traiter(iso, [x for x in donnees if str(x.get("period")) == an], biens, connus)
            if not r:
                continue
            _, l, imp, exp = r
            lignes += l
            index[(iso, an)] = [iso, an, imp, exp, ""]
        if lignes:
            ecrire_pays(iso, lignes)
            maj_index(index)
        print(f"{iso} : {len(index)} années sur {len(manque)} ({appels} appels)", file=sys.stderr)
    print(f"{appels} appels Comtrade", file=sys.stderr)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", choices=["eurostat", "comtrade"], required=True)
    ap.add_argument("--de", default="2015")
    ap.add_argument("--a", default="2023")
    ap.add_argument("--pays", default="", help="Eurostat : codes à deux lettres ; Comtrade : ISO3. Vide = tous")
    ap.add_argument("--max-appels", type=int, default=300)
    ap.add_argument("--forcer", action="store_true", help="retélécharger même les années déjà présentes")
    a = ap.parse_args()
    annees = [str(y) for y in range(int(a.de), int(a.a) + 1)]
    pays = [p.strip().upper() for p in a.pays.split(",") if p.strip()]
    if a.source == "eurostat":
        eurostat(annees, pays or eu.UE, a.forcer)
    else:
        comtrade(annees, pays, a.forcer, a.max_appels)


if __name__ == "__main__":
    main()
