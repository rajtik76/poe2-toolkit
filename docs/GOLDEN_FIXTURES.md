# Golden fixtures: generating your own

The characterization and 1:1 verification tests compare the extractors' output
against a blessed "golden" copy of that output. Those fixtures derive from GGG
game data, so they are not part of this repository and are never committed
(see [the contribution
rule](../CONTRIBUTING.md#the-one-hard-rule-no-game-data)) - the tests locate
them through environment
variables (or, absent those, gitignored default locations under the repo root)
and skip when neither is present. CI skips them on every push; the weekly
[Golden workflow](#against-the-last-release-in-ci) generates them on a
throwaway runner and runs them there.

Nothing about the fixtures is secret. `scripts/golden-fixtures/setup.mjs`
regenerates the whole thing from the official patch server - no other project
or manual GGPK dump needed.

## Quick start

```sh
npm run build                # the patch resolver and the CLIs the bless step runs
npm run fixtures:extract     # fetch/decode GGPK tables for the live patch
npm run fixtures:bless       # regenerate golden fixtures from the extract
npm run ci
```

That's it - `fixtures:extract` and `fixtures:bless` write to `.ggpk-extract/`
and `.golden-fixtures/` at the repo root (both gitignored), and every test
suite defaults to those locations, so `npm run ci` (or `npm test`) picks them
up with no environment variables to set.

## What it costs

Worth knowing before you start, because this is not a small `npm run`:

| Step | Downloads | Leaves on disk | Time |
|---|---|---|---|
| `fixtures:extract` | ~190 MB of table bundles | `tables/` 52 MB + `.cache/` 190 MB | ~5 s |
| `fixtures:bless`, cold cache | ~600 MB more, mostly sprite and DDS art pulled on demand | `.cache/` grows to ~790 MB, `.golden-fixtures/` 155 MB | ~64 s |
| `fixtures:bless`, cache already warm | nothing | unchanged | ~54 s |

So budget **~1 GB** of disk for the pair: ~845 MB in `.ggpk-extract/` and ~155 MB
in `.golden-fixtures/`. Most of it is the bundle cache the bless step fills, not
the tables the extract step decodes.

The cache lives in a `<patch>/` subdirectory, and nothing removes the folder of
an older patch on its own: run the script with `--prune-cache` to drop every
other patch's, or the directory grows by most of a gigabyte with every game
patch. Both directories are gitignored and throwaway: delete them and re-run to
start over.

Measured 2026-08-15 against patch 4.5.4.10, on an Apple Silicon Mac with a fast
connection. The download figures are stable; the times are not, and a slower link
will move them a lot, since almost all of it is waiting on the CDN.

## What the script does

Both npm scripts are the same entry point: `fixtures:extract` is
`node scripts/golden-fixtures/setup.mjs`, and `fixtures:bless` is that plus
`--bless`. What it does:

1. Works out which patch to extract. By default (`"patch": "latest"` in
   `scripts/golden-fixtures/config.json`) it asks the patch server what is
   live right now; `--patch <version>` or a literal version in `config.json`
   overrides that. See [Why there is no fixed pin](#why-there-is-no-fixed-pin).
2. Decodes the tables of every extractor in this repo, or of the packages
   `--tables-from` names, only the columns each lists in its `GGPK_COLUMNS`,
   with `@poe2-toolkit/ggpk`'s `exportTables`, from the official patch server
   (`.ggpk-extract/tables/English/*.json`). The package decodes only what the
   extract lacks and records what it holds (`tables/English/_export.json`):
   for the same patch the tables already there stay, so a run for a few
   extractors takes nothing from the others, and a run with nothing missing
   decodes nothing and needs no network. A new table schema or package
   version decodes the whole extract again; a new patch starts it again, its
   tables removed and only what this run asks for decoded. `--redecode`
   decodes the whole extract again on demand, after a change to the decoder
   in this working copy. A run that fails leaves the extract as it was.
   An extract from before the package kept a record loses its unrecorded
   tables once, after the first run that succeeds. See "Decoding the
   tables" in the package's README for the rules.
   `.ggpk-extract/config.json` gets a copy of that record (patch, schema,
   tables) for the suites and the explorer.
3. The bundle cache (`.ggpk-extract/.cache/`) is filled on the way; raw files
   and sprites are fetched into it on demand. It keeps one folder per patch,
   with the table schema the patch was first decoded with (`schema.json`), so
   decoding it again gives the same tables. `--prune-cache` removes the
   folders of every other patch (the package's `pruneCache`).
   `--refresh-schema` fetches the latest schema in its place, for when
   dat-schema fixes a column of that patch, or names one an extractor starts
   to read only after the patch was first decoded (the error of a table that
   fails with the kept schema says so); a newer build decodes the extract
   again, and is kept only once every table of it decodes.
4. With `--bless`, also runs every extractor's own CLI (`poe2-item-extract`,
   `poe2-gem-extract`, `poe2-rune-extract`, `poe2-mod-extract`,
   `poe2-tooltip-extract`, `poe2-tree-extract`) against that extract and writes
   their output into `.golden-fixtures/` - `data/` for the item/gem/rune/mod/tooltip
   JSON, `tree/` for
   the passive tree's `data.json` and rendered art. For the art, only a
   SHA-256 per PNG (`tree/png.sha256`) is what the tests actually pin; the
   pixels themselves never need to leave your machine. With `--bless-release`
   as well, the CLIs of the last npm release do it in place of this working
   copy's (see [Against the last release in CI](#against-the-last-release-in-ci)).

Re-run with `--bless` any time you want to update the fixtures to a new patch
(pass `--patch`) or to re-baseline after an intentional pipeline change:

```sh
node scripts/golden-fixtures/setup.mjs --patch latest --bless
```

Since nothing under `.golden-fixtures/` is committed, "re-blessing" has no
review step of its own - the tests it feeds simply compare against whatever
you last generated, on your own machine.

## Against the last release in CI

`.github/workflows/golden.yml` runs every Monday and by hand (Actions, Golden,
Run workflow). It builds this working copy, extracts the live patch, blesses it
with `--bless-release` and runs `npm test`. `--bless-release` installs the
extractors of the last npm release into a temporary folder and blesses with
their CLIs in place of this working copy's, so the suites answer one question:
does `main` still give what the release gives, on today's patch?

A field newer than the release is compared on its own in the suites, never left
to fail, so a red run is a change in data the release already had. That is a
regression, or a change on purpose that the next release carries; either way it
is worth reading before the release.

A last step compares every base's item tags with a fresh clone of
[Path of Building](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2)
(`pobTags.test.ts` in `poe2-item-extractor`). Path of Building lags a new patch
by a few days, so a mismatch there marks the step and leaves the run green.

The game data stays on the runner, which GitHub throws away after the run: the
workflow keeps no cache and uploads no artifact. The paths come from the env
vars below, pointed at the runner's temporary folder.

To run the same check on your machine, without touching your own fixtures:

```sh
export POE2_GGPK_EXTRACT=/tmp/poe2-golden/extract
export POE2_DATA_GOLDEN=/tmp/poe2-golden/data
export POE2_TREE_GOLDEN=/tmp/poe2-golden/tree
export POE2_TREE_DATA=/tmp/poe2-golden/tree/data.json
npm run build
node scripts/golden-fixtures/setup.mjs --bless --bless-release
npm test
```

## A database of every table, for research

The extract holds only the tables the extractors read. For research into GGG's
data, `--db` builds a SQLite database of every table the patch has (about 1100),
with the keys between them, a full-text index of every string and every file
path of the bundle index:

```sh
node scripts/golden-fixtures/setup.mjs --db   # or: npm run data:db, after an extract
node scripts/golden-fixtures/setup.mjs --db --force-db   # build it again, though it is current
node scripts/data-db/query.mjs "SELECT tbl, col, row FROM _text WHERE _text MATCH 'soul'"
```

It goes to `.ggpk-extract/db/<patch>/poe2.db` (about 800 MB, the tables it is
built from beside it), one folder per patch, so two patches compare. A database
of the same patch, schema and layout is kept: a second run costs a second. The
skill [`.ai/skills/poe2-data`](../.ai/skills/poe2-data/SKILL.md) describes its
tables, recipes and pitfalls; Claude Code loads it from `.claude/skills/`.
Node's own `node:sqlite` builds it (Node 22.13 on); nothing is installed.

## Test env vars (for a custom layout)

Every gated test suite falls back to the locations above, but you can point
them elsewhere. `setup.mjs` reads the same variables, so it writes the extract
and the golden data where the suites then look:

| Variable | Points at | Used by |
|---|---|---|
| `POE2_GGPK_EXTRACT` | a GGPK extract (decoded tables + bundle cache) | regeneration tests in every extractor package, and the tests of `poe2-item-core` and `poe2-paperdoll-core` against the real data |
| `POE2_DATA_GOLDEN` | a directory of golden `items.json` / `gems.json` / `runes.json` / `mods.json` / `tooltips.json` / `paperdoll.json` | characterization tests in item/gem/rune/mod/tooltip/paperdoll extractors |
| `POE2_TREE_GOLDEN` | a directory of blessed tree-extractor output | golden-contract and 1:1 art tests in `poe2-tree-extractor` |
| `POE2_TREE_DATA` | a tree `data.json` | geometry tests in `poe2-tree-core` |
| `POE2_POB_DIR` | a clone of Path of Building PoE2 (only its `src/Data/Bases` is read) | the item tags check in `poe2-item-extractor` |

## Why there is no fixed pin

The patch CDN serves **only the version the game is on right now**. There is no
archive: the moment GGG ships an update, every older version 404s. So a patch
hard-coded in `config.json` does not stay reproducible - it simply stops working,
usually within days, and the failure looks like a broken download rather than a
stale pin.

That is why the default is `"patch": "latest"`. The script resolves the live
version with [`@poe2-toolkit/patch-version`](../packages/poe2-patch-version),
which speaks GGG's patch-server protocol: a two-byte handshake on
`patch.pathofexile2.com:13060`, whose reply carries the CDN URL. Then it
extracts that version. You can still pass `--patch <version>` when you need
a specific one, and it will work for exactly as long as the CDN still has it.

Resolve it yourself any time, after `npm run build`:

```sh
node packages/poe2-patch-version/dist/cli.js   # -> 1.0.0.4.3, the live patch
```

The resolved version is recorded beside the tables (`_export.json`, copied to
`.ggpk-extract/config.json`), so a later run knows whether the extract on disk
matches the patch now being asked for, and decodes again only when it does
not. Beside it, `schemaCreatedAt` says which dat-schema build decoded the
tables (seconds since 1970, as the schema file has it).

## Two caveats

- The fixtures are tied to the patch they were generated from. Because the
  default resolves to whatever is live, a new game patch means the next run
  extracts something different - `--bless` again; a version mismatch shows up
  as wholesale differences, not subtle ones.
- Blessing output you just generated proves reproducibility, not correctness.
  The fixtures earn their value the moment they are older than the change you
  are testing, which is why the Golden workflow blesses with the last release
  rather than with the code under test.
