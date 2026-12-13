# The explorer as a static site, with the passive tree extracted while the image builds. The data comes from GGG's
# patch CDN for the patch live at build time, so nothing from the game is ever committed. Build from the repo root
# (the workspace and the extractors live there):
#
#   docker build -f apps/explorer/Dockerfile .
#
# A new patch needs a build without the layer cache (Coolify: force deploy), or the extract layer is reused.

FROM node:22-bookworm-slim AS build

WORKDIR /repo

COPY . .

RUN npm ci --no-audit --no-fund

# The extractors' CLIs and the patch-version client run from their dist/. npm ci links a workspace bin only when its
# target exists, so the bins are linked again once dist/ is there.
RUN npm run build && npm rebuild --ignore-scripts

# Decoded GGPK tables for the live patch into .ggpk-extract/, then the tree with its art into public/data/tree/.
# The bundle cache starts empty here, so letting the extract reset it costs nothing.
RUN node scripts/golden-fixtures/setup.mjs \
    && npm run data -w @poe2-toolkit/explorer -- --allow-cache-reset

RUN npm run build -w @poe2-toolkit/explorer

FROM nginx:1.30.7-alpine AS run

COPY apps/explorer/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/explorer/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
