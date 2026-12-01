# @poe2-toolkit/patch-version

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/patch-version.svg)](https://www.npmjs.com/package/@poe2-toolkit/patch-version)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Tells which **Path of Exile 2** patch GGG's patch server serves right now. One
function and one CLI, no dependencies, no framework.

GGG has no HTTP endpoint and no webhook for new patches. The patch server does
announce the live version over a small TCP protocol, and this package speaks it.
Poll it from cron, a CI job or your own scheduler and compare with the version
you saw last time: when it changes, a patch is out.

## Install

```sh
npm install @poe2-toolkit/patch-version
```

Node 18+. ESM only. TypeScript types are included.

## CLI

```sh
npx @poe2-toolkit/patch-version   # -> 4.5.4.10
```

Installed as a dependency, the same command is `poe2-patch-version`.

Prints the version and exits 0, or prints the error to stderr and exits 1 when
the server can't be reached or read. A shell-only watcher is a few lines:

```sh
latest=$(npx @poe2-toolkit/patch-version) || exit 0   # server down: try again next run
[ "$latest" = "$(cat .last-patch 2>/dev/null)" ] && exit 0
echo "$latest" > .last-patch
echo "New PoE2 patch: $latest"               # notify however you like
```

## Library

```ts
import { currentPatch, resolvePatch } from '@poe2-toolkit/patch-version';

await currentPatch(); // "4.5.4.10"

// A CLI flag that takes a version or "latest":
await resolvePatch('latest'); // "4.5.4.10", asks the server
await resolvePatch('4.5.4.1'); // "4.5.4.1", no network
```

| Export | What it does |
| --- | --- |
| `currentPatch(options?)` | The version the patch server announces now. Rejects when the server misses the deadline, refuses the connection or sends something it can't read. |
| `resolvePatch(patch, options?)` | `patch` as given, or `currentPatch()` when it is `"latest"`. |
| `LATEST_PATCH` | The string `"latest"`. |
| `readCdnUrl(reply)` | The CDN base URL from a raw reply buffer, or `null` while it is incomplete. For a transport of your own. |
| `versionFromCdnUrl(url)` | `"https://patch-poe2.poecdn.com/4.5.4.10/"` -> `"4.5.4.10"`. |

`options` is `{ host?, port?, timeoutMs? }`, defaulting to
`patch.pathofexile2.com`, `13060` and 8000 ms for the whole exchange.

The version is the same string the patch CDN serves bundles under, so it plugs
straight into [`@poe2-toolkit/ggpk`](../poe2-ggpk)'s `createCdnSource({ patch })`.
Every extractor CLI in this toolkit takes `--patch latest` through it.

## How it works

Connect to the patch server, send the two-byte handshake `[0x01, 0x07]`, and the
reply carries the CDN base URL in UTF-16LE, preceded by its length in UTF-16 code
units: `https://patch-poe2.poecdn.com/4.5.4.10/`. The version is the URL's last
path segment.

The CDN keeps only the live patch. Once GGG ships an update, every older version
404s, so `latest` is usually the only value that works for long.
