# TPL-CI-4 — The template and the weekly round use the generated Python package list

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: a new app starts with the list of KZ-CI-9, one command writes the list of any app, the weekly dependency round renews it and shows what changes, and the remaining apps take the form over in their next weekly work order.
- Evidence: findings S223 and S405; the pilot KZ-CI-9 in kerzenziehen supplies the proven form. Operator, 2026-12-23: the weekly dependency round, not Renovate, keeps the packages current.
- Expected outcome:
  1. **Template.** `webapp-template` has the list, the install steps and the tests in exactly the form of the pilot.
  2. **One command for every app.** It writes the list of a named app with the uv version, the Python version and the platform of that app's image, so that nobody assembles the call by hand. It has two ways: after a change of one pin, or for one named package, it changes only what is necessary; the renewal raises everything. It applies the pilot's rules: new versions at least three days old, never a lower version than today, a checksum for every entry. A security fix may be younger; the command then takes the package and the reason, and the next renewal does not undo it. It lives with the skill `weekly-dependencies`.
  3. **Weekly round renews and lists.** For an app with the list, the weekly order names the renewal and lists every indirect package whose version changes, old and new version, a new major marked. An app without direct Python updates in that week is renewed as well. An app without the list is ordered as today.
  4. **Every way that changes a pin renews the list in the same commit.** The skill, the notes and the text for a change of the core version say so.
  5. **Roll-out.** The notes for the weekly round carry one item with the exact change from the pilot, open for every remaining app of the round. It names the special cases: cockpit and Photogallery (`uv-overrides.txt` does not work with the pilot's install form; one list each for runtime and tests, installed directly, with a comparison against the pins that stops the build; cockpit also needs an exception for the source package `caio`), hram (its engine comes from a Git tag and needs a step of its own by commit; an unpinned `numpy` in the solver environment), musiknoten (its own package under `extraction/` brings further requirements, S405).

## Scope + non-goals
- In scope: the five outcomes: `webapp-template`, and in the workspace repository the skill `weekly-dependencies` and `work-orders/weekly-round-notes.md`.
- Existing capabilities: the pilot; uv on the host writes a list for a named Python version and platform without installing; the skill reads files of each app and writes the orders; the notes file distributes a change to all apps. Nothing equivalent in SHARED_CAPABILITIES.md or the shared cores.
- Carried: none
- Non-goals: no roll-out to another app in this order; no change in workflow-templates or renovate-config; `webapp-template`'s open advisories for Django stay a change of their own; the hotfix command is WS-GOV-362.

## Tier · precondition / gate
- Tier: 3 (the form of the production image for every new app). Effort: 4/10.
- Precondition: KZ-CI-9 is landed and its staging check is green.

## Risks
- Main risk: the list is written with other settings than the image uses. Therefore the command reads them from the app, and the first list is compared with the pilot's image.
- An app whose packages cannot be resolved must not stop the round: its order says that the renewal failed and why.
- Python pull requests of Renovate turn red in every app that has the list. The weekly round applies these updates itself; the skill says that such a pull request is not merged.
- The roll-out runs over the next weekly rounds; until then the other apps stay as today.
- Rollback: the previous Dockerfile of the template; the command, the step and the item in the notes are removed.

## Required evidence
- T1: the tests of the pilot in the template, run by the template's CI.
- T2: tests with a replaced uv: one pin changed, a full renewal, a younger direct pin, a security fix that is kept by the next renewal, a version that would go down, the list of changes with a marked major, an app without Python updates, an app without the list, a failed resolution.
- L1 (agent-run on the landing day): the template CI on `main` is green with the new tests among the tests that ran; the command run for kerzenziehen without a change of a pin writes the committed list again.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- **Pilot to copy:** `kerzenziehen/work-orders/KZ-CI-9.md` (Completion) and its commit.
- **Template image:** `backend/Dockerfile:47-73` (pinned uv, two install steps; no stage `local_test`), `backend/requirements.txt`, `backend/requirements-test.txt`, `backend/tests/test_requirements_pinned.py`, `backend/tests/test_dockerfile_uv_pin_and_env_mode.py`.
- **Weekly orders (workspace repository):** `.claude/skills/weekly-dependencies/orders_text.py:320-360` (order text), `weekly_orders.py`, `ports.py` (reads files of an app), `SKILL.md` section 3; tests in `tests/test_weekly_orders.py`, `tests/fakes.py`.
- **uv facts:** the host has uv 0.10.7, the images 0.14.0; `uvx uv@<version>` runs a named version. The Python version and the uv version stand in each `backend/Dockerfile`; `backend/uv-overrides.txt` exists in cockpit and Photogallery.
- **Notes:** `work-orders/weekly-round-notes.md` (form of an item: source, tier, change, open, in progress, landed).
- **Special case:** `musiknoten/backend/Dockerfile:64-66` with `extraction/pyproject.toml`; `hram/backend/Dockerfile:139`.
- **Environment constraints:** the template has no local stack, so its evidence is its CI (see TPL-CI-2, Completion); skill files are not gate files; the skill's tests run on the Windows host.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Second work order of the package KZ-CI-9 and TPL-CI-4, one session. Two targets: `run-worker.py --wo TPL-CI-4 --repo webapp-template` for the template; the skill in the workspace repository (`master`, remote `bigler-webapps`) with the way your runtime allows for a skill change. The notes item is documentation and written by the Orchestrator; it says that the first list of a large app adds up to 220 KB to a review. If a running weekly round works on the same skill or notes file, coordinate with it first. Leftovers go to `carried.md`.

## Review routing

Tier 3: requirements, engineering, tests and sec_review lenses, concurrently, one round over both targets.

## Verification

T1 on the template CI (`ci-test/TPL-CI-4`, then `main`). T2 on the host.

## Register duties

Row via `wo.py`; `done` after L1. Tell the Infra Expertenchat, so that WM-SEC-70, S223 and S405 are updated.

## Gate record

Gate #1 approved by the operator 2026-12-23 (Infra Expertenchat local_352c82ad, answer "Freigeben, starten" to the question about WM-SEC-74, KZ-CI-9 and TPL-CI-4). Package with KZ-CI-9, one session, KZ-CI-9 first.

## Completion
