#!/usr/bin/env python3
"""Cross-checks the data files against each other. Changes nothing.

ERROR   = two numbers that must agree do not. The run exits with 1.
WARNING = something to look at (a big year-on-year jump, a known gap, stale research).
Writes validation.md (not committed) when there is anything to report, so the workflow
can open an issue. Run by hand with:  python scripts/validate.py
"""
import datetime as dt
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
errors, warnings, passed = [], [], []

# Gaps we already know about. Shown as a warning with the reason, never as an error.
KNOWN = {"nit_gap": ("NIT seats listed vs official JoSAA total", 955, "NIT Srinagar is missing from the source table")}
JUMP = 0.20          # year-on-year change worth a look
STALE_DAYS = 120     # research older than this gets a reminder


def load(name):
    p = DATA / f"{name}.json"
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        errors.append(f"{name}.json cannot be read: {e}")
        return None


def eq(label, a, b):
    (passed if a == b else errors).append(label if a == b else f"{label}: {a:,} vs {b:,} (difference {a - b:+,})")


def num(x):
    return x if isinstance(x, (int, float)) else None


def main():
    D = {n: load(n) for n in ["exams", "stats", "states", "meta", "mbbs_states", "mbbs_places",
                              "josaa_institutes", "iiser", "cutoffs", "colleges", "careers"]}
    if any(v is None for v in D.values()):
        return finish()
    S, ST, MS, MP, J, I, C, M = (D[k] for k in ["stats", "states", "mbbs_states", "mbbs_places",
                                                "josaa_institutes", "iiser", "cutoffs", "meta"])

    # 1. MBBS by state: both snapshots add up to their published totals
    for k in ("ini", "lat"):
        eq(f"MBBS {k}: government seats add up", sum(r[k][0] for r in MS["rows"]), MS["totals"][k][0])
        eq(f"MBBS {k}: private seats add up", sum(r[k][1] for r in MS["rows"]), MS["totals"][k][1])
    # latest snapshot agrees with the national seat trend on the Statistics page
    r26 = [r for r in S["seats"]["mbbs"]["rows"] if r["y"] == "2026"]
    if r26 and num(r26[0].get("total")):
        tot = sum(MS["totals"]["lat"])
        d = abs(r26[0]["total"] - tot)
        if d:
            warnings.append(f"MBBS 2026 total in stats.json ({r26[0]['total']:,}) differs from the latest NMC snapshot ({tot:,}) by {d:,}. "
                            "They are different dates, so confirm which one the trend row should use.")
        else:
            passed.append("MBBS 2026 total: trend row equals latest snapshot")

    # 2. MBBS by district: every state adds up to the state table
    lat = {r["s"]: r["lat"] for r in MS["rows"]}
    for s, L in MP["states"].items():
        if s not in lat:
            errors.append(f"MBBS districts: '{s}' is not in mbbs_states.json (spelling?)")
            continue
        g, p = sum(x[1] for x in L), sum(x[2] for x in L)
        if [g, p] != lat[s]:
            errors.append(f"MBBS districts, {s}: {g:,} govt / {p:,} private vs state table {lat[s][0]:,} / {lat[s][1]:,}")
    missing = sorted(set(lat) - set(MP["states"]))
    (errors if missing else passed).append(f"MBBS districts cover every state ({len(MP['states'])})" if not missing
                                           else f"MBBS districts missing for: {', '.join(missing)}")
    nodist = sum(x[1] + x[2] for L in MP["states"].values() for x in L if x[0].startswith(("Not given", "District not")))
    allseats = sum(x[1] + x[2] for L in MP["states"].values() for x in L)
    warnings.append(f"MBBS districts: {nodist:,} of {allseats:,} seats ({100*nodist/allseats:.1f}%) have no district. "
                    "District names are mapped by hand and unverified.")

    # 3. JoSAA institutes
    T = J["totals"]
    eq("IIT institute rows add up", sum(x["seats"] for x in J["iit"]), T["iit"])
    eq("IIT plus IISc", T["iit"] + J["iisc"], T["iit_all"])
    eq("NIT-list rows add up", sum(x["seats"] for x in J["nit"]), T["nit_listed"])
    j26 = [r for r in S["seats"]["josaa"]["rows"] if r["y"] == "2026"][0]
    eq("IIT total on the trend table equals the institute table", j26["iit"], T["iit_all"])
    eq("NIT official total on the trend table", j26["nit"], T["nit_official"])
    eq("IIIT total on the trend table", j26["iiit"], T["iiit"])
    eq("GFTI total on the trend table", j26["gfti"], T["gfti"])
    gap = T["nit_official"] - T["nit_listed"]
    kn = KNOWN["nit_gap"]
    if gap == kn[1]:
        warnings.append(f"{kn[0]}: {gap:,} seats short. Known: {kn[2]}. Upload the JoSAA seat matrix to close it.")
    elif gap:
        errors.append(f"{kn[0]}: {gap:,} seats short, but the known gap was {kn[1]:,}. Something changed.")
    else:
        passed.append("NIT seats fully itemised")
    for grp in ("iit", "nit"):
        names = [x["n"] for x in J[grp]]
        if len(names) != len(set(names)):
            errors.append(f"Duplicate institute in the {grp.upper()} table")
        miss = [x["n"] for x in J[grp] if not x.get("p")]
        if miss:
            warnings.append(f"Place missing for: {', '.join(miss)}")

    # 4. IISER
    eq("IISER seats add up", sum(x["seats"] for x in I["rows"]), I["total"])

    # 5. Candidate tables: appeared <= registered, qualified <= appeared, years in order
    for t in S["tables"]:
        ys = [r["y"] for r in t["rows"]]
        if ys != sorted(ys):
            errors.append(f"{t['id']}: years are not in order")
        for r in t["rows"]:
            rg, ap, q = num(r.get("registered")), num(r.get("appeared")), num(r.get("qualified"))
            if rg and ap and ap > rg:
                errors.append(f"{t['id']} {r['y']}: appeared ({ap:,}) is more than registered ({rg:,})")
            if ap and q and q > ap:
                errors.append(f"{t['id']} {r['y']}: qualified ({q:,}) is more than appeared ({ap:,})")
    passed.append("Candidate tables: appeared never exceeds registered, qualified never exceeds appeared")

    # 6. NEET by state adds up to the national table
    neet = {r["y"]: r for r in S["tables"][0]["rows"]}
    for y in ST["years"]:
        for i, key in enumerate(("registered", "appeared", "qualified")):
            tot = sum(r["y"][y][i] for r in ST["rows"] if num(r["y"].get(y, [None] * 3)[i]) is not None)
            nat = num(neet.get(y, {}).get(key))
            if nat is not None:
                eq(f"NEET {y} {key}: states add up to national", tot, nat)

    # 7. Cut-offs
    n = len(C["years"])
    for k, v in {"neet.gen": C["neet"]["gen"], "neet.obc": C["neet"]["obc"], "adv.crl": C["jeeadv"]["crl"],
                 "adv.obc": C["jeeadv"]["obc"], "adv.sc": C["jeeadv"]["sc"]}.items():
        if len(v) != n:
            errors.append(f"cutoffs {k}: {len(v)} values for {n} years")
    for i, y in enumerate(C["years"]):
        if C["neet"]["gen"][i] < C["neet"]["obc"][i]:
            errors.append(f"NEET {y}: the General cut-off is below the OBC/SC/ST cut-off")
        a = C["jeeadv"]
        if not (a["crl"][i] >= a["obc"][i] >= a["sc"][i]):
            errors.append(f"JEE Advanced {y}: cut-offs are not in the order open, OBC/EWS, SC/ST")
        pr = [r[1 + i] for r in C["jeemain"]["rows"]]  # General, EWS, OBC, SC, ST
        if not (pr[0] >= pr[1] and pr[0] >= pr[2] >= pr[3] >= pr[4]):
            errors.append(f"JEE Main {y}: percentiles are not in the order General, EWS/OBC, SC, ST")
    passed.append("Cut-offs: all lists are the right length and in category order")

    # 8. Year-on-year jumps
    def jumps(label, ys, vs):
        for i in range(1, len(vs)):
            a, b = num(vs[i - 1]), num(vs[i])
            if a and b and abs(b - a) / a > JUMP:
                warnings.append(f"{label}: {ys[i-1]} to {ys[i]} moved {100*(b-a)/a:+.0f}% ({a:,} to {b:,}). Real, or a typo?")
    for key in ("iit", "nit", "iiit", "gfti"):
        rows = S["seats"]["josaa"]["rows"]
        jumps(f"JoSAA {key.upper()} seats", [r["y"] for r in rows], [r[key] for r in rows])
    rows = S["seats"]["mbbs"]["rows"]
    jumps("MBBS seats", [r["y"] for r in rows], [r.get("total") for r in rows])
    for t in S["tables"]:
        for key in ("registered", "appeared"):
            jumps(f"{t['id']} {key}", [r["y"] for r in t["rows"]], [r.get(key) for r in t["rows"]])

    # 9. Freshness
    try:
        age = (dt.date.today() - dt.date.fromisoformat(M["researched"])).days
        if age > STALE_DAYS:
            warnings.append(f"Data was last researched {age} days ago ({M['researched']}). Exam dates and seat matrices may have moved.")
        else:
            passed.append(f"Research is {age} days old")
    except Exception:
        warnings.append("meta.json has no valid 'researched' date")
    return finish()


def finish():
    for m in passed:
        print("ok     ", m)
    for m in warnings:
        print("WARNING", m)
    for m in errors:
        print("ERROR  ", m)
    out = ROOT / "validation.md"
    if errors or warnings:
        lines = [f"Data checks on {dt.date.today().isoformat()}: {len(errors)} error(s), {len(warnings)} warning(s), {len(passed)} passed.", ""]
        if errors:
            lines += ["**Errors** (numbers that must agree do not):"] + [f"- {m}" for m in errors] + [""]
        if warnings:
            lines += ["**Warnings** (look at these):"] + [f"- {m}" for m in warnings]
        out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    elif out.exists():
        out.unlink()
    print(f"\n{len(passed)} passed, {len(warnings)} warnings, {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
