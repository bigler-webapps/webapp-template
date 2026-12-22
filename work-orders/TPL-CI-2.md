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

## Completion
