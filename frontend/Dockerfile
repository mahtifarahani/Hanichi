FROM node:22-alpine AS build
WORKDIR /app

ARG NPM_REGISTRY=https://registry.npmjs.org
ARG PNPM_VERSION=10.29.1

# Install pnpm in its own cached layer so package.json changes never re-download pnpm.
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

COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=hanichi-pnpm-store,target=/pnpm/store \
    set -eu; \
    if ! pnpm install --frozen-lockfile --prefer-offline; then \
      CURRENT_REG=$(pnpm config get registry | sed 's|/$||'); \
      if [ "${CURRENT_REG}" = "https://registry.npmjs.org" ]; then \
        echo "Primary npm registry failed during pnpm install; retrying with https://registry.npmmirror.com"; \
        pnpm config set registry "https://registry.npmmirror.com"; \
        pnpm install --frozen-lockfile --prefer-offline; \
      else \
        exit 1; \
      fi; \
    fi

# Copy only Vite build inputs (not release.json or docker-entrypoint.d) so backend-only deploys
# that only update release.json reuse the cached build stage completely.
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY public ./public
COPY app ./app

# CI already runs tsc -b, oxlint and oxfmt; only emit the production bundle here.
RUN pnpm exec vite build

FROM nginx:1.29-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY --chmod=0755 docker-entrypoint.d/30-hanichi-webfonts.sh /docker-entrypoint.d/
COPY release.json /usr/share/nginx/html/release.json
