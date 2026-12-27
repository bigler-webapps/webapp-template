# syntax=docker/dockerfile:1.24

# --- Stage 1: Frontend Build ---
FROM --platform=$BUILDPLATFORM node:24.15.0-alpine AS frontend_build

WORKDIR /app

ARG VITE_APP_MUI_LICENSE_KEY
ENV VITE_APP_MUI_LICENSE_KEY=$VITE_APP_MUI_LICENSE_KEY

# Pin pnpm version to the one declared in frontend/package.json
RUN corepack enable && corepack prepare pnpm@11.5.1 --activate

COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml frontend/.npmrc ./
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install

COPY frontend/ ./
ENV NODE_ENV=production
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm run build


# --- Stage 2: Python / Django base (deps + source, no frontend/collectstatic) ---
FROM python:3.14-slim AS backend_base

RUN rm -f /etc/apt/apt.conf.d/docker-clean; \
    echo 'Binary::apt::APT::Keep-Downloaded-Packages "true";' > /etc/apt/apt.conf.d/keep-cache

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get upgrade -y && \
    apt-get install -y --no-install-recommends \
    netcat-openbsd \
    gettext \
    libraqm0 \
    fonts-liberation \
    fontconfig \
    fonts-dejavu \
    procps \
    curl

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN addgroup --system --gid 1000 deploy && \
    adduser --system --uid 1000 --ingroup deploy --home /app deploy

WORKDIR /app/backend

# uv is pinned to an exact version and its multi-arch index digest. Bump both
# deliberately: check https://github.com/astral-sh/uv/releases, then run
# `docker buildx imagetools inspect ghcr.io/astral-sh/uv:<version>`.
COPY --from=ghcr.io/astral-sh/uv:0.14.0@sha256:63f073253f2826c7776cfd6072c08003422c4ada0ed87c7edc734ad2358f2c7f /uv /bin/uv
ENV UV_SYSTEM_PYTHON=1

COPY backend/requirements.txt backend/python-lock.txt ./

ARG UV_FLAGS=""
# Every install step is limited to python-lock.txt: the build stops on a pin that differs from the
# list, a package missing from it, a wrong checksum or a source-only package. The command in the
# header of python-lock.txt renews the list.
RUN --mount=type=cache,target=/root/.cache/uv \
    uv pip install ${UV_FLAGS} --require-hashes --only-binary :all: -r requirements.txt -c python-lock.txt

COPY --chown=deploy:deploy backend/ ./


# --- Stage 3a: CI test target (CI-6) — pytest needs deps + source only, not the
# frontend static/collectstatic below. Building with `--target backend_test`
# skips the frontend_build stage entirely and stops here. ---
FROM backend_base AS backend_test

COPY backend/requirements-test.txt ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv pip install ${UV_FLAGS} --require-hashes --only-binary :all: -r requirements-test.txt -c python-lock.txt


# --- Stage 3b: final deployed image — adds frontend static + collectstatic ---
FROM backend_base AS final

COPY --chown=deploy:deploy --from=frontend_build /app/build/static/ ./static/
COPY --chown=deploy:deploy --from=frontend_build /app/build/index.html ./templates/index.html

RUN mkdir -p media static staticfiles && chown -R deploy:deploy media static staticfiles

USER deploy

# ENV_TYPE=local applies to this build step only: it sets IS_LOCAL=True, so the
# non-local env guards (DJANGO_SECRET_KEY, EMAIL_HOST/PASSWORD, …) are skipped
# while the build has no secrets. Do not turn it into an ENV instruction: the
# image carries no ENV_TYPE, so a container without a runtime value behaves as
# production. Runtime: generate-env writes ENV_TYPE to .env (compose env_file);
# the local stack sets ENV_TYPE=local in docker-compose.local.yml.
RUN ENV_TYPE=local python manage.py collectstatic --noinput

EXPOSE 8000
# Several worker processes, so concurrent requests
# use more than one of the host's cores (each worker has its own GIL). Memory,
# not cores, is the binding constraint -- GUNICORN_WORKERS defaults to 2 and is
# overridable without a rebuild.
# uvicorn's ProxyHeadersMiddleware only trusts X-Forwarded-* from peers
# matching --forwarded-allow-ips, which defaults to 127.0.0.1 -- currently
# inert since Traefik reaches this container over the `proxy` docker network,
# not loopback (equivalent to daphne, which never read forwarded headers at
# all). Do NOT widen forwarded-allow-ips without pinning it to Traefik's
# actual network identity, or any other container on that network could spoof
# X-Forwarded-Proto/-For into the ASGI scope.
CMD ["sh", "-c", "exec gunicorn -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000 --workers ${GUNICORN_WORKERS:-2} backend.asgi:application"]
