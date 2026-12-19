# Entrance exams after Std 12

A static page (no build step) that lists entrance exams with dates, mode, pattern and marks, plus how many students sit NEET, JEE Main and JEE Advanced each year. Styled with the "Expense Converter UI" design system.

## Put it on GitHub Pages (one time)

1. Create a repository, for example `entrance-exams`, and upload every file in this folder (keep the folder layout).
2. In the repository: **Settings > Pages > Build and deployment > Source: GitHub Actions**.
3. **Actions > Daily refresh and deploy > Run workflow**. After a minute the site is live at `https://<your-user>.github.io/<repository>/`.

## What happens every day (6 AM IST)

`.github/workflows/daily.yml` runs `scripts/refresh.py`, which

- stamps `data/meta.json` with the build date,
- fetches each official page in `data/exams.json` and compares its text with yesterday's (`data/watch.json`),
- opens a GitHub issue listing any page that changed, then redeploys the site.

It does **not** rewrite exam dates by itself. Official sites change layout and wording, and a wrong date shown with confidence is worse than a late one. When an issue appears, read the page and edit `data/exams.json`. Days left and open or closed status are calculated in the browser, so they are correct every day without any edit.

The first run records a baseline, so it reports nothing. A page can show as changed because of a banner or counter; the issue is a prompt to look, not proof that a date moved.

## Files you edit

| File | What it holds |
| --- | --- |
| `data/exams.json` | One entry per exam: dates, mode, pattern rows (`d`), official link (`url`) |
| `data/stats.json` | Candidate counts by year, seat counts, sources |
| `data/careers.json` | Biology-without-Maths career table |
| `data/colleges.json` | Your college shortlist, grouped by field (`t` = test as written, `ex` = exam page ids to link) |
| `data/states.json` | NEET UG state-wise registered, appeared, qualified |
| `data/meta.json` | `researched` date, and `boardList` (each board's start and end dates, used by the Before the boards page) |

Date fields in `exams.json`: `o` registration opens, `c` closes, `e` exam date (ISO `YYYY-MM-DD`). `approx: true` marks projected dates. `scope` is `india`, `state` (add `state`) or `uni`. `conf` is `confirmed`, `partly` or `expected`.

## Test on your computer

The page loads its data with `fetch`, so open it through a small server, not by double-clicking:

    python3 -m http.server
    # then open http://localhost:8000


## Next to research

Not on the site yet: WBJEE, GUJCET, OJEE, ISI, CMI, NATA, AFCAT, INET, NCHM JEE, NPAT, Christ University, SEED, other state CETs, and state nursing and law CETs.

## Statistics data

- `data/stats.json`: `tables` (candidates per year for NEET, JEE Main, JEE Advanced), `seats.mbbs` (total, government, private per season) and `seats.josaa` (IIT, NIT, IIIT, GFTI per year).
- `data/states.json`: NEET UG by state, `y:{year:[registered, appeared, qualified]}`. 2025 and 2026 only; 2022 to 2024 state-wise figures were not found reliably.
- `exams.json` fields `cats` (Engineering, Medical, Other) and `use` (one line) drive the Meant for column.

- `data/mbbs_states.json`: state-wise MBBS seats, government and private, two NMC snapshots.
- `data/josaa_institutes.json`: seats in each IIT and NIT, JoSAA 2026.
- `data/meta.json` `built` now holds the build date and time in IST, stamped by the daily action.


## Data checks

`scripts/validate.py` cross-checks the data files (seat totals, state tables, cut-offs, year-on-year jumps) and runs in the daily workflow. It changes nothing. If a check fails or needs a look, the workflow opens an issue named "Data checks". Run it by hand with `python scripts/validate.py`.

More data files: `iiser.json` (the seven IISERs), `cutoffs.json` (qualifying cut-offs) and `mbbs_places.json` (MBBS seats by district, mapped by hand and unverified).
