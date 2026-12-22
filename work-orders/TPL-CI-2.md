# TPL-CI-2 — Template image: pinned uv installer, no local mode baked in

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Ziel: an image built from the template never starts in local mode by accident, and its installer comes from a fixed source.
- Today `backend/Dockerfile` copies uv from `ghcr.io/astral-sh/uv:latest` and sets `ENV ENV_TYPE=local` before `collectstatic` without resetting it. If the runtime value is missing, the container runs in local mode, where the guards for missing secrets are off.
- Expected outcome:
  1. uv is copied from an exact version with its digest.
  2. `ENV_TYPE=local` applies to the build step only. A container of the final image without a runtime `ENV_TYPE` behaves as production and refuses to start without its secrets.
  3. The local stack, the CI test image and the image build work as before.
- Existing capabilities: Cinevia already pins uv by version and digest with a short update note; `django-core-micha` treats a missing `ENV_TYPE` as production.

## Scope + non-goals
- In scope: `backend/Dockerfile` of the template and a small test or check for both properties.
- Non-goals: the 18 app Dockerfiles that copied one or both lines. They follow with each app's next dependency work order (tracked in `webapp-management` WM-INF-306), without staging deploys of their own.
- Carried: none

## Tier · precondition / gate
- Tier: 3 — it changes which security guards apply when a value is missing. The template itself is not deployed.
- Precondition: none.

## Risks
- A build step after `collectstatic` that relied on local mode would fail; the image build shows it.

## Required evidence
- E1: the final image builds, and its configuration carries no `ENV_TYPE=local`.
- E2: starting the backend of that image without `ENV_TYPE` and without secrets is refused with the existing guard message; with `ENV_TYPE=local` it starts as before.
- E3: a check fails on an unpinned uv source and on a persistent `ENV_TYPE=local`.
- E4: the template's CI run on `develop` or `main` is green.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

## B. Implementation map

- **Image:** `backend/Dockerfile:51` (uv source), `:80-87` (`ENV ENV_TYPE=local`, `collectstatic`), stages `backend_base`, `backend_test`, `final`.
- **Runtime value today:** `docker-compose.local.yml:18` sets `ENV_TYPE=local`; `docker-compose.yml:10` reads it from the env file; `docker-compose.test-management.yml:15` requires it.
- **Reference:** `Cinevia/backend/Dockerfile:78-80` (pin with digest and update note); `django-core-micha/src/django_core_micha/settings/settings_base.py:22` (default production).
- **CI:** `.github/workflows/ci.yml:20` builds the target `backend_test`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.**

- One package with `workflow-templates/work-orders/WFT-CI-74.md`.
- After landing, write the exact two-line change for the apps into the Completion, so the dependency work orders can copy it.

## Gate record

Gate #1 approved by the operator 2026-12-22 (Infra Expertenchat local_352c82ad, message "B4 und Ausrollen freigeben, starten"); one package with WFT-CI-74, one Orchestrator session.

2026-12-22, Operator (answer in the Orchestrator session): approved starting the template test image with `docker run` for E2, and passed TPL-CI-2-T1 on template CI run 51035989406 (the acceptance script cannot run a `backend` scope locally).

## Completion

Two-line change for the apps (WM-INF-306), in each `backend/Dockerfile`:

```dockerfile
COPY --from=ghcr.io/astral-sh/uv:0.14.0@sha256:63f073253f2826c7776cfd6072c08003422c4ada0ed87c7edc734ad2358f2c7f /uv /bin/uv
RUN ENV_TYPE=local python manage.py collectstatic --noinput
```

The second line replaces `ENV ENV_TYPE=local` together with the plain `collectstatic` line. An app whose later build steps also need local mode sets it in those `RUN` commands too. Before removing the baked value, check that the app's local compose file sets `ENV_TYPE=local` and that nothing else runs the image without a runtime `ENV_TYPE`.

Evidence (2026-12-22):

- E1: `docker build --target final` succeeded (image `sha256:0b48c8c7005b92b281e5d00417e3da6cb8a0de4803edbb78f38a534d3c04483b`); its configured environment has no `ENV_TYPE`.
- E2: that image started without `ENV_TYPE` and without secrets exits 3 with `ImproperlyConfigured: DJANGO_SECRET_KEY must be set in non-local environments.`; with `-e ENV_TYPE=local` gunicorn starts and both workers report startup complete.
- E3: `backend/tests/test_dockerfile_uv_pin_and_env_mode.py` flags unpinned uv sources and persistent `ENV ENV_TYPE` in mutated copies; template CI run 51035989406 on `ci-test/TPL-CI-2` was green with the test in `testpaths`.
- E4: template CI run 51043450035 on `main` (0b0a60f) green, 57 passed and 1 skipped; `tests/test_dockerfile_uv_pin_and_env_mode.py` ran with 15 tests.
- Edit after that CI run: two docstring lines in the test file (the scan does not see an installer fetched by `RUN` or `ADD`). Self-check: comment only, no behaviour.
- `uv:latest` resolved to the same digest as the pin on 2026-12-22, so the pin changes no behaviour today.

The accepted blocker of the review was that E2 had no runtime proof (the diff holds only static scans); the two container starts recorded under E2 resolve it.

Tests: this template has no local stack, so `tests.py` cannot run here and writes no gate file; the evidence is the template CI run named above.

<!-- acceptance:begin -->
Acceptance (tests, ; derived cause: infrastructure)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| TPL-CI-2-T1 | T | pass | 2026-12-22T11:14:06.862430+00:00 | operator operator; Orchestrator session 2026-12-22: accepted on template CI run 51035989406; @8fa02c1+ae2818df |  |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: MISSING: tests gate file (looked at .claude/scratch/test-gate/webapp-template/TPL-CI-2/*.json)
- Acceptance: 1 pass, 0 fail, 0 unclear (source: webapp-template/work-orders/TPL-CI-2.md, acceptance block)
- Review: claude/haiku, claude/sonnet · lenses: requirements, engineering, tests, sec_review · 43 raised · 6 accepted · worst accepted: blocker (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-TPL-CI-2-r1/collected.json, .claude/scratch/review-TPL-CI-2-r2/collected.json)
- Findings not accepted: 98915776 defect by_design; 066c428a defect incorrect; 4fd25759 defect out_of_scope; f5eae3e7 defect already_handled; 4146c640 defect out_of_scope; 141f4c30 defect out_of_scope; 3ff0d919 defect incorrect; e3e9a5e2 defect out_of_scope; fef5128d nit out_of_scope; 98ab7085 defect incorrect; 13d52ac0 unknown out_of_scope; de9f5fe6 unknown by_design; 35a827a3 unknown by_design; 3233687d unknown by_design; 96f12e87 unknown by_design; 8fc4df71 unknown by_design; d69502f3 unknown by_design; ceb52552 unknown already_handled; 7f860c04 defect already_handled; 94e1cafd defect incorrect; bc1f0ef3 defect incorrect; 15df1a7a defect out_of_scope; c678a3b8 defect out_of_scope; 448afa06 defect incorrect; 61045e0b defect incorrect; 175c9150 defect already_handled; b72e19c5 defect out_of_scope; b21eabf8 defect incorrect; 5a44a8b0 nit already_handled; 7cfa9896 defect already_handled; 27867ae6 nit by_design; cc8c22f9 nit by_design; a6ec48c6 nit by_design; 71397d7b nit by_design; 147f57ca nit already_handled; 3f4ff447 nit by_design; be124fc4 nit by_design. Reasons: the requirements lens saw only the diff (Part B, gate record and register row exist); the app Dockerfiles are WM-INF-306; the remaining test notes need contrived input or already make a test fail
- Carried: MISSING: carried.md (looked at webapp-template/work-orders/carried.md)
- Runtime/model: claude/haiku, claude/sonnet
- Part B: errors: it did not name `backend/pytest.ini`, whose explicit `testpaths` kept CI from running the new test (found by the Orchestrator in the first CI run)
- Lessons learned: an explicit pytest `testpaths` list silently skips a new test file; check the executed test names in the CI log, not the green run
<!-- closeout:end -->