# TPL-CI-5 - Template: today's way of building and deploying an app

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: an app created from the template can be built and deployed the way all apps are today. The template has no release build and no deploy files, and its guide still names the removed action `deploy-app`.
- Expected outcome: a new app that replaces the placeholders and follows the guide gets an image from its first push to `develop`, and can be enrolled on `staging` without inventing a step.
- Existing capabilities: the action `publish-backend-image` v2.26.0; the deploy files and contract tests of the apps; the in-stack scheduler; the masking list for staging copies.
- Package: second of two orders with WT-SYNC-4, one Orchestrator session.

## Scope + non-goals
- In scope, binding criteria:
  - **R1 Release build.** The workflow of the apps with the action at v2.26.0: a build from `main` on the production slot, a build from `develop` on the other. In the template repository itself it does nothing, because that repository is marked as a template.
  - **R2 Deploy files.** One file each for staging and production, in the form the apps have, with placeholders for names, hosts and image. A contract test holds their rules. While a placeholder is left, the release build fails with a clear message before anything is published.
  - **R3 Containers.** Health check of the backend, preparation of the media folder and the unprivileged user, as in the apps.
  - **R4 Base images.** Node, pnpm, Python and the Dockerfile syntax at the versions most apps run.
  - **R5 Copy to staging.** Off by default, in both places that switch it. The text next to it says that an app is added only together with its entry in the masking list. Today the template switches an unmasked copy on for every new app.
  - **R6 Recurring jobs.** The outdated hint on host-run commands in `project.yaml` is replaced by a pointer to the in-stack scheduler.
  - **R7 Guide.** `docs/ONBOARDING.md` describes the present way from the copied template to production: placeholders, release build, enrolment in `webapp-management`, monitoring, passwords and keys, first deploy, promotion. Steps that no longer exist are gone.
- Replaces / removes: every mention of `deploy-app`; the struck-through steps of Phase 3; the hint on `scheduled_commands`.
- Explicit non-goals / do-not-touch:
  - No change in `workflow-templates`, `webapp-management` or any app.
  - The automatic restart label (`autoheal`); it was removed from the estate.
  - Shared cores and pages: WT-SYNC-4. Missing assets: TPL-SPA-1. The open carried rows on `test_python_lock.py`.
  - `webapp-management-template`: it is to be archived (WM-INF-304).
- Carried: 52d0977b (WT-SYNC-3)

## Tier · precondition / gate
- Tier: 3 (release job, its permissions and runner). Effort: 4/10.
- Preconditions: WT-SYNC-4 is landed. The first app of the weekly round from 4 January 2027 has built and deployed with v2.26.0 and the two build slots; the Infra Expertenchat gives the word.

## Risks
- Main risk: the template cannot prove the whole path, because nothing is deployed from it. A mistake shows only with the next new app. The files therefore follow a proven app closely, and the contract test checks them.
- A release build that runs in the template repository would publish a useless image. R1 and L1 cover it.

## Required evidence
- T1: a new contract test for both deploy files and the release workflow: same rules as in the apps, staging and production differ only where they must, no secret or variable left unresolved, the build refuses placeholders and the template repository is skipped.
- L1, agent-run on the landing day: the push to `main` starts no build job in the template; a CI run on `ci-test/TPL-CI-5` is green with the new base images, including the image build.
- L2, agent-run: with the placeholders filled by invented values in a scratch copy, both deploy files pass the Compose check of `webapp-management` (`compose_pin_bump.py` rules, read only).

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- Release build: `kerzenziehen/.github/workflows/release-build.yml`; version, full commit and the two slots: `work-orders/weekly-round-notes.md` in the workspace root, section "publish-backend-image v2.26.0 and the production build slot".
- Deploy files: `innoservice/deploy/{staging,production}.prebuilt.compose.yml`, `kerzenziehen/deploy/`; contract test `kerzenziehen/backend/tests/test_prebuilt_production_contract.py`.
- Compose of the template: `docker-compose.yml` (backend without health check, label `dbrecv.enable=true` on `db`); `kerzenziehen/docker-compose.yml` for health check, `init-app-volumes` and user.
- Base images: `backend/Dockerfile`, `frontend/package.json` (`packageManager`); versions in `spesix/backend/Dockerfile` and `innoservice/backend/Dockerfile`; Node 26 ships without corepack.
- Tests on the Dockerfile: `backend/tests/test_dockerfile_uv_pin_and_env_mode.py`, `backend/tests/test_python_lock.py`.
- Settings of the app: `project.yaml` (`infra.scheduled_commands` hint, `staging_refresh: true`).
- Guide: `docs/ONBOARDING.md`, `docs/DEPENDENCIES.md`.
- Sources for the guide, read only, in `webapp-management`: `docs/prebuilt-target-provider.md`, `docs/prebuilt-target-launcher.md`, `docs/operations-poller-pilot.md`, `docs/in-stack-scheduler.md`, `docs/STAGING_REFRESH_RUNBOOK.md`, `docs/credential-delivery.md`, `docs/LOCAL_PORTS.md`, `ansible/vars/staging-masking.json`.
- Environment constraints: the repository is marked as a template on GitHub; it has no ordinary local stack.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Dispatch per `orchestrate-codex/references/phase-dispatch.md`. Start only after the word of the Infra Expertenchat on the precondition. Ask it for the facts of the enrolment steps in `webapp-management` where the documents disagree.

## Review routing

Tier 3: general lenses and the security lens. Ask the security lens explicitly: can the release build run with rights or on a runner that an app's build does not have today.

## Verification

T1 via `acceptance.py` where the scope can run, otherwise in the CI run of L1 by name. L1 and L2 as described.

## Register + commit

Rows via `wo.py`; resolve the carried row at the landing. `done` after L1 and L2.
Report back to: local_352c82ad-06db-4503-bbca-a5a9c223d20c

## Gate record

Gate #1 approved by the operator 2027-01-01 ("Beide freigeben" in the Infra Expertenchat, on the question "Beide Aufträge für webapp-template freigeben?")

- Named in the question and approved with it: the copy of production data to staging is off by default for new apps (R5).
- One package with WT-SYNC-4, one Orchestrator session. Starts only after the word of the Infra Expertenchat on the precondition.

## Completion
