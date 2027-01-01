# poe2-toolkit

[![CI](https://github.com/rajtik76/poe2-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/rajtik76/poe2-toolkit/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

A TypeScript toolkit for **Path of Exile 2**. Extract typed data from the
official patch server, then use it to render the passive tree, the game's
tooltips, the equipment panel and the skills window, and to work with items and
skills as the game's rules allow: an item's mods, sockets, augments and quality,
a skill's supports and what they take of a character.

**Code only.** The repository and the npm packages contain no game data or art,
not even as test fixtures.

<p align="center">
  <a href="https://poe2-toolkit.rajtik.com"><b>&#9654; Explore what the packages produce, live: poe2-toolkit.rajtik.com</b></a>
  <br><br>
  <a href="https://poe2-toolkit.rajtik.com">
    <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tree-react-v6.0.0/explorer-demo.gif" alt="poe2-toolkit Explorer: the overview, the passive tree, an item rolled rare, the paper doll and the skills window, with the data behind each" width="720">
  </a>
  <br>
  The <b>Explorer</b> shows what the packages produce for the passive tree, classes, gems, tooltips, items, the paper doll,
  the skills window, augments and mods, stage by stage, with the code that gets it, and searches all of it. Used in production by <a href="#used-by">exile2exile</a>: <a href="https://poe2.rajtik.com/tree">poe2.rajtik.com/tree</a>
</p>

## Why this exists

Path of Exile 2's game data is raw. The official passive-tree export ships the
nodes and edges but not the orbit, sprite or zoom constants you need to draw
them. A mod is a stat id and a number until the game's description files turn it
into a line of text. An item's sockets, augments and quality each follow rules of
their own. Using any of it takes a good deal of game logic.

The tools that hold that logic today are full applications (planners) that
bundle a snapshot of game data and drift out of date; the one widely-used typed
data library, `pathofexile-dat`, extracts the tables but stops there.

This toolkit fills that gap as **libraries, not an app**:

- **Your data, your schedule.** You can update game data independently of
  package releases. When a patch lands, refresh your local tables and rerun the
  extractors.
- **Headless, any view.** `tree-core` holds the tree and its rules, `tree-scene`
  computes a positioned scene, and any framework can draw it (React, Vue, Svelte, Angular,
  plain canvas...): nothing in them is React-specific. `tree-react` is the
  React renderer the project uses, and an example of how little a view has to
  do. The same holds for the paper doll and the skills window
  (`paperdoll-scene`, `skillpanel-scene`), and for tooltips: `tooltip-core` is
  the data, `tooltip-react` one way to draw it.
- **One version.** All packages share one version number and are released
  together: install the same version of each and they fit.
- **Typed and tested.** Real TypeScript types, published to npm under semver.
  CI holds every package at 100 % test coverage, and a weekly run checks `main`
  against the last npm release on the live patch, output for output
  ([how](docs/GOLDEN_FIXTURES.md#against-the-last-release-in-ci)).

## Scope: the live game only

The toolkit follows the version of Path of Exile 2 that is live now. It reads
whatever the current patch holds and is tested against it, and nothing else:

- **No older patches.** GGG's patch server keeps only the live one, so there is
  nothing older to extract or test against.
- **No mechanics the game has dropped.** When a league ends and its mechanic
  leaves the game, the toolkit does not keep it alive: no handling for data the
  live patch no longer has, no archive of what it used to give.
- **A release fits the patch it was tested on.** An older release may still read
  a newer patch, but only the latest is kept up with the game.

## Quick start

Two steps: pull the tree data out of the patch server once, then render it.

Every package is **ESM only** and ships its TypeScript types. The extractors,
`ggpk` and `patch-version` read the patch server and write files, so they need
**Node 22+**. The `*-core`, `*-scene` and `*-react` packages use no Node API and
run in the browser too, as the Explorer does.

### 1. Extract the data

```sh
npm install @poe2-toolkit/tree-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

```ts
import { mkdir, writeFile } from 'node:fs/promises';
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractTree } from '@poe2-toolkit/tree-extractor';

// The CDN serves only the patch it is currently on, so a stale version 404s.
// Ask the patch server which one that is.
const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables the tree is built from, only the columns it reads, then
// open them as a source.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });
const source = await createCdnSource({ patch, tablesDir, cacheDir });

// `data` is the tree `data.json` payload - the input tree-core normalizes below.
const { data } = await extractTree(source);
await mkdir('./public', { recursive: true });
await writeFile('./public/data.json', JSON.stringify(data));
```

Run this once per game patch and serve the result like any other static asset.
The first run for a patch downloads the game files it reads into `cacheDir`,
several hundred MB for the tree (about 600 MB on patch 1.0.0.4.3); a second run
reads them from there.

### 2. Render it

tree-scene works out the geometry, a view draws it. Here it is React:

```sh
npm install @poe2-toolkit/tree-react @poe2-toolkit/tree-scene @poe2-toolkit/tree-core
```

```tsx
import { useEffect, useMemo, useState } from 'react';
import type { TreeData } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { TreeView } from '@poe2-toolkit/tree-react';
import { buildScene } from '@poe2-toolkit/tree-scene';

// Your own label for this tree. GGG does not store one in the file, and the
// engine only carries it through onto `TreeData.version`, so you can stamp
// saved builds with it. Path of Building calls the 1.0 tree `1_0`; the patch
// number works as well.
const TREE_VERSION = '1_0';

export function Tree() {
  const [data, setData] = useState<TreeData | null>(null);
  const [allocated, setAllocated] = useState<number[]>([]);

  // The file step 1 wrote, loaded from where it is served. GGG's shape -> the
  // engine's TreeData, once per tree.
  useEffect(() => {
    fetch('/data.json')
      .then((response) => response.json())
      .then((raw: GggTreeJson) => setData(normalizeGggTree(raw, TREE_VERSION)));
  }, []);

  // Geometry is tree-scene's job: state in, a positioned Scene out. Rebuild on edits.
  // `classId` is the class the build belongs to, a `ClassDef.id` of the tree.
  const scene = useMemo(
    () => (data ? buildScene(data, { allocation: { classId: 0, allocated } }) : null),
    [data, allocated],
  );

  if (!scene) {
    return null;
  }

  // TreeView fills its parent, so the parent needs a height of its own.
  // Omit `resources` and you get a vector render - a real tree, no art to load.
  return (
    <div style={{ height: '100vh' }}>
      <TreeView
        scene={scene}
        onNodeClick={(skill) =>
          setAllocated((a) => (a.includes(skill) ? a.filter((s) => s !== skill) : [...a, skill]))
        }
      />
    </div>
  );
}
```

That's the whole loop: **the scene says where everything goes, the view draws
it and reports clicks.** In React that view is `tree-react`; in another framework
it is yours. Add atlas `resources` for real art - see
[`tree-react`](./packages/poe2-tree-react) for graphics and the full prop list.

## Used by

**[exile2exile](https://github.com/rajtik76/exile2exile)** is a free, open-source
Path of Exile 2 companion - build planner, passive tree, loot filter generator,
and shareable builds - built on top of this toolkit's packages. It is the
toolkit's main consumer: its passive tree is `tree-core`, `tree-scene` and `tree-react`, its
tooltips `tooltip-core` and `tooltip-react`, its items `item-core`, its
equipment panel `paperdoll-core`, `paperdoll-scene` and `paperdoll-react`, and its
skills window `gem-core`, `skillpanel-scene` and `skillpanel-react`, all fed by the
extractors.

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
requirements, per-level scaling and icons, every tooltip the game draws for a
node, a gem, an augment or an item, every item made magic or rare by the game's
rules with augments in its sockets, the equipment panel with an example
character's items, the skills window with its skills, every rune, soul core and idol, every mod with its lines,
tiers and spawn weights, a search across all of it, the calls that get each, and
how it works, with links into the docs and the source. It is rebuilt from this repository on every push
and for every new game patch.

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
| [`@poe2-toolkit/ggpk`](./packages/poe2-ggpk) | Shared GGPK / patch-server access, the table export and the image decoders every extractor reuses. With `patch-version`, the only package that touches the network. | Ready |
| [`@poe2-toolkit/stat-descriptions`](./packages/poe2-stat-descriptions) | Writes a stat as the game does, by its stat description files: at a value, over a range, or as a roll with its range beside it. No dependencies, runs in a browser. | Ready |
| [`@poe2-toolkit/tree-extractor`](./packages/poe2-tree-extractor) | Builds the passive-tree data and sprite atlases from a GGPK source. | Ready |
| [`@poe2-toolkit/tree-core`](./packages/poe2-tree-core) | The passive tree as data and rules: its nodes, a build's allocation, what each node shows, what a click allocates or removes, points and weapon sets, the circle a socketed jewel draws, the stats it gives with their sources. | Ready |
| [`@poe2-toolkit/tree-scene`](./packages/poe2-tree-scene) | Headless geometry engine: tree-core's data and an allocation in, a fully positioned scene out. | Ready |
| [`@poe2-toolkit/tree-react`](./packages/poe2-tree-react) | React renderer that draws tree-scene's scene and owns pan/zoom/interaction. | Ready |
| [`@poe2-toolkit/gem-extractor`](./packages/poe2-gem-extractor) | Builds gem data and icons from a GGPK source. | Ready |
| [`@poe2-toolkit/gem-core`](./packages/poe2-gem-core) | A skill as a player has it: its support sockets, which support goes in which, the skills a meta gem takes, moving skills and supports between sockets and slots, the limits of a character's supports and the support gem capacity they take, how far a gem's level and quality go and what corruption changes of them, a quality bonus at any quality, by the game's data. | Ready |
| [`@poe2-toolkit/skillpanel-extractor`](./packages/poe2-skillpanel-extractor) | Builds the skills window and its art from a GGPK source: where each piece of a skill's row sits, its support sockets among them. | Ready |
| [`@poe2-toolkit/skillpanel-scene`](./packages/poe2-skillpanel-scene) | The skills window as a scene any view draws: a character's skills in their rows, with their supports in their sockets and the support gem capacity. No DOM. | Ready |
| [`@poe2-toolkit/skillpanel-react`](./packages/poe2-skillpanel-react) | React view of the skills window: draws skillpanel-scene's scene, its rows scrolled, skills and supports dragged between slots, sockets and meta gems, with a skill's and a support's tooltip through tooltip-react. | Ready |
| [`@poe2-toolkit/item-extractor`](./packages/poe2-item-extractor) | Builds item data and icons from a GGPK source: bases and uniques, their implicits, flask values, the skills they grant, their gear slot, sockets and quality, the most of each by every route the game has, and a unique's own jewel sockets. | Ready |
| [`@poe2-toolkit/item-core`](./packages/poe2-item-core) | An item as a player has it: which rune, soul core or idol goes in which socket, which jewel in which jewel socket, how many sockets and how much quality one item may have, a unique from an app's definition, the tags an item carries with its augments', an item put together from its parts and checked, and the stats it gives with their sources, by the game's data. | Ready |
| [`@poe2-toolkit/rune-extractor`](./packages/poe2-rune-extractor) | Builds rune / soul-core / idol data and icons from a GGPK source, with the art a socket holding each shows and the tags a warping rune gives its item. | Ready |
| [`@poe2-toolkit/mod-extractor`](./packages/poe2-mod-extractor) | Builds item-mod data - affix ranges, tiers and spawn tags, the skills a mod grants, and the stat descriptions to write a mod at its roll - from a GGPK source (the granted skills' icons its only art). Each mod's tags as the game names them. | Ready |
| [`@poe2-toolkit/mod-core`](./packages/poe2-mod-core) | The rules of modifiers over mod-extractor's data: where a mod rolls or desecration puts it (and by which Abyssal bone), the tier the game shows, which mods a magic or rare item can still take, the ways an app knows mods go on items their spawn weights keep them off (`ModSource`), and a mod's raw values back from a tooltip. | Ready |
| [`@poe2-toolkit/tooltip-extractor`](./packages/poe2-tooltip-extractor) | Builds what tooltips are drawn from: the game's text colours, keyword popups, tooltip art and UI texts. | Passive tree, gems, augments and items |
| [`@poe2-toolkit/tooltip-core`](./packages/poe2-tooltip-core) | The game's tooltips as data: a node, a gem, an augment or an item in, its text, colours, keyword links, tabs and art out. Reads an item's augments back from the "(rune)" lines of its copied text, and gives its "Grants Skill" lines, or one mod's, on their own. | Passive tree, gems, augments and items |
| [`@poe2-toolkit/tooltip-react`](./packages/poe2-tooltip-react) | React component that draws a tooltip with the game's art and colours, its tabs, keyword popups on hover; and the game's text outside a tooltip (`TooltipText`), a list of mods. | Passive tree, gems, augments and items |
| [`@poe2-toolkit/paperdoll-extractor`](./packages/poe2-paperdoll-extractor) | Builds the equipment panel (the paper doll) and its art from a GGPK source: where each slot sits, the flask and charm frames, the weapon set tabs. | Ready |
| [`@poe2-toolkit/paperdoll-core`](./packages/poe2-paperdoll-core) | The items a character wears, by the game's rules: which slot takes which item, what goes beside a two-handed weapon, the charm slots the belt opens, the stats all of it gives, and the attributes and the resistances with the tree's. | Ready |
| [`@poe2-toolkit/paperdoll-scene`](./packages/poe2-paperdoll-scene) | The paper doll as a scene any view draws: each item's art in its slot, its rune sockets with each rune's own art, its jewel sockets with each jewel's fill, the weapon set shown. No DOM. | Ready |
| [`@poe2-toolkit/paperdoll-react`](./packages/poe2-paperdoll-react) | React view of the paper doll: draws paperdoll-scene's scene, with an item's and a socketed rune's tooltip through tooltip-react. | Ready |

### Apps

Apps live in `apps/`, use the packages straight from source and are never
published to npm.

| App | What it does | Status |
| --- | --- | --- |
| [`explorer`](./apps/explorer) | Reference viewer: shows what the packages produce, raw, stage by stage, with the code that gets it. Live at [poe2-toolkit.rajtik.com](https://poe2-toolkit.rajtik.com). | An overview and ten sheets: Passive tree, Classes, Gems, Tooltips, Items, Paper doll, Skills, Augments, Mods and Search |

## How it fits together

```
                    @poe2-toolkit/patch-version     the patch the CDN serves now
                          |
                          v
                    @poe2-toolkit/ggpk              fetch + decode GGPK / patch server
                          |                         (exportTables; GgpkSource: table() / file())
     +----------+---------+-+----------+----------+----------+----------+
     v          v           v          v          v          v          v
   tree-      item-       gem-       rune-      mod-      tooltip-  paperdoll-   extraction: data in,
 extractor  extractor   extractor  extractor  extractor  extractor  extractor   typed data out
     |          |           |          |          |          |          |
     v          +-----------+----------+----------+----------+          |       items, gems, augments, mods,
 tree-core                  |                     |                     |       colours, popups, art
   |    |                   |                     |                     |
   |    |  a node           v                     v                     |
   |    +-------------> tooltip-core <------- item-core                 |       an item as a player has it:
   |                        |                     |                     |       its sockets, quality, limits
   v                        v                     v                     v
 tree-scene            tooltip-react          paperdoll-core <----------+       the items worn, by the game's rules
   |                        |                     |                     |
   |                        |                     v                     |
   |                        |                 paperdoll-scene <---------+       geometry: a scene, placed and sized
   v                        |                     |
 tree-react                 +---------------> paperdoll-react                   rendering: a scene in, pixels out
```

The skills window follows the paper doll's way: `gem-extractor` -> `gem-core` (a
skill with its supports, by the game's rules) -> `skillpanel-scene`, with
`skillpanel-extractor`'s window, drawn by `skillpanel-react`.

The rules are in the core packages, which read no file and depend on no extractor: `mod-core`
for modifiers, which `item-core` and `tooltip-core` build on, `gem-core` for gems, and
`stat-descriptions` for the words of a stat. An extractor may use a core package, never the
other way round (`npm run check:layers`).

Acquisition happens once, in `@poe2-toolkit/ggpk`. Every extractor reads from the same
source, so nothing is downloaded twice, and the extractors themselves stay
agnostic to where the bytes come from.

Each extractor returns typed data through its API or writes files to a directory
you choose through its CLI.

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
  tables, which description file a gem uses, quality, requirements, support
  sockets and which support goes with which skill.
- [Items](packages/poe2-item-extractor/DATA.md): `BaseItemTypes`, the per-class
  property tables, tags, implicits, flasks and charms, the skills a base grants,
  gear slots, uniques (which have no base in the data), flavour text and icons.
- [Mods](packages/poe2-mod-extractor/DATA.md): `Mods`, stat roll ranges, mod
  domains and generation types, ladders, families, tiers, spawn weights and the
  skills a mod grants (`ModGrantedSkills`).
- [Runes, soul cores and idols](packages/poe2-rune-extractor/DATA.md): `SoulCores`,
  per-slot effects in `SoulCoreStats`, slot categories, type, limit, the
  description from `CurrencyItems`, the socket art of `CustomSocketArt`, and art.
- [Tooltips](packages/poe2-tooltip-extractor/DATA.md): the markup colours in
  `uisettings.xml`, `KeywordPopups`, the anointment items and the tooltip art.
- [Paper doll](packages/poe2-paperdoll-extractor/DATA.md): the equipment
  panel's slots in `ItemBoxPaperDollInventoryLayout`, the weapon sets, the
  panel's art, and what was measured on the game's panel where no file places
  it.
- [Skills window](packages/poe2-skillpanel-extractor/DATA.md): which sprite of
  the UI sprite index is which piece of the window, and how their places were
  measured, as no file has them.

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
gitignored and never committed). CI skips them on every push; a weekly workflow
runs them against the last npm release:

```sh
npm run build              # bless shells out to the packages' CLIs, so build first
npm run fixtures:extract   # fetch/decode GGPK tables for the live patch
npm run fixtures:bless     # regenerate golden fixtures from the extract
npm run data:db            # a SQLite database of every table, for research
npm test
```

The extract follows whatever version the patch server is serving - the CDN keeps
only the current one, so there is nothing stable to pin to.
[docs/GOLDEN_FIXTURES.md](docs/GOLDEN_FIXTURES.md) has the details, including how
to pin a specific patch anyway and how to point the tests at a fixture layout of
your own instead.

For research into GGG's data, `npm run data:db` builds a local SQLite database of
every table a patch has, with the keys between them, a full-text index of every
string and every file path of the patch. An AI skill,
[`.ai/skills/poe2-data`](.ai/skills/poe2-data/SKILL.md), knows how to query it.
[docs/DATA_DB.md](docs/DATA_DB.md) says how it is built and used.

[Releasing a package to npm](./docs/RELEASING.md)

**AI-assisted:** written with the help of AI coding tools. I review every change
and take responsibility for all of it.

## Contributing and security

[CONTRIBUTING.md](./CONTRIBUTING.md) covers setup, CI checks and what you can
commit. Security issues go through GitHub's private advisories, not a public
issue: see [SECURITY.md](./SECURITY.md).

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
game content, data, and art are the property of Grinding Gear Games.

GGPK access builds on [`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer)
(MIT, © SnosMe). Full attribution is in [NOTICE](./NOTICE.md).

The tree export, allocation rules, gem formulas and stat descriptions follow
[Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2),
which served as the reference and the check for matching results. No Path of
Building code is included.

## License

MIT. See [LICENSE](./LICENSE).
