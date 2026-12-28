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
