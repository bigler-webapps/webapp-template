# WT-SYNC-4 - Template: current shared cores with the new account, administration and sign-in pages

WO-Format: 2

# A. Envelope — authored by the Expertenchat

## Goal & expected outcome
- Goal: an app created from the template starts on the shared cores and pages that the existing apps run today. The template is on django-core-micha 3.41.4 and ui-core-micha 4.40.0; the apps are on 5.14 to 5.17 and 5.21 to 5.24.
- Expected outcome: the template runs the current cores. A person finds the own settings on «Mein Konto», whoever manages people does so on «Verwaltung», and the sign-in pages are the new ones.
- Existing capabilities: `MyAccountPage`, `PeoplePage`, `UserMenu`, `useAccountLanguage` and the sign-in pages of ui-core-micha; the account deletion of django-core-micha. kerzenziehen (KZ-UI-6) and fitness-monitor (FM-DEP-4) have made the same move.
- Package: first of two orders with TPL-CI-5, one Orchestrator session.

## Scope + non-goals
- In scope, binding criteria:
  - **F01 Cores.** django-core-micha 5.19.1 and ui-core-micha 5.26.0, or newer releases of major version 5 published by then, both in the same landing. Every step the changelogs ask of a consumer from the present versions on is done. Nothing optional is switched on (AI, billing, chat, dictation, offline use, activity counts, push).
  - **F02 Mein Konto.** `/account` shows only what a person sets for themself. A new person still goes to the welcome page first. `?tab=security`, `?from=recovery` and `?from=weak_login` open the right row.
  - **F03 Verwaltung.** `/user-management` shows Personen, Anmelderegeln and Support, each only with the right for it, with the rights of today's settings. Everybody else is led to Mein Konto, a visitor to the sign-in page, and no data about other people is loaded for them. Nobody deletes the own row or acts on a person above their own rank.
  - **F04 Addresses.** `/account?tab=users`, `?tab=invite`, `?tab=access` and `?tab=support` lead to the matching place in Verwaltung; `/profile` and `/change-password` lead to Mein Konto.
  - **F05 Header.** The shared user menu, with the entry Verwaltung for whoever has a right for it, replaces the buttons for account and sign-out. The language picker stays and uses the hook of the shared core.
  - **F06 Sign-in pages.** The new pages in the frame of the template, with the providers and registration rules of today and no logo.
  - **F07 Deleting one's own account.** On in every environment, with the confirmation, the mail code and the refusals of the core. The last active person of the administration (role admin or superuser) cannot delete the own account, also when two do it at the same moment. The onboarding guide says that a new app must name its own data there.
  - **F08 Name and privacy.** `PROJECT_NAME` is a placeholder under `app_env` in `project.yaml`, so that mails carry the app's real name. The privacy manifest names what the new cores keep in the browser.
- Prototype: no drawing of its own. `account-prototype.html@346ebd62` in `work-orders/assets/` is the accepted drawing of the shared pages, copied unchanged from fitness-monitor (commit 78dd18cd there); adopted are the scenes `konto/start`, `konto/loeschen`, `admin/personen`, `auth/login` and `auth/registrieren`, drawn there for Maana. Order, grouping and rows count; name, colours, logo, providers, people and the rows of Maana itself differ. Token deltas: none.
- Copy list (German; English and French in the same sense), beyond the names Mein Konto and Verwaltung:
  - what goes: «Dein Profil, deine Rechte und deine Einstellungen werden gelöscht.»; nothing is named as staying, because the template has no data of its own
  - last person of the administration: «Letzte Administration», «Gib zuerst einer anderen Person die Rolle Administration.», button «Zur Verwaltung»
- Replaces / removes:
  - the old page (`AccountPage`) and every use of it
  - `src/components/Users/UserListTab.jsx` and `UserInviteTab.jsx`, which nothing leads to
  - the forwarding of `/user-management` to the old page; the address now is the page
- Deliberately keeps: home page, welcome page, theme, roles and registration rules.
- Explicit non-goals / do-not-touch:
  - Deploy path, compose files, Dockerfile, CI: TPL-CI-5.
  - TPL-SPA-1 (404 for missing assets).
  - The shared cores themselves. A defect found there is reported, not worked around.
- Carried: none

## Tier · precondition / gate
- Tier: 3 (major version of both cores; a person deletes an account). Effort: 5/10.
- Precondition: none open.
- Rollback: revert the commit. Nothing is deployed from the template and it has no database with data.

## Risks
- Main risk: a wrong right or a gap in F03 or F07 is inherited by every new app. The tests of both and the security lens cover it.
- The step crosses two major versions; a removed setting or export could stay unnoticed until the first new app. The CI run covers start, checks and migrations.

## Required evidence
- V rows at 375 and 1280 px in isolated mode: Mein Konto, Verwaltung, sign-in, registration, the opened row for deleting, each beside its scene.
- Frontend tests: `src/pages/AccountHubPage.test.jsx` (F02, F04) and `src/pages/Administration.test.jsx` (F03, F04), both new; the present tests of routes, privacy, titles and kit are adapted, none is weakened.
- Backend test, new: `users/test_account_deletion.py` (only the own account and its data go; without confirmation nothing is deleted; the last active person of the administration is refused; two at the same moment leave one; the texts in three languages).
- L1, agent-run before the landing: a CI run on `ci-test/WT-SYNC-4` is green with backend, frontend, security and migration check, and its log names `test_account_deletion.py`, `test_permission_inventory.py`, `test_requirements_pinned.py` and `test_python_lock.py`. The template has no ordinary local stack, so its backend tests run there.
- No browser path beyond the present three of WT-SYNC-2, which are kept working.

---

# B. Implementation map — written by the Expertenchat — ADDRESSED TO THE IMPLEMENTER

> Map only: it names where things are, not what to write. The Envelope (Part A) is the specification.

## B. Implementation map

- Shared pages (read only): `ui-core-micha/CHANGELOG.md` from 4.40.1 (section "Moving an app over" from 5.3.0), `django-core-micha/CHANGELOG.md` from 3.41.5.
- Same move in other apps: `fitness-monitor/frontend/src/{App.jsx,components/Header.jsx,pages/{AccountHubPage.jsx,Administration.jsx,administrationRights.js}}`, `kerzenziehen/frontend/src`.
- Pins: `backend/requirements.txt`, `backend/python-lock.txt`, `frontend/package.json`, `frontend/pnpm-lock.yaml`.
- Pages and addresses: `frontend/src/App.jsx`, `frontend/src/pages/{AccountHubPage.jsx,UserManagementPage.jsx}`, `frontend/src/components/{Header.jsx,Users/}`.
- Texts: `frontend/i18n/translations.json` (de, en, fr).
- Roles and rights: `backend/backend/settings.py:50-61`, `:108`.
- Deleting the own account: contract `django-core-micha/docs/design/account-deletion.md`; same thing in `fitness-monitor/backend/users/{account_deletion.py,test_account_deletion.py}`, settings `fitness-monitor/backend/backend/settings.py:96-97`.
- Privacy: `backend/backend/privacy_manifest.py:26`, `backend/tests/test_privacy_adoption.py`; names of the new entries in `ui-core-micha/CHANGELOG.md` 5.20.0 and 5.24.0.
- Isolated test accounts: `backend/users/test_management.py` (templates `supervisor`, `collaborator`; fixture `managed-user`), tests `backend/users/test_test_management_adapter.py`; the fixture `open_registration` exists in `fitness-monitor/backend/measurements/test_management.py:104-116`.
- Name for mails: `app_env` in `project.yaml`, as in `spesix/project.yaml`. Guide: `docs/ONBOARDING.md` Phase 2.
- Present tests: `frontend/src/*.test.jsx`, `frontend/src/pages/PageTitles.test.jsx`, `frontend/tests/test-management-profiles.spec.js`.

---

# C. Orchestrator only — NOT ADDRESSED TO THE IMPLEMENTER

> **If you are the implementer reading this work order as your own specification: STOP at this line.
> Everything below describes what the Orchestrator does AFTER you finish. You do none of it — no
> reviewers, no verification run, no register edit, no commit.** You ARE the implementation
> instance described below; do NOT launch or dispatch another implementer.

## Execution directive

Dispatch per `orchestrate-codex/references/phase-dispatch.md`, two implementers (feature, tests). Pins, both lockfiles and installed packages are the Orchestrator's and come first (`python -I .claude/skills/weekly-dependencies/python_lock.py webapp-template` for the backend).

## Review routing

Tier 3: general lenses, `ui_review` and the security lens. The security lens gets F03 and F07 by name.

## Verification

`work-orders/WT-SYNC-4.acceptance.json`, all rows once after the last fix. L1 on the candidate ref; delete the ref after the landing. No SLOT is needed for `webapp-template`.

## Register + commit

Row via `wo.py`; `done` after the landing with all rows and L1 passed. Then continue with TPL-CI-5 when its precondition is met.
Report back to: local_352c82ad-06db-4503-bbca-a5a9c223d20c

## Gate record

Gate #1 approved by the operator 2027-01-01 ("Beide freigeben" in the Infra Expertenchat, on the question "Beide Aufträge für webapp-template freigeben?")

- Named in the question and approved with it: a person can delete the own account except the last one of the administration (F07); the old account page and the two unused files of the user management are removed.
- One package with TPL-CI-5, one Orchestrator session; this order comes first.

## Completion


<!-- acceptance:begin -->
Acceptance (isolated, frontend current; derived cause: none)

| ID | Type | Status | Run time | Evidence | Reason |
|---|---|---|---|---|---|
| WT-SYNC-4-V1 | V | pass | 2027-01-01 14:14 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+6324e9e8; judge claude/claude-haiku-5-5; 375px pass: The app header stands above. The heading "My account" is present, and Profile, Sign-in and Settings are separate boxes stacked on one left edge. Rows show their states, and the long e-mail wraps onto two lines but reads in full. Password and Delete account rows show no state text, which the prototype also does; I did not treat that as a failure., 1280px pass: The header stands above. Profile and Settings boxes share the same top edge, and Sign-in sits below Profile. Rows show their states and all text is complete. Password and Delete account rows show no state text, as in the prototype; I did not treat that as a failure. | 375px and 1280px: pass |
| WT-SYNC-4-V2 | V | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; judge claude/claude-haiku-5-5; 375px pass: Tabs with People open, a list of persons with role (Member, Lead), a complete "Invite" button, and the app header above., 1280px pass: Tabs with People open, a list with Name and Role columns, a complete "Invite" button, and the app header above. | 375px and 1280px: pass; earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-V3 | V | pass | 2027-01-01 14:14 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+6324e9e8; judge claude/claude-haiku-5-5; 375px pass: The app header is present, and the heading "Anmelden" is followed by labels above the fields, one magenta main button, and Google, Microsoft and Passkey provider buttons. The "Passwort vergessen? Neu setzen" line sits below the form, outside any card, since this width has no card. All text is complete., 1280px pass: The form sits in a card within the app header frame. Labels are above the fields, with one main button and the provider buttons. "Passwort vergessen? Neu setzen" and "Noch kein Konto? Registrieren" sit outside the card. All text is complete. | 375px and 1280px: pass |
| WT-SYNC-4-V4 | V | pass | 2027-01-01 14:14 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+6324e9e8; judge claude/claude-haiku-5-5; 375px pass: The registration form has the app header, a single magenta main button ("Weiter"), the Google button, and the link rows. Its visual style matches the app sign-in page at this width. All text is complete, including the wrapped description., 1280px pass: The registration form uses the same card, header, field and magenta main-button styling as the app sign-in page at this width. It has one main button, and the "Du hast schon ein Konto? Anmelden" line sits below the card. All text is complete. | 375px and 1280px: pass |
| WT-SYNC-4-V5 | V | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; judge claude/claude-haiku-5-5; 375px pass: The open row says the profile, rights and settings are deleted and cannot be undone, then states that the password and a code mailed to the account address are required, in that order, with full wording shown., 1280px pass: The open row says the profile, rights and settings are deleted and cannot be undone, then states that the password and a code mailed to the account address are required, in that order, with full wording shown. | 375px and 1280px: pass; earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-T01 | T | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; scope frontend, 1 tests, batched x6; shared batch wall 52.45s; reported test time 7.38s; files/classes: src/AppPrivacyRouting.test.jsx 0.09s, src/AuthRoutesIntegration.test.jsx 0.51s, src/kitIntegration.test.jsx 0.83s, src/pages/AccountHubPage.test.jsx 1.41s, src/pages/Administration.test.jsx 4.06s, src/pages/PageTitles.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-T02 | T | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; scope frontend, 1 tests, batched x6; shared batch wall 52.45s; reported test time 7.38s; files/classes: src/AppPrivacyRouting.test.jsx 0.09s, src/AuthRoutesIntegration.test.jsx 0.51s, src/kitIntegration.test.jsx 0.83s, src/pages/AccountHubPage.test.jsx 1.41s, src/pages/Administration.test.jsx 4.06s, src/pages/PageTitles.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-T03 | T | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; scope frontend, 1 tests, batched x6; shared batch wall 52.45s; reported test time 7.38s; files/classes: src/AppPrivacyRouting.test.jsx 0.09s, src/AuthRoutesIntegration.test.jsx 0.51s, src/kitIntegration.test.jsx 0.83s, src/pages/AccountHubPage.test.jsx 1.41s, src/pages/Administration.test.jsx 4.06s, src/pages/PageTitles.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-T04 | T | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; scope frontend, 1 tests, batched x6; shared batch wall 52.45s; reported test time 7.38s; files/classes: src/AppPrivacyRouting.test.jsx 0.09s, src/AuthRoutesIntegration.test.jsx 0.51s, src/kitIntegration.test.jsx 0.83s, src/pages/AccountHubPage.test.jsx 1.41s, src/pages/Administration.test.jsx 4.06s, src/pages/PageTitles.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-T05 | T | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; scope frontend, 1 tests, batched x6; shared batch wall 52.45s; reported test time 7.38s; files/classes: src/AppPrivacyRouting.test.jsx 0.09s, src/AuthRoutesIntegration.test.jsx 0.51s, src/kitIntegration.test.jsx 0.83s, src/pages/AccountHubPage.test.jsx 1.41s, src/pages/Administration.test.jsx 4.06s, src/pages/PageTitles.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: 51eb093+0da81ac9 |
| WT-SYNC-4-T06 | T | pass | 2027-01-01 14:10 | .claude/scratch/acceptance-WT-SYNC-4 @51eb093+0da81ac9; scope frontend, 1 tests, batched x6; shared batch wall 52.45s; reported test time 7.38s; files/classes: src/AppPrivacyRouting.test.jsx 0.09s, src/AuthRoutesIntegration.test.jsx 0.51s, src/kitIntegration.test.jsx 0.83s, src/pages/AccountHubPage.test.jsx 1.41s, src/pages/Administration.test.jsx 4.06s, src/pages/PageTitles.test.jsx 0.48s; startup is included in wall time and cannot be isolated; test times may overlap or exclude setup | earlier tree: 51eb093+0da81ac9 |
<!-- acceptance:end -->

<!-- closeout:begin -->
Close-out (generated by closeout_render.py from records; edit only outside these markers)

- Tier: 3
- Tests: gate frontend: affected set GREEN listed 9 green 9 red 0 flaky-known 0 (source: .claude/scratch/test-gate/webapp-template/WT-SYNC-4/frontend.json)
- Acceptance: 11 pass, 0 fail, 0 unclear (source: webapp-template/work-orders/WT-SYNC-4.md, acceptance block)
- Review: claude/haiku, claude/sonnet, agy/gemini-helium-high · lenses: requirements, engineering, tests, sec_review, ui_review · 26 raised · 7 accepted · worst accepted: defect (source: .claude/scratch/review-quality/ledger.jsonl, .claude/scratch/review-WT-SYNC-4-r1/collected.json, .claude/scratch/review-WT-SYNC-4-r1-patch-delta/collected.json, .claude/scratch/review-WT-SYNC-4-r1-patch-delta-a2/collected.json)
- Findings not accepted: bd1e5adc defect by_design; a3aabe3b defect already_handled; 456213d6 defect incorrect; fb93851f defect incorrect; 0458617d defect by_design; 2a86211b defect already_handled; 259d53b6 defect incorrect; d27e43b6 defect by_design; 3f97601d defect by_design; 321e5f24 defect incorrect; 4051f432 defect by_design; 3e37b3ad defect by_design; d212d306 blocker already_handled; 39064889 defect already_handled; ec902335 defect incorrect; d130cc5e defect incorrect; 98eebef4 defect incorrect; 7ea62cc1 defect by_design; aa123fef defect by_design. tab rights are checked by the shared PeoplePage itself; the rank rule is the one the live old page applied; the core refuses a second active test run; leaving never-signed-in administrators out of the count is the stricter rule of the sister app; the core already provides the sign-in pages, language sync and translations asked for; the copy that names nothing as staying is Part A; the placeholder providers reach nobody from the isolated network; the longer barrier only lets a missing lock be seen on a slow machine
- Carried: opened none; resolved none (source: webapp-template/work-orders/carried.md)
- Runtime/model: claude/haiku, claude/sonnet, agy/gemini-helium-high
- Part B: accurate
- Lessons learned: django-core-micha declares django-allauth without a lower bound, so a core bump must move the allauth pin with it (only CI showed it); privacy manifest lifetimes are limited to 60 characters and only CI checks it; V rows that show provider buttons need placeholder providers in the isolated instance.
<!-- closeout:end -->

### Completion notes

- Implementation: claude/sonnet effort medium L3, two passes (STEP-DOWN claude_subscription/sonnet); tests: claude/haiku
  effort high L2 (STEP-DOWN claude_subscription/haiku); review fixes: claude/sonnet effort medium L2; the Orchestrator
  made the allauth pin, the manifest lifetimes, three small test edits and the isolated-instance placeholders.
- L1: CI run 53143601201 on `ci-test/WT-SYNC-4-4` (snapshot 4ace54b3, the landed application state) passed backend,
  frontend, security, image build and migration check; run 53142101294 showed the four named test files in the log.
  The ref carries a suffix because deleting the earlier own ref was refused by the operator's deny rule.
- Adapter tests (not part of `testpaths`): CI run 53142374150 with the test-management settings, 11 passed.
- Dependency: django-allauth 65.19.7 -> 65.23.3, required by django-core-micha 5.19.1; release notes 65.20.0 to
  65.23.3 read (stricter reauthentication and passkey verification, security fixes; no setting of the template removed).
- Acceptance: the first run failed V1 and V3 because the isolated instance switched social sign-in off. It now
  configures placeholder providers (as in kerzenziehen); criteria unchanged. V2, V5 and the T rows keep their pass
  from the tree before that test-setting change.
- Reviews: round 1 with five lenses, two delta reviews of the later changes, no blocker accepted.
