# TPL-CI-4 — The template and the weekly round use the Python lock file

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: a new app starts with a locked backend image, the weekly dependency round keeps every lock current, and the remaining apps take the lock over in their next weekly work order.
- Evidence: findings S223 and S405; the pilot KZ-CI-9 in kerzenziehen supplies the proven form. Operator, 2026-12-23: the weekly dependency round, not Renovate, keeps the packages current.
- Expected outcome:
  1. **Template.** `webapp-template` installs its backend image from a committed lock in exactly the form of the pilot, with the same command and the same drift test.
  2. **Weekly round.** The work order that the round writes for an app with a lock says: regenerate the lock with the documented command after the direct pins are raised, raise the indirect packages in the same step, and name the changed indirect packages in the Completion. An app without direct Python updates in that week still gets this step. An app without a lock gets no such line.
  3. **Roll-out.** The notes for the weekly round carry one item with the exact change from the pilot, open for every remaining app of the round, with the special cases hram, cockpit and Photogallery, and musiknoten with its own package under `extraction/` (S405).

## Scope + non-goals
- In scope: the three outcomes: `webapp-template`, and in the workspace repository the skill `weekly-dependencies` and `work-orders/weekly-round-notes.md`.
- Existing capabilities: the pilot; the skill already writes "regenerate lockfiles with the pinned package manager" into each order; the notes file distributes a change to all apps. Nothing equivalent in SHARED_CAPABILITIES.md or the shared cores.
- Carried: none
- Non-goals: no roll-out to another app in this order; no package update in the template beyond what the first lock resolves; no change in workflow-templates or renovate-config; `webapp-template`'s open advisories for Django stay a change of their own.

## Tier · precondition / gate
- Tier: 3 (the form of the production image for every new app). Effort: 3/10.
- Precondition: KZ-CI-9 is landed and its staging check is green.

## Risks
- Main risk: a form that fits the pilot but not another app spreads to all. Therefore the notes name the special cases, and each app proves its own build and staging in its weekly order.
- The roll-out runs over the next weekly rounds; until then the other apps stay as today.
- Rollback: the previous Dockerfile of the template; the item in the notes is removed.

## Required evidence
- T1: the drift tests of the pilot in the template, run by the template's CI.
- T2: tests of the skill: an app with a lock gets the step, with and without a direct Python update; an app without a lock does not.
- L1 (agent-run on the landing day): the template CI on `main` is green, with the drift test among the tests that ran.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Pilot to copy:** `kerzenziehen/work-orders/KZ-CI-9.md` (Completion) and its commit.
- **Template image:** `backend/Dockerfile:47-73` (pinned uv, two install steps; no stage `local_test`), `backend/requirements.txt`, `backend/requirements-test.txt`, `backend/tests/test_requirements_pinned.py`, `backend/tests/test_dockerfile_uv_pin_and_env_mode.py`.
- **Weekly orders (workspace repository):** `.claude/skills/weekly-dependencies/orders_text.py:320-360` (order text), `weekly_orders.py`, `ports.py` (reads files of an app), `SKILL.md` section 3; tests in `tests/test_weekly_orders.py`, `tests/fakes.py`.
- **Notes:** `work-orders/weekly-round-notes.md` (form of an item: source, tier, change, open, in progress, landed).
- **Special cases:** `hram/backend/requirements.txt` (hram-engine from a Git tag), `cockpit/backend/Dockerfile:73-81` and `Photogallery/backend/Dockerfile:59-66` (`uv-overrides.txt`), `musiknoten/backend/Dockerfile:64-66` with `extraction/pyproject.toml`.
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

