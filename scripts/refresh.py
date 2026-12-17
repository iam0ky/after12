#!/usr/bin/env python3
"""Daily refresh, run by GitHub Actions (also fine to run by hand).

What it does
1. Stamps data/meta.json with the build date and time (IST).
2. Fetches every official page listed in data/exams.json and compares a hash of the
   visible text with the one saved in data/watch.json.
3. Writes changes.md (not committed) listing pages that changed or can't be reached,
   so the workflow can open an issue. The exam dates themselves are NOT edited
   automatically: a person reads the changed page and updates data/exams.json.

Page status ("12 days left") is worked out in the browser, so it is always current
even on days when no data changed.
"""
import datetime as dt
import hashlib
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
UA = "Mozilla/5.0 (compatible; entrance-exams-watch/1.0)"
MAX_BYTES = 2_000_000


def fetch_text(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as r:
        raw = r.read(MAX_BYTES)
    html = raw.decode("utf-8", "ignore")
    html = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", html)
    html = re.sub(r"(?s)<!--.*?-->", " ", html)
    text = re.sub(r"(?s)<[^>]+>", " ", html)
    return re.sub(r"\s+", " ", text).strip().lower()


def main():
    today = dt.datetime.now(dt.timezone.utc).date().isoformat()
    exams = json.loads((DATA / "exams.json").read_text(encoding="utf-8"))
    urls = {}
    for x in exams:
        if x.get("url"):
            urls.setdefault(x["url"], []).append(x["n"])

    wp = DATA / "watch.json"
    try:
        watch = json.loads(wp.read_text(encoding="utf-8").strip() or "{}") if wp.exists() else {}
        if not isinstance(watch, dict):
            watch = {}
    except ValueError:  # empty or corrupt baseline: start again
        watch = {}
    new_watch, changed, down = {}, [], []

    for url, names in sorted(urls.items()):
        old = watch.get(url, {})
        try:
            h = hashlib.sha256(fetch_text(url).encode()).hexdigest()
        except Exception as e:  # unreachable or blocked: keep the old hash
            new_watch[url] = {**old, "checked": today, "ok": False, "error": str(e)[:120]}
            down.append((url, names, str(e)[:120]))
            continue
        entry = {"hash": h, "checked": today, "ok": True}
        if old.get("hash") and old["hash"] != h:
            entry["changed"] = today
            changed.append((url, names))
        elif old.get("changed"):
            entry["changed"] = old["changed"]
        new_watch[url] = entry

    wp.write_text(json.dumps(new_watch, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    mp = DATA / "meta.json"
    meta = json.loads(mp.read_text(encoding="utf-8")) if mp.exists() else {}
    meta["built"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=5, minutes=30))).replace(microsecond=0).isoformat()
    mp.write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8")

    out = ROOT / "changes.md"
    if changed:
        lines = ["These official pages changed since the last run. Read each one and update `data/exams.json` if a date, mode or pattern moved.", ""]
        for url, names in changed:
            lines.append(f"- {url}  (used by: {', '.join(names)})")
        if down:
            lines += ["", "Could not be reached today:"] + [f"- {u}: {e}" for u, _, e in down]
        out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    elif out.exists():
        out.unlink()

    print(f"checked {len(urls)} pages, {len(changed)} changed, {len(down)} unreachable")
    return 0


if __name__ == "__main__":
    sys.exit(main())
