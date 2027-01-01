# Carried findings

Accepted or real review findings that a WO deliberately did not fix (`orchestrate-codex` → "Record the disposition"). One line per finding; no register row and no WO of its own. The operator decides when collected items are built; a finding that causes observed harm becomes a regular defect WO. Remove a line when it is built or dropped, naming the WO or reason in the commit.

| Date | Source WO | File | Finding | Severity |
|---|---|---|---|---|
| 2026-12-27 | TPL-CI-4 | backend/tests/test_python_lock.py | The Dockerfile check does not see a `UV_`/`PIP_` setting made by `export` inside a `RUN` step, so such a step could widen the install and pass. Same test in kerzenziehen (KZ-CI-9). | defect |
| 2026-12-27 | TPL-CI-4 | backend/tests/test_python_lock.py | The check drops every `RUN --mount=...` option unread, so a mount over `python-lock.txt` or a uv config file would pass. Same test in kerzenziehen. | defect |
| 2026-12-27 | TPL-CI-4 | backend/tests/test_python_lock.py | A later directory `COPY` can overwrite `python-lock.txt` or add a `uv.toml` without failing the check. Same test in kerzenziehen. | defect |
| 2026-12-27 | TPL-CI-4 | backend/tests/test_python_lock.py | The self-check of the pin comparison never exercises a requirement that is not an exact pin. Same test in kerzenziehen. | nit |
| 2026-12-30 | WT-SYNC-3 | docs/ONBOARDING.md | The onboarding text still tells a new app to pin `deploy-app@vX.Y.Z` of workflow-templates; the action is removed with v2.25.0 (WFT-CI-70). | nit |
| 2027-01-01 | WT-SYNC-4 | backend/backend/settings.py | The template replaces the `MIDDLEWARE` list of the core and leaves out `django_core_micha.auditlog.middleware.AuditlogActorMiddleware`, so the audit log of a new app falls back to fields of the changed record and often names no acting person. Extend the list of the core instead of replacing it. | defect |
