#!/usr/bin/env bash
# Manual fallback for the Release workflow: publish every package whose current version is not on npm yet, in
# dependency order, from this machine.
#
# Prerequisites (one-time, manual):
#   1. Create the npm org "poe2-toolkit" at https://www.npmjs.com/org/create
#      (free for public packages).
#   2. Authenticate this machine:  npm login
#
# Then run:  bash scripts/publish-all.sh [--package <name>] [--dry-run]
#   <name> is the short name, without the poe2- prefix: --package tree-core
#
# The package order, the "already on npm" check and the publish itself live in publish-changed.mjs, which the Release
# workflow runs too.
set -euo pipefail

cd "$(dirname "$0")/.."

echo "Building all packages first..."
npm run build

node scripts/publish-changed.mjs "$@"
