# poe2-toolkit

[![CI](https://github.com/rajtik76/poe2-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/rajtik76/poe2-toolkit/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![code only](https://img.shields.io/badge/data-none%20bundled-brightgreen.svg)](#code-only)

A framework-agnostic toolkit for **Path of Exile 2** data. One shared layer for
reading the official GGPK / patch server, a set of extractors that turn that data
into clean, typed output, and renderers for the passive tree.

Everything here is **code**. None of it bundles game data or art.

> The only framework-agnostic, code-only **Path of Exile 2 passive tree renderer**
> on npm - a headless geometry core plus a React view, with the extractors that
> feed them. You extract the data at run time; nothing about the game is bundled.

<p align="center">
  <a href="https://poe2-toolkit.rajtik.com"><b>&#9654; Explore what the packages produce, live: poe2-toolkit.rajtik.com</b></a>
  <br><br>
  <a href="https://poe2-toolkit.rajtik.com">
    <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tree-react-v2.3.0/explorer-demo.gif" alt="poe2-toolkit Explorer: the passive tree and the class hub, each object at every stage with the code that gets it" width="720">
  </a>
  <br>
  The <b>Explorer</b> shows every node, class and ascendancy as the extractor, the core and the scene see it,
  with the code that gets it. Used in production by <a href="#used-by">exile2exile</a>: <a href="https://poe2.rajtik.com/tree">poe2.rajtik.com/tree</a>
</p>

## Why this exists

Path of Exile 2's official passive-tree export is leaner than PoE1's - it ships
the nodes and edges but not the orbit, sprite, or zoom constants you need to draw
them, so rendering it faithfully is real work. The tools that do that today are
full applications (planners) that bundle a snapshot of game data and drift out of
date; the one widely-used typed data library, `pathofexile-dat`, extracts data
but does not render.

This toolkit fills that gap as **libraries, not an app**:

- **Code only.** Nothing derived from the game is bundled - no data, no art, not
  even test fixtures. You extract on your own machine from the official patch
  server, so it stays current and legally clean.
- **Headless core, thin view.** `tree-core` computes the geometry with zero
  dependencies; `tree-react` only draws it and owns pan/zoom/clicks. Swap in your
  own view layer without touching the engine.
- **Typed and tested.** Real TypeScript types and golden / characterization tests
  against the live format, published to npm under semver.

## Quick start

Two steps: pull the tree data out of the patch server once, then render it.

Every package is **ESM only** and needs **Node 22+**; TypeScript types ship with them.

### 1. Extract the data

```sh
npm install @poe2-toolkit/tree-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

```ts
import { writeFile } from 'node:fs/promises';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { extractTree } from '@poe2-toolkit/tree-extractor';

const source = await createCdnSource({
  // The CDN serves only the patch it is currently on, so a stale version 404s.
  // Ask the patch server which one that is.
  patch: await currentPatch(),
  // pathofexile-dat's decoded <Name>.json output; producing it is a one-time
  // step, see @poe2-toolkit/ggpk for the how.
  tablesDir: './tables/English',
  cacheDir: './.cache',
});

// `data` is the tree `data.json` payload - the input tree-core normalizes below.
const { data } = await extractTree(source);
await writeFile('./data.json', JSON.stringify(data));
```

Run this once per game patch and serve the result like any other static asset.
Nothing is bundled with the packages; the bytes come from GGG at run time.

### 2. Render it

Core works out the geometry, React draws it:

```sh
npm install @poe2-toolkit/tree-react @poe2-toolkit/tree-core
```

```tsx
import { useMemo, useState } from 'react';
import { buildScene } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { TreeView } from '@poe2-toolkit/tree-react';

import rawTreeJson from './data.json';   // the file step 1 wrote

// GGG's shape -> the engine's TreeData. Once per tree version. The second
// argument is Path of Building's `treeVersion` tag for this tree - GGG does not
// store it in the file, and the engine only carries it through onto
// `TreeData.version` so you can stamp saved builds with it.
const data = normalizeGggTree(rawTreeJson, '0_5');

export function Tree() {
  const [allocated, setAllocated] = useState<number[]>([]);

  // Geometry is the core's job: state in, a positioned Scene out. Rebuild on edits.
  const scene = useMemo(
    () => buildScene(data, { allocation: { classId: 0, allocated } }),
    [allocated],
  );

  // Omit `resources` and you get a vector render - a real tree, no art to load.
  return (
    <TreeView
      scene={scene}
      onNodeClick={(skill) =>
        setAllocated((a) => (a.includes(skill) ? a.filter((s) => s !== skill) : [...a, skill]))
      }
    />
  );
}
```

That's the whole loop: **the core computes where everything goes, React draws it
and reports clicks.** Add atlas `resources` for real art - see
[`tree-react`](./packages/poe2-tree-react) for graphics and the full prop list.

## Used by

**[exile2exile](https://github.com/rajtik76/exile2exile)** is a free, open-source
Path of Exile 2 companion - build planner, passive tree, loot filter generator,
and shareable builds - built on top of this toolkit's packages. It is the
toolkit's main consumer: its passive tree is `tree-core` and `tree-react`, fed by
the extractors.

<p align="center">
  <a href="https://poe2.rajtik.com/tree">
    <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tree-react-v1.2.0/demo-v2.gif" alt="The passive tree in exile2exile, drawn by tree-core and tree-react" width="720">
  </a>
  <br>
  <a href="https://poe2.rajtik.com/tree"><b>&#9654; Try it in exile2exile</b></a>
</p>

## Live demos and patch webhook

**[poe2-toolkit.rajtik.com](https://poe2-toolkit.rajtik.com)** is the toolkit's
own reference viewer, the [`explorer`](./apps/explorer) app. It shows what the
packages produce, raw: every passive node, class and ascendancy at each stage
(the extractor's export, the core's data, the placed scene), every gem with its
requirements, per-level scaling and icons, the calls that get it, and how it
works, with links into the docs and the source. It is rebuilt from
this repository on every push and for every new game patch.

A running instance of the passive tree built from these packages is also live at
**[poe2.rajtik.com/tree](https://poe2.rajtik.com/tree)**, the same `@poe2-toolkit/*`
core and React renderer in a real app.

The same site also runs a **public patch webhook**: subscribe a URL and you get a
signed `POST` the moment a new Path of Exile 2 client version is detected on GGG's
patch server (`patch.pathofexile2.com`, polled every five minutes). No account and
no polling on your side; deliveries are HMAC-SHA256 signed so you can verify
they're genuine, and retried with backoff. Full docs at
**[poe2.rajtik.com/patch-webhook](https://poe2.rajtik.com/patch-webhook)**.

```bash
# Subscribe; your endpoint echoes the verification `challenge` to prove ownership.
curl -X POST https://poe2.rajtik.com/api/patch/subscribers \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/poe2-hook"}'
```

Once verified, every new patch triggers a `patch.released` delivery carrying the
`version` and `released_at`. See the docs for signature verification, re-verify /
unsubscribe endpoints, and retry behavior.

Rather poll yourself? `npx @poe2-toolkit/patch-version` prints the live version,
and every extractor CLI takes `--patch latest`.

## Packages

| Package | What it does | Status |
| --- | --- | --- |
| [`@poe2-toolkit/patch-version`](./packages/poe2-patch-version) | Tells which patch the patch server serves right now. A function and a CLI, no dependencies. | Ready |
| [`@poe2-toolkit/ggpk`](./packages/poe2-ggpk) | Shared GGPK / patch-server access and the format decoders (images, stat descriptions) every extractor reuses. With `patch-version`, the only package that touches the network. | Ready |
| [`@poe2-toolkit/tree-extractor`](./packages/poe2-tree-extractor) | Builds the passive-tree data and sprite atlases from a GGPK source. | Ready |
| [`@poe2-toolkit/tree-core`](./packages/poe2-tree-core) | Headless geometry engine: tree data in, a fully positioned scene out. | Ready |
| [`@poe2-toolkit/tree-react`](./packages/poe2-tree-react) | React renderer that draws what the core computed and owns pan/zoom/interaction. | Ready |
| [`@poe2-toolkit/item-extractor`](./packages/poe2-item-extractor) | Builds item data and icons from a GGPK source. | Ready |
| [`@poe2-toolkit/gem-extractor`](./packages/poe2-gem-extractor) | Builds gem data and icons from a GGPK source. | Ready |
| [`@poe2-toolkit/rune-extractor`](./packages/poe2-rune-extractor) | Builds rune / soul-core data and icons from a GGPK source. | Ready |
| [`@poe2-toolkit/mod-extractor`](./packages/poe2-mod-extractor) | Builds item-mod data - affix ranges, tiers and spawn tags - from a GGPK source (data only). | Ready |
| [`@poe2-toolkit/tooltip-extractor`](./packages/poe2-tooltip-extractor) | Builds what tooltips are drawn from: the game's text colours, keyword popups, tooltip art and UI texts. | Passive tree, gems and augments |
| [`@poe2-toolkit/tooltip-core`](./packages/poe2-tooltip-core) | The game's tooltips as data: a node, a gem or an augment in, its text, colours, keyword links, tabs and art out. | Passive tree, gems and augments |
| [`@poe2-toolkit/tooltip-react`](./packages/poe2-tooltip-react) | React component that draws a tooltip with the game's art and colours, its tabs, keyword popups on hover. | Passive tree, gems and augments |

### Apps

Apps live in `apps/`, use the packages straight from source and are never
published to npm.

| App | What it does | Status |
| --- | --- | --- |
| [`explorer`](./apps/explorer) | Reference viewer: shows what the packages produce, raw, stage by stage, with the code that gets it. Live at [poe2-toolkit.rajtik.com](https://poe2-toolkit.rajtik.com). | Passive tree, Classes, Gems and Tooltips sheets built; items and search next |

## How it fits together

```
                    @poe2-toolkit/ggpk          fetch + decode GGPK / patch server
                          |                     (GgpkSource: table() / file())
        +-----------+-----------+-----------+-----------+-----------+
        v           v           v           v           v           v
     tree-       item-       gem-        rune-        mod-       tooltip-     extraction: data in, typed data out
   extractor   extractor   extractor   extractor    extractor   extractor
        |                                                           |
        v                                                           v
   tree-core  -->  tree-react                                  tooltip-core  -->  tooltip-react
        |                                                           ^
        +-----------------------------------------------------------+
                         a node in, its tooltip out              rendering: data in, pixels out
```

Acquisition happens once, in `@poe2-toolkit/ggpk`. Every extractor reads from the same
source, so nothing is downloaded twice, and the extractors themselves stay
agnostic to where the bytes come from.

## Game data map

There is no published description of how Path of Exile 2 lays out its data:
which tables and files hold what, what the columns mean, how they join and
where the art is. Each extractor documents the part it reads, checked against
the live patch:

- [Basics](packages/poe2-ggpk/DATA.md): fetching files from the patch CDN,
  the bundle index, reading tables, stat description files, DDS and sprite
  images. Shared by everything below.
- [Passive tree](packages/poe2-tree-extractor/DATA.md): the `.psg` graph,
  `PassiveSkills`, variant nodes, classes, ascendancies and the tree's art.
- [Gems](packages/poe2-gem-extractor/DATA.md): `SkillGems` through
  `GemEffects` and `GrantedEffects` to `ActiveSkills`, per-level and stat-set
  tables, which description file a gem uses, quality and requirements.
- [Items](packages/poe2-item-extractor/DATA.md): `BaseItemTypes`, the per-class
  property tables, tags, uniques (which have no base in the data), flavour text
  and icons.
- [Mods](packages/poe2-mod-extractor/DATA.md): `Mods`, stat roll ranges, mod
  domains and generation types, ladders, families, tiers and spawn weights.
- [Runes and soul cores](packages/poe2-rune-extractor/DATA.md): `SoulCores`,
  per-slot effects in `SoulCoreStats`, slot categories, type, limit, the
  description from `CurrencyItems`, and art.

## <a name="code-only"></a>Code only - no game data

These packages ship code, not data. Each extractor either **returns formatted,
typed data** to the caller or, via its CLI, **writes to a configurable output
directory**. Nothing derived from the game is stored in this repository: not
data, not art, not even test fixtures. The 1:1 verification fixtures live outside
the repo and are located at test time through environment variables.

## Develop

This is an npm-workspaces monorepo.

```sh
npm install        # link all packages
npm run build      # build in dependency order
npm run typecheck
npm run lint
npm test
```

The unit tests run without any game data. The integration and 1:1 verification
tests need a local GGPK extract and golden fixtures (both generated locally,
gitignored, never committed or run in CI):

```sh
npm run build              # bless shells out to the packages' CLIs, so build first
npm run fixtures:extract   # fetch/decode GGPK tables for the live patch
npm run fixtures:bless     # regenerate golden fixtures from the extract
npm test
```

The extract follows whatever version the patch server is serving - the CDN keeps
only the current one, so there is nothing stable to pin to.
[docs/GOLDEN_FIXTURES.md](docs/GOLDEN_FIXTURES.md) has the details, including how
to pin a specific patch anyway and how to point the tests at a fixture layout of
your own instead.

**AI-assisted:** written with the help of AI coding tools. I review every change
and take responsibility for all of it.

## Contributing and security

[CONTRIBUTING.md](./CONTRIBUTING.md) covers the setup, the CI gate and the one
hard rule (no game data in the repository, ever). Security issues go through
GitHub's private advisories, not a public issue: see [SECURITY.md](./SECURITY.md).

## Release

To release a package, bump its version in `packages/<pkg>/package.json` and
write the changes since its last release under `## [<version>]` in
`packages/<pkg>/CHANGELOG.md`, in the same commit. Push it to `main`.

A push that changes a package version runs `.github/workflows/release.yml`,
once however many packages it bumps. It builds and tests the workspaces,
publishes the versions missing from npm in dependency order, then tags each one
`<package>-v<version>` and publishes its GitHub Release with that changelog
section as the notes. A version without changelog notes stops the run before
anything is published. Versions already on npm and already released are skipped,
so rerunning a partial release is safe. The Actions tab also allows releasing a
single package or a dry run.

Each npm package needs its own saved **Trusted Publisher** connection in its
Settings tab: GitHub Actions, owner `rajtik76`, repository `poe2-toolkit`, workflow
filename `release.yml`, and an empty environment. Enable **Allow npm publish**
for automatic publication. **Allow npm dist-tag** is not required. Publishing
access can remain **Require two-factor authentication and disallow bypass 2fa
tokens**. Use **Set up connection** in the Trusted Publisher form and complete
2FA; **Update Package Settings** saves the separate publishing access settings.
No npm token is needed in GitHub secrets.

## Acknowledgements

1. **Grinding Gear Games.** Thank you for Path of Exile and Path of Exile 2, the
   best games since the days of the Amiga 500.
2. **Path of Building Community.** Thank you from the bottom of my heart to the
   whole Path of Building team and to every single member of the community
   around Path of Exile 1 and Path of Exile 2. Without you, this project would
   never have existed.
3. **SnosMe.** Thank you for the amazing work on
   [`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer), the package
   that makes extracting the game data possible.
4. **Everyone else.** Thank you to everyone who helps make this repository
   better, and for every piece of feedback.

## Attributions and legal

This is an unofficial, fan-made project. It is **not** affiliated with, endorsed
by, or sponsored by Grinding Gear Games.

"Path of Exile" and "Path of Exile 2" are trademarks of Grinding Gear Games. All
game content, data, and art are the property of Grinding Gear Games. This toolkit
contains none of it; it reads data at run time from the official patch server
(or your own game files) and hands back the decoded result.

GGPK access builds on [`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer)
(MIT, © SnosMe). Full attribution is in [NOTICE](./NOTICE.md).

The tree export, allocation rules, gem formulas and stat descriptions follow
[Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2),
which served as the reference and the check for matching results. No Path of
Building code is included.

## License

MIT. See [LICENSE](./LICENSE).
