# TPL-CI-1: Remove the legacy self-hosted deploy workflow from the template (pointer to WM-SEC-41, closes S265)

# A. Envelope

## Goal & expected outcome

Pointer stub for the webapp-template part of `webapp-management/work-orders/WM-SEC-41.md` (the canonical WO). The template's legacy `Deploy App` workflow runs `deploy-app` on the self-hosted `netcup-deploy` runner through the standing `tag:ci-deploy` tailnet node (S265); new apps would inherit it.

## Scope + non-goals

In scope: delete `.github/workflows/main.yml`, its structural test `.github/scripts/test_ci12_deploy_workflow.py`, and the `main.yml` line in `docs/ONBOARDING.md`.
Non-goals: everything else in the template; tenant copies are not changed.

## Tier / precondition

Tier 3 (CI, security finding). Gate #1 is the one recorded in WM-SEC-41.

## Risks

None for running apps. New apps created from the template have no deploy workflow until the ops path is adopted.

## Required tests + evidence

None: no behaviour is added. Evidence: the repo no longer contains a workflow on a self-hosted label.

## Gate record

- Gate #1 approved by the operator 2026-12-06 under WM-SEC-41 (webapp-management@2354c7d7, click in session local_1e5f212a-77db-4423-a507-983adf826bc4).

## Completion
