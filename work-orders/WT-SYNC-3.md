# WT-SYNC-3 — Template: selective CI start and packages without known gaps

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: a new app starts with the CI form and the package versions that the existing apps run today.
- Expected outcome:
  1. A manual start of the template's CI offers the choice `all`, `backend` or `frontend` and optional arguments for pytest, as in the apps. A start without a choice and every pull request run everything, as today.
  2. The template runs Django 6.1.4, djangorestframework 3.18.3, vite at a version without the known gaps CVE-2026-140097, CVE-2026-112945 and CVE-2026-112946, and Playwright 1.66.1. The generated Python package list matches.
  3. The dead MUI licence argument is gone from the template's Dockerfile and compose file.
- Package: third part of the "CI-Aufräumpaket" with `workflow-templates` WFT-CI-70 and `webapp-management` WM-INF-119, one Orchestrator session.
- Existing capabilities: `app-ci.yml` has the inputs `run-backend`, `run-frontend` and `pytest-args`; Photogallery's `ci.yml` on `develop` maps them; `python_lock.py` of the skill `weekly-dependencies` writes the package list.

## Scope + non-goals
- In scope: the three outcomes. This order also covers TPL-CI-3.
- Non-goals / do-not-touch:
  - The inputs for E2E runs. The template has no seed and no E2E settings, so that choice would run nothing and still be green. An app receives these inputs when it joins the E2E harness.
  - The two shared cores: the template stays on ui-core-micha 4 and django-core-micha 3. The step to version 5 brings new screens and is an order of its own.
  - Other packages, except where the package list must follow the two raised pins.
  - The open carried rows of TPL-CI-4 on `backend/tests/test_python_lock.py`.
- Carried: none

## Tier · precondition / gate
- Tier: 3 (triggers of the CI caller; raises packages already in use). Effort: 2/10.
- Precondition: WFT-CI-70 is landed.

## Risks
- Main risk: a wrong condition skips a job on pull requests and the check looks green. The evidence therefore names which jobs ran.
- `main` is the only branch of the template; nothing is deployed from it. Way back: revert the commit.

## Required evidence
- L1, agent-run on the landing day: a CI run on `main` without a choice is green, with backend, frontend and security jobs run; a second run with `backend` runs the backend job and skips the frontend job.
- L2, agent-run: the package list written again without a change of a pin is identical to the committed one, and the backend tests that ran in L1 include `test_requirements_pinned.py` and `test_python_lock.py`.
- No new test: the template has no local stack, and the two existing files check pins and package list.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **CI caller:** `.github/workflows/ci.yml` (`workflow_dispatch` without inputs, `run-backend: true` fixed).
- **Pattern to follow:** `Photogallery/.github/workflows/ci.yml` on `develop`, inputs `jobs` and `pytest-args` and the lines `run-backend`, `run-frontend`, `run-migration-check`; the E2E inputs there are out of scope.
- **Python pins:** `backend/requirements.txt` (Django, djangorestframework), `backend/python-lock.txt`.
- **Frontend pins:** `frontend/package.json` (`vite`, `@playwright/test`), `frontend/pnpm-lock.yaml` (vite resolved to 8.0.16 today). The apps resolve `vite` from `^8.4.5`.
- **Licence argument:** `backend/Dockerfile:8-9`, `docker-compose.yml:9`.
- **Existing tests:** `backend/tests/test_requirements_pinned.py`, `backend/tests/test_python_lock.py`, `backend/tests/test_dockerfile_uv_pin_and_env_mode.py`.
- **Environment constraints:** lockfiles are written by the Orchestrator; the template has no local stack.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Dispatch per `orchestrate-codex/references/phase-dispatch.md`. The Orchestrator writes both lockfiles: pnpm for the frontend, `python -I .claude/skills/weekly-dependencies/python_lock.py webapp-template` for the backend. Read the changelogs between the old and new versions first.

## Review routing

Tier 3: general lenses and the security lens.

## Verification

L1 and L2 as named in Part A; the CI start on `main` is a free test dispatch. No SLOT is needed for `webapp-template`.

## Register + commit

Rows via `wo.py`; `done` for WT-SYNC-3 and TPL-CI-3 after L1 and L2.
Report back to: local_352c82ad-06db-4503-bbca-a5a9c223d20c

## Gate record

Gate #1 approved by the operator 2026-12-28 (Infra Expertenchat local_352c82ad, answer "Freigeben, starten")

- Approved as part of the package with WFT-CI-70 and WM-INF-119.
- Order of the approved orders: WM-INF-344, then the package WFT-CI-70 / WM-INF-119 / WT-SYNC-3, then WM-INF-343, then WM-GEO-10; one Orchestrator at a time in `webapp-management`.

## Completion

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate backend: affected set INCOMPLETE listed 0 green 0 red 0 flaky-known 0 (source: .claude/scratch/test-gate/webapp-template/WT-SYNC-3/backend.json); gate frontend: affected set GREEN listed 5 green 5 red 0 flaky-known 0 (source: .claude/scratch/test-gate/webapp-template/WT-SYNC-3/frontend.json)
- Acceptance: MISSING: acceptance block (looked at webapp-template/work-orders/WT-SYNC-3.md)
- Review: agy/gemini-helium-medium, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review · 8 raised · 0 accepted · worst accepted: none (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-WT-SYNC-3-r1/collected.json)
- Findings not accepted: f056f84d defect by_design; 40b79ea3 defect by_design; 9c98f3ac defect incorrect; 9d8f8c81 defect by_design; 53503edd defect incorrect; 37c31c64 unknown incorrect; 7f997427 unknown incorrect; ee5335cb defect by_design [Judgement: f056f84d and 40b79ea3 ask for L1 and L2, which run after the landing; 9c98f3ac: GitHub advisories name 8.3.3 and 8.3.7 as fixed, resolved is 8.4.6; 9d8f8c81: `app-ci.yml` declares `run-migration-check` and Part B names the line; 53503edd: WFT-CI-70 is landed (391224da); 37c31c64: the whole frontend job is skipped when `run-frontend` is false; 7f997427: the template pins no Playwright image and runs no E2E job; ee5335cb: the pytest arguments are the approved outcome, they reach pytest as an argument list without a shell, and a manual start needs write access]
- Carried: opened none; resolved none (source: webapp-template/work-orders/carried.md)
- Runtime/model: agy/gemini-helium-medium, agy/gemini-helium-high
- Part B: accurate
- Lessons learned: the template has no local stack, so its backend tests only run in CI; the CI start after the landing is the backend evidence.
<!-- closeout:end -->

Orchestrator notes:

- Implementer: codex/gpt-6.3-astra; lockfiles written by the Orchestrator (pnpm, `python_lock.py`).
- `run-migration-check` is new for the template: it runs on every pull request and on the choices `all` and `backend`, as in the apps.
- L2, first part, 2026-12-30: the package list written again without a pin change is unchanged.
- Backend pin tests before the landing: blocked (no local stack); they run in L1.
- Landed 2026-12-30 as dbd3bf09d52993cc78ed1f59c269314fce500042.
- L1 passed 2026-12-30 on `main` at 53fff8f: run 52704724645 without a choice, jobs backend, frontend, security and image-build green; run 52705039116 with `backend`, backend, security and image-build green, frontend skipped.
- L2 passed: the package list is unchanged when written again, and the backend job of run 52704724645 ran `test_requirements_pinned.py` (7) and `test_python_lock.py` (6), 63 passed and 1 skipped; the migration check reported no changes.
- Carried: one new row on `docs/ONBOARDING.md` (the removed `deploy-app` action).
