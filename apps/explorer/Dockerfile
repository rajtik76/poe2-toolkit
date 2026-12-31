# syntax=docker/dockerfile:1

# The explorer as a static site, with the passive tree and the gems extracted while the image builds. The data comes
# from GGG's patch CDN for the patch live at build time, so nothing from the game is ever committed. Build from the repo
# root (the workspace and the extractors live there):
#
#   docker build -f apps/explorer/Dockerfile .
#
# A new patch needs a build without the layer cache (Coolify: force deploy), or the extract layer is reused. That
# build downloads the game files afresh. A push that changes the packages or the extract scripts extracts again, from
# game files kept in a build cache that outlives the image. A push that changes only the app's own files skips the
# extract: it is copied in after it, so the extract layer stays cached.

FROM node:22-bookworm-slim AS build

WORKDIR /repo

# Only what the install, the package builds and the extract read. The rest of the app comes after the extract.
COPY package.json package-lock.json ./
COPY packages packages
COPY scripts/golden-fixtures scripts/golden-fixtures
COPY apps/explorer/package.json apps/explorer/package.json
COPY apps/explorer/scripts apps/explorer/scripts

# npm never gives up on a stalled registry connection: one hung a build for an hour, so a stall fails it instead.
RUN timeout 600 npm ci --no-audit --no-fund

# Only the packages the sheets need: the extractors and the patch-version client run from their dist/, mod-extractor's,
# item-core's and gem-core's for tooltip-core, which imports mod-extractor's rolls, item-core's sockets and gem-core's limits. npm ci links a workspace bin only when its target exists, so the bins are
# linked again once dist/ is there.
RUN npm run build:tree && npm run build -w @poe2-toolkit/gem-extractor \
    && npm run build -w @poe2-toolkit/mod-extractor \
    && npm run build -w @poe2-toolkit/item-core && npm run build -w @poe2-toolkit/gem-core \
    && npm run build -w @poe2-toolkit/tooltip-core && npm run build -w @poe2-toolkit/tooltip-extractor \
    && npm run build -w @poe2-toolkit/rune-extractor && npm run build -w @poe2-toolkit/item-extractor \
    && npm run build -w @poe2-toolkit/paperdoll-extractor \
    && npm run build -w @poe2-toolkit/skillpanel-extractor \
    && npm rebuild --ignore-scripts

# The GGPK tables the tree, gem, tooltip, rune, item, mod and paper doll extractors read, decoded for the live patch
# into .ggpk-extract/, then the tree, the gems, the tooltip data with their art, the augments, the items, the mods,
# the paper doll and the skills window (whose extractor reads no table) into public/data/.
# setup.mjs keeps the tables of the live patch already there, those of the other extractors too, and with
# --prune-cache drops the bundles of every other patch, so the cache holds one patch at a time. The extract then reads
# the bundles that are there and downloads only the ones it is missing. The cache is locked, so two builds never share it.
RUN --mount=type=cache,id=poe2-explorer-ggpk,target=/repo/.ggpk-extract,sharing=locked \
    node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor,@poe2-toolkit/gem-extractor,@poe2-toolkit/tooltip-extractor,@poe2-toolkit/rune-extractor,@poe2-toolkit/item-extractor,@poe2-toolkit/mod-extractor,@poe2-toolkit/paperdoll-extractor --prune-cache \
    && npm run data -w @poe2-toolkit/explorer

# public/data/ is in .dockerignore, so this keeps the data the extract wrote.
COPY apps/explorer apps/explorer

RUN npm run build -w @poe2-toolkit/explorer

FROM nginx:1.30.7-alpine AS run

COPY apps/explorer/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/explorer/dist /usr/share/nginx/html

EXPOSE 80

# Coolify reads these: it waits the start period, then checks up to `retries` times, `interval` apart. nginx is up in
# a second, so a short interval lets a rolling update finish in seconds instead of waiting out a 30s one.
HEALTHCHECK --interval=5s --timeout=3s --start-period=2s --start-interval=1s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
