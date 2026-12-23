# TPL-CI-4 — The template and the weekly round use the date for Python packages

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: a new app starts with the date of KZ-CI-9, the weekly dependency round moves the date and shows what changes with it, and the remaining apps take the form over in their next weekly work order.
- Evidence: findings S223 and S405; the pilot KZ-CI-9 in kerzenziehen supplies the proven form. Operator, 2026-12-23: the weekly dependency round, not Renovate, keeps the packages current.
- Expected outcome:
  1. **Template.** `webapp-template` has `backend/uv.toml`, the install steps and the test in exactly the form of the pilot.
  2. **Weekly round sets the date.** For an app with the file, the weekly order names the new date. It lies at least three days back. A direct pin that is younger gets an exception of its own; exceptions that the new date covers are removed.
  3. **Weekly round lists the changes.** The same order lists every indirect package whose version changes with the new date and the new direct pins, old and new version, a new major marked. An app without direct Python updates in that week still gets the new date and the list. An app without the file gets neither.
  4. **Roll-out.** The notes for the weekly round carry one item with the exact change from the pilot, open for every remaining app of the round. It names musiknoten as the special case, whose own package under `extraction/` brings further requirements (S405).

## Scope + non-goals
- In scope: the four outcomes: `webapp-template`, and in the workspace repository the skill `weekly-dependencies` and `work-orders/weekly-round-notes.md`.
- Existing capabilities: the pilot; uv on the host resolves for a named Python version, platform and date without installing; the skill reads files of each app and writes the orders; the notes file distributes a change to all apps. Nothing equivalent in SHARED_CAPABILITIES.md or the shared cores.
- Carried: none
- Non-goals: no lock file; no roll-out to another app in this order; no change in workflow-templates or renovate-config; `webapp-template`'s open advisories for Django stay a change of their own; no change to the hotfix command (WS-GOV-360).

## Tier · precondition / gate
- Tier: 3 (the form of the production image for every new app). Effort: 3/10.
- Precondition: KZ-CI-9 is landed and its staging check is green.

## Risks
- Main risk: the list is wrong because the host resolves differently from the image. Therefore it uses the Python version, platform and overrides of the app, and the first list is compared with the pilot's image.
- An app whose packages cannot be resolved must not stop the round: its order says that the list is missing and why.
- The roll-out runs over the next weekly rounds; until then the other apps stay as today.
- Rollback: the previous Dockerfile of the template; the step and the item in the notes are removed.

## Required evidence
- T1: the tests of the pilot in the template, run by the template's CI.
- T2: tests of the skill with a replaced resolver: the date rule with and without a younger direct pin, an exception that is no longer needed, the list with a marked major, an app without Python updates, an app without the file, a failed resolution.
- L1 (agent-run on the landing day): the template CI on `main` is green with the new test among the tests that ran; the list computed for kerzenziehen agrees with the packages of its staging image.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Pilot to copy:** `kerzenziehen/work-orders/KZ-CI-9.md` (Completion) and its commit.
- **Template image:** `backend/Dockerfile:47-73` (pinned uv, two install steps; no stage `local_test`), `backend/requirements.txt`, `backend/requirements-test.txt`, `backend/tests/test_requirements_pinned.py`, `backend/tests/test_dockerfile_uv_pin_and_env_mode.py`.
- **Weekly orders (workspace repository):** `.claude/skills/weekly-dependencies/orders_text.py:320-360` (order text), `weekly_orders.py`, `ports.py` (reads files of an app), `SKILL.md` section 3; tests in `tests/test_weekly_orders.py`, `tests/fakes.py`.
- **Resolver facts:** the host has uv 0.10.7, the images 0.14.0; both resolve with a date and exceptions per package. `backend/uv-overrides.txt` exists in cockpit and Photogallery; the Python version stands in each `backend/Dockerfile`; hram pins hram-engine by a Git tag.
- **Notes:** `work-orders/weekly-round-notes.md` (form of an item: source, tier, change, open, in progress, landed).
- **Special case:** `musiknoten/backend/Dockerfile:64-66` with `extraction/pyproject.toml`.
- **Environment constraints:** the template has no local stack, so its evidence is its CI (see TPL-CI-2, Completion); skill files are not gate files; the skill's tests run on the Windows host.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Second work order of the package KZ-CI-9 and TPL-CI-4, one session. Two targets: `run-worker.py --wo TPL-CI-4 --repo webapp-template` for the template; the skill in the workspace repository (`master`, remote `bigler-webapps`) with the way your runtime allows for a skill change. The notes item is documentation and written by the Orchestrator. If a running weekly round works on the same skill or notes file, coordinate with it first. Leftovers go to `carried.md`.

## Review routing

Tier 3: requirements, engineering, tests and sec_review lenses, concurrently, one round over both targets.

## Verification

T1 on the template CI (`ci-test/TPL-CI-4`, then `main`). T2 on the host.

## Register duties

Row via `wo.py`; `done` after L1. Tell the Infra Expertenchat, so that WM-SEC-70, S223 and S405 are updated.

## Gate record

## Completion
