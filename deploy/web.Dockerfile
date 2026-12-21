# Multi-stage web image: builds both Hanichi learner app (frontend/) and Admin Panel (admin/)
# and serves them from a single nginx container (/ and /admin/).
FROM node:22-alpine AS pnpm-base
ARG NPM_REGISTRY=https://registry.npmjs.org
ARG PNPM_VERSION=10.29.1

RUN set -eu; \
    REG="${NPM_REGISTRY%/}"; \
    if ! npm install -g "pnpm@${PNPM_VERSION}" --registry="${REG}" --fetch-retries=2 --fetch-retry-mintimeout=2000 --fetch-retry-maxtimeout=5000 --fetch-timeout=20000; then \
      if [ "${REG}" = "https://registry.npmjs.org" ]; then \
        echo "Primary npm registry unreachable; falling back to https://registry.npmmirror.com"; \
        REG="https://registry.npmmirror.com"; \
        npm install -g "pnpm@${PNPM_VERSION}" --registry="${REG}" --fetch-retries=3 --fetch-timeout=30000; \
      else \
        exit 1; \
      fi; \
    fi; \
    pnpm config set manage-package-manager-versions false; \
    pnpm config set store-dir /pnpm/store; \
    pnpm config set registry "${REG}"; \
    pnpm config set fetch-retries 5; \
    pnpm config set fetch-retry-mintimeout 5000; \
    pnpm config set fetch-retry-maxtimeout 60000; \
    pnpm config set fetch-timeout 60000

FROM pnpm-base AS build-frontend
WORKDIR /app

COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN --mount=type=cache,id=hanichi-pnpm-store,target=/pnpm/store \
    set -eu; \
    if ! pnpm install --frozen-lockfile --prefer-offline; then \
      CURRENT_REG=$(pnpm config get registry | sed 's|/$||'); \
      if [ "${CURRENT_REG}" = "https://registry.npmjs.org" ]; then \
        pnpm config set registry "https://registry.npmmirror.com"; \
        pnpm install --frozen-lockfile --prefer-offline; \
      else \
        exit 1; \
      fi; \
    fi

COPY frontend/index.html frontend/vite.config.ts frontend/tsconfig.json frontend/tsconfig.app.json frontend/tsconfig.node.json ./
COPY frontend/public ./public
COPY frontend/app ./app

RUN pnpm exec vite build

FROM pnpm-base AS build-admin
WORKDIR /app

COPY admin/package.json admin/pnpm-lock.yaml ./
RUN --mount=type=cache,id=hanichi-pnpm-store,target=/pnpm/store \
    set -eu; \
    if ! pnpm install --frozen-lockfile --prefer-offline; then \
      CURRENT_REG=$(pnpm config get registry | sed 's|/$||'); \
      if [ "${CURRENT_REG}" = "https://registry.npmjs.org" ]; then \
        pnpm config set registry "https://registry.npmmirror.com"; \
        pnpm install --frozen-lockfile --prefer-offline; \
      else \
        exit 1; \
      fi; \
    fi

COPY admin/index.html admin/vite.config.ts admin/tsconfig.json admin/tsconfig.app.json admin/tsconfig.node.json ./
COPY admin/public ./public
COPY admin/src ./src

RUN pnpm exec vite build

FROM nginx:1.29-alpine
COPY --from=build-frontend /app/dist /usr/share/nginx/html
COPY --from=build-admin /app/dist /usr/share/nginx/html/admin
COPY --chmod=0755 frontend/docker-entrypoint.d/30-hanichi-webfonts.sh /docker-entrypoint.d/
COPY frontend/release.json /usr/share/nginx/html/release.json
