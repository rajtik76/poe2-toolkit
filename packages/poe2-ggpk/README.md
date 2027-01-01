# @poe2-toolkit/ggpk

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/ggpk.svg)](https://www.npmjs.com/package/@poe2-toolkit/ggpk)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com)**: every sheet is built from what this package reads.

Shared access layer for **Path of Exile 2**'s official GGPK / patch server. It
fetches and decodes game tables and raw files, decodes the GGPK image and
stat-description formats, and hands the result back to you as plain data.

This is the foundation every PoE2 data extractor in this toolkit builds on. It is
the only package that talks to the network (apart from
[`@poe2-toolkit/patch-version`](../poe2-patch-version), which it uses to resolve
`--patch latest`), so the extractors stay agnostic to
where their bytes come from.

**Code only.** This package contains no game data or art. The built-in source
reads decoded JSON tables from disk and fetches missing bundles from the patch
CDN.

## Install

```sh
npm install @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

Everything is built around one small interface, the boundary an extractor
depends on and the only thing that knows where bytes come from:

```ts
interface GgpkSource {
  /** Decoded rows of a GGPK data table, e.g. "PassiveSkills", in table order. */
  table(name: string): Promise<TableRow[]>;
  /** Raw bytes of a GGPK file by logical path, or null if it cannot be served. */
  file(path: string): Promise<Uint8Array | null>;
}
```

An extractor asks a `GgpkSource` for tables and files. Whether those come from
the patch CDN, a local game install, or a pre-extracted cache is the source's
concern, never the extractor's. The interface is dependency-free on purpose: an
extractor that imports only the type pulls in none of the acquisition stack.

## The default source: the patch CDN

`createCdnSource` is the batteries-included `GgpkSource`. It serves tables from a
directory of decoded JSON files, which `exportTables` writes, and pulls raw
files and sprites from the patch CDN on demand, caching them on disk.

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';

const patch = await currentPatch();   // the patch the CDN serves right now
const tablesDir = './tables/English'; // the decoded <Name>.json files
const cacheDir = './.cache';          // where downloaded bundles are cached

await exportTables({ patch, tables: ['Characters'], tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const characters = await source.table('Characters');
const psg = await source.file('metadata/passiveskillgraph.psg');
```

The tables are decoded again for every patch: see
[Decoding the tables](#decoding-the-tables). Creating the source loads the
bundle index, from the cache or the CDN; table reads only touch local disk.

`cdnHost` is optional and defaults to the PoE2 patch server
(`https://patch-poe2.poecdn.com`); override it to point at a mirror. The bundle
cache lives in a `<patch>/` subdirectory of `cacheDir`.

`fetchTimeoutMs` is optional too, 30 000 by default: how long a download may go
without data, waiting for the CDN to answer or between two chunks of the body,
before it is given up. It is not a limit on the whole download, so a slow line
still fetches the bundle index (over 100 MB). A download that times out, drops
its connection or gets a 5xx, 429 or 403 is tried six times in all, with waits
of 1, 3, 10, 30 and 60 seconds between the attempts: right after a patch the CDN
refuses some files for a while. The error then names the file
(`CDN timeout _.index.bin: no data for 30000 ms`). Any other status, such as the
404 of a patch no longer served, fails at once.

On top of `GgpkSource`, the CDN source adds image fetching for art-heavy
extraction:

```ts
interface GgpkImageSource {
  /** Decode a DDS by its GGPK path (BC1/BC2/BC3/BC7, uncompressed RGBA8/BGRA8) to straight alpha, cached. */
  dds(path: string): Promise<RgbaImage | null>;
  /** Resolve a UIImages logical name to its backing DDS and rect. */
  resolveSprite(name: string): Promise<SpriteRef | null>;
  /** A UIImages sprite decoded and cropped to its rect. */
  uiSprite(name: string): Promise<RgbaImage | null>;
}
```

`createCdnSource` takes `CdnSourceOptions` and returns a `CdnSource`
(`GgpkSource & GgpkImageSource`); `resolveSprite` yields a `SpriteRef` (a backing
DDS path plus a sub-rect). These, along with `TableRow`, are exported - see the
exported types for full field docs.

## Decoding the tables

`exportTables` decodes game tables into the `<Name>.json` files
`createCdnSource` serves. It reads the same bundle cache through the same
loader, so the tables and the files come from one patch and nothing is
downloaded twice.

The list of tables here is the tree extractor's, so this example needs
`@poe2-toolkit/tree-extractor` installed as well:

```ts
import { exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';

await exportTables({
  patch: await currentPatch(),
  tables: GGPK_COLUMNS,
  tablesDir: './tables/English',
  cacheDir: './.cache',
});
```

| Option | |
| --- | --- |
| `patch` | The patch to read, the same one you give `createCdnSource`. |
| `tables` | The tables to decode. Every extractor exports the columns it reads per table as `GGPK_COLUMNS`. `{ name, columns }` decodes only those columns, so a column nobody reads cannot fail the export; a name alone decodes every column the schema names, except one of a type this reader does not know and the columns after it (the schema has no such type today). A table asked for more than once is decoded once, with every request's columns: `mergeTableRequests` does that merge on its own. Asked for whole by one request and by columns by another, it is decoded whole and the named columns must be there; pass the requests as they come, as a list merged beforehand no longer says which columns were named. |
| `tablesDir` | Where the files go, the `tablesDir` of `createCdnSource`. Created when missing. What it holds is recorded there as `_export.json`. |
| `cacheDir`, `cdnHost`, `fetchTimeoutMs` | As for `createCdnSource`. The table schema a patch is decoded with is kept there too. |
| `refreshSchema` | Decode with dat-schema's latest build in place of the one this package ships. Off by default. |
| `redecode` | Decode every table the folder holds again, as after a change to the decoder. Off by default. |

It resolves to `{ schemaCreatedAt, decoded, removed }`: when dat-schema built
the schema the tables were decoded with (seconds since 1970, as the schema
file has it), the tables this export decoded, and the tables of another patch
whose files it removed.

Only what the folder lacks is decoded. `_export.json` records the patch, the
schema, the version of this package and the columns of every table there, and
`readTablesRecord(tablesDir)` reads it (`null` for a folder no export has
recorded). Three rules:

- **Same patch, schema and package version: the folder is added to.** A table
  it holds, with its file and every column asked for, is not decoded again;
  when it holds everything asked for, the export loads no schema and opens no
  bundle, so it needs no network. A table that lacks a column is decoded with
  the columns it had as well, so a request for a few columns takes none from
  another caller's tables. A table decoded whole records the columns the
  reader gave it, so a column asked for later that it lacks is decoded, and
  one the schema does not name fails the export with its error.
- **Another schema or package version: the folder is decoded again, whole.**
  Every recorded table is decoded with the new schema or decoder, together
  with what is asked for, so one schema stands behind every table, a fix in
  the decoder reaches the tables an older version wrote, and no caller of the
  folder loses its tables. A recorded column the new schema no longer names,
  and nobody asks for now, is dropped rather than failing the export.
  `redecode: true` does the same under an unchanged schema and version, after
  a change to the decoder in a working copy.
- **Another patch: the folder starts again.** Every recorded table goes and
  only what is asked for is decoded, so no table of an old patch is served as
  current.

Files the record does not name are left alone. The tables are decoded apart,
in `.export-staging` inside `tablesDir` (cleared at every start), and moved
in only once every one of them has, so an export that fails leaves the folder
and its record as they were. While they move in, the record names every file
of the old and the new set under no patch, so an export stopped there leaves
nothing the next one would take as current.

- A file is an array of rows. Each row has `_index`, its position in the table
  and what a key column of another table points at, and then the columns in
  schema order.
- Only the English tables are read (`Data/Balance/<Name>.datc64`).
- The column layout comes from
  [dat-schema](https://github.com/poe-tool-dev/dat-schema), the community's
  schema of the game's tables. This package ships a copy of one build of it
  (`schema/schema.json`, MIT), the one its release was tested with, and decodes
  with it: everybody on one version of the package decodes alike, with no
  request to GitHub, and a column dat-schema renames breaks no version already
  on npm.
- When a patch changes a table before a release here follows, the export fails,
  and its error gives the date of the schema. Decode then with
  `refreshSchema: true`: it fetches dat-schema's latest build. Once every table
  has decoded with it, it is kept as `<cacheDir>/<patch>/schema.json`, and later
  exports of that patch use it without asking again. A build that does not fit
  the patch is not kept.
- Of the shipped build and the kept one, the newer is used: a later version of
  this package takes its own again. A build is kept for every patch decoded, the
  shipped one too, for `schemaEnum` and for you to read.
- A column dat-schema renamed is read by the name the toolkit gave it before as
  well: `PassiveSkills.ApplyToArmour`, which tree-extractor 2.5 and before reads,
  is `HideConnection`, and `PassiveSkillQuestStaticRewards.Icon` is `QuestIcon`.
- A file is moved in whole or not at all, so a reader never finds half a table.
- Two exports into one folder at the same time are not supported.
- It throws when the patch or the schema has no such table, when a listed
  column is missing, and when the schema does not match the table's rows:
  a table asked for with `columns` must have rows exactly as wide as the
  schema's columns together. A patch that puts a column into a table, or drops
  one, moves every column after it, and they would be read as wrong values. A
  table asked for by its name alone must only have rows wide enough: dat-schema
  names just the beginning of a few.

From the command line, `poe2-export-tables` does the same for the tables the
named extractor packages read, for their CLIs' `--tables`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/tree-extractor,@poe2-toolkit/gem-extractor \
  --tables ./tables/English \
  --cache ./.cache
```

All four flags are required. `--refresh-schema` adds `refreshSchema: true`,
`--redecode` adds `redecode: true`.
`--prune-cache` removes the cache of every other patch afterwards (see
below). `--tables-from` names one or more packages, comma
separated, installed where you run the command. It decodes the columns each
exports as `GGPK_COLUMNS`, and every column of the tables of a package that
only exports `GGPK_TABLES`. `--patch latest` asks the patch server for the live
version and says on stderr which one it is. It prints how many tables it
decoded and how many the folder already held, with the date of the table
schema, and what it removed.

### Clearing the cache of old patches

The bundle cache keeps a folder per patch, about 850 MB for 1.0, and never
empties itself. `pruneCache` removes it for every patch you do not keep:

```ts
import { pruneCache } from '@poe2-toolkit/ggpk';

const removed = await pruneCache({ cacheDir: './.cache', keep: [patch] }); // ['1.0.0.2']
```

- Only the folders this package made for a patch go: named by a patch version
  (`1.0.0.3.3`, not `1.0.0.3.3-backup`) and holding its bundle index or table
  schema. Any other file or folder in `cacheDir` stays.
- It runs only when you call it: a cache may be shared, or hold an older patch
  on purpose, and a patch removed has to be downloaded again.

## Shared decoders

The package also exports the format decoders every domain reuses, so they live in
one place rather than being reimplemented per extractor:

| Export | What it does |
| --- | --- |
| `decodeDds(bytes)` | Decode a DDS buffer (BC1/BC2/BC3/BC7, uncompressed RGBA8/BGRA8) to RGBA8 with straight alpha, as a PNG has it: the game's textures hold their colours multiplied by the alpha. |
| `encodePng(width, height, rgba)` | Encode RGBA8 to a PNG buffer (Node zlib, no native deps). |
| `decodePng(bytes)` | Decode an 8-bit RGBA/RGB PNG to RGBA8. |
| `buildStatIndex(csd)` | Parse a `stat_descriptions.csd` (UTF-16 text) into a per-stat index. |
| `csdInclude(csd)` | The `include "..."` path a `.csd` file falls back to, or `null`. |
| `renderBlock(index, statIds, vals, options?)` | Render numeric `(stat, value)` pairs into human-readable lines, through one index or a chain of them. |
| `renderRange(index, statIds, mins, maxs, options?)` | Render stats that span a range (a mod's roll, a skill from one gem level to another) as one line per block, each changing number as `(low-high)`. |
| `mergeRangeLine(minLine, maxLine)` | Merge one line rendered at a range's two ends into `(low-high)` form, the step `renderRange` takes. |
| `renderRolled(index, statIds, values, mins, maxs, options?)` | Render a mod at its rolled values with each roll's range beside it, as the game's advanced tooltip (Alt) shows it: `50(45-54)% increased Spell Damage`, a fixed roll as its number. A range is in the order of the roll's ends: -15 to -10 is `12(15-10)% reduced Charm Charges used`. |
| `mergeRolledLine(valueLine, rangeLine)` | Merge a line rendered at the values with the same line from `renderRange` into `value(first-second)` form, the range as that line has it, the step `renderRolled` takes. The words are the values' line's, as the game keeps them: "Has 1(1-3) Charm Slot". |
| `shownValues(index, statIds, values, options?)` | Each stat's value as its line shows it, its handlers applied (`per_minute_to_per_second`, `divide_by_one_hundred`, `negate`), parallel to `statIds`; `null` where no line shows it. The numbers a tooltip prints: the way back from a shown number to a raw value searches a roll's range for the value shown as that number (mod-extractor's `rawModValues`). |
| `shownRange(index, statIds, mins, maxs, options?)` | Each stat's range as its line shows it, parallel to `statIds`: `{ min, max }`, the numbers of `renderRange`'s `(low-high)`, handlers applied at both ends and each end picking its line as `renderRange` does. Low to high, as the line writes it (a "reduced" roll of -10 to -20 is 10 to 20); `null` for an end no line shows, and for a stat its line prints no number for ("Instant Recovery"). Where the ends are worded apart ("reduced" at one, "increased" at the other), both are read through the high end's line, the one `renderRange` keeps: -10 to 10 on "10% increased" is -10 to 10. Takes the same options as `renderRange`. |
| `shownUnits(index, statIds, mins, maxs)` | The unit each stat's line writes its value in (`ValueUnit`: `{ divisor, decimals?, rounding? }`), parallel to `statIds`: a leech held in hundredths is `{ "divisor": 100 }`, a "reduced" line's `{ "divisor": -1 }`. `undefined` where the line writes the raw value or no number, `null` where its rule is no unit. |
| `inUnit(unit, value)` | A raw value as its line writes it in that unit: 711 in hundredths is 7.11. |
| `statOrder(index, statId)` | The place of a stat's block in the file, the key `descriptionOrder` sorts by: to put a line written elsewhere (a mod's whole range) among rendered ones in the game's order. |
| `unknownHandlers(index)` | The handlers an index's lines name that the renderer does not know, whose numbers it would show raw. None in any description file of 1.0.0.5.3; a new patch may bring one. |
| `pickStatDescriptions(index, statIds)` | The description blocks a set of stats needs, as JSON (`StatDescriptions`), to render them later without the whole file. |
| `statIndexOf(descriptions)` | An index of those blocks again, for `renderBlock` and `renderRange`. |
| `decodeDdsIcons(source, ddsPaths, transform?, concurrency?)` | Decode a set of distinct DDS paths to PNG, skipping and reporting what the source can't serve. |
| `decodeSpriteIcons(source, spriteNames, concurrency?)` | Decode a set of distinct UIImages sprite names to PNG, cropped to each name's rect. |
| `mergeIcons(...results)` | Several of these results as one, their reports too. |
| `iconsResult(icons, missingRefs)` | Such a result of icons decoded another way. |
| `iconFile(reference)` | The PNG file both decoders key a reference by: a DDS path with `.dds` swapped for `.png`, a sprite name with `.png` added. |
| `mapConcurrent(items, concurrency, fn)` | Run `fn` over `items` with at most `concurrency` calls in flight, preserving output order. |
| `ITEM_CLASS_FLAGS`, `itemClassFlag(index)` | The schema's `ItemClassFlags` enum (`WEAPON`, `ONE_HAND`, `MELEE`, `OFF_HAND`, `FLASK`, `ARMOUR`, `JEWELLERY`, `CURRENCY`) and the name of an index of it, `null` past it: what `ItemClasses.ItemClassFlags` and `SoulCoreStatCategories.ItemClassFlag` hold. |
| `MOD_DOMAINS`, `modDomainName(domain)` | The names of the mod domains (`Mods.Domain`, `BaseItemTypes.ModDomain`) from the schema's `ModDomains` enum, up to 38, and the name of a number of it, `null` where it has none. From 11 up most are PoE1's names for other content: tell a domain by its number. |
| `schemaEnum(schema, name)` | The names of one of dat-schema's enumerations by the value a column holds (`schemaEnum(schema, 'ModDomains')[28]` is `UNVEILED`), from a patch's kept schema (`<cacheDir>/<patch>/schema.json`). Throws for one the schema lacks. |
| `itemTemplateChain(source, id, files?)` | The item template files of a base (`BaseItemTypes.InheritsFrom`) and of those it extends, root first, parsed (`ItemTemplateFile`). `files` caches them across bases. Throws for a file the bundles lack. |
| `templateField(chain, component, field)`, `templateMaxSockets(chain)`, `templateMaxQuality(chain)` | A field's value down that chain, the child's over the parent's; the most sockets its `Sockets { socket_info }` rolls; and the most quality it takes (`Quality { max_quality }`). |
| `parseItemTemplate(text)`, `templatePath(id)` | One `.it` file's text as its components, and a template's path in the bundles. |
| `gemSkills(source)`, `GEM_SKILL_COLUMNS` | A function from a `SkillGems` row to the skill as an item's "Grants Skill" line names it (`GemSkill`: the gem by gem-extractor's key, `ActiveSkills.DisplayedName`, its icon, its highest level and, where that is not 1, its lowest), `null` for a row without one; and the tables and columns it reads, for an extractor's own `GGPK_COLUMNS`. item-extractor reads a base's skills with it, mod-extractor a mod's. |
| `gemNameWithoutSlots(name)` | A gem's name without what the game fills in for each gem: "Spectre" of "Spectre: {0}". |
| `gemProgressions(rows)` | The lowest and highest level of each gem progression (`GemLevels`), from `ItemExperiencePerLevel` rows: one of a fixed level (`FixedLevel20`) has one row, of that level. |

`buildStatIndex` returns a `StatIndex`; pass it to `renderBlock` along with
parallel `statIds`/`vals` arrays. `renderBlock` returns a `RenderedBlock` with
`lines` (the rendered text), `lineStatIds` (the supplied stats each line
renders) and `unresolved` (any stat ids with no matching block). `RgbaImage`
(`{ width, height, rgba }`) is the shape returned by every image decoder. All of
these types are exported; see the exported types for full field docs.

The renderer follows the game's description files the way Path of Building
reads them:

- **Value handlers** (`per_minute_to_per_second`, `milliseconds_to_seconds_2dp`,
  `divide_by_ten_1dp_if_required`, `negate_and_double`, ...) transform a value
  before it is printed, keeping the decimals the handler asks for. Every
  numeric handler the game's files use is known; three Path of Building lacks
  follow PyPoE: `add_one`, and `degrees_per_second_to_degrees_2dp_if_required`,
  the seconds a full turn takes (`360 / value`: Blade Vortex's 540 is "every
  0.67 seconds"). Handlers that look a value up in another table
  (`passive_hash`, `display_indexable_support`, ...) leave it as it is, but for the
  names the descriptions carry (below). A
  passive's skill id (`passive_hash`) takes the name `options.passiveName`
  gives: "Passives in Radius of Eldritch Battery can be Allocated".
- **Names in place of numbers**: Mageblood's 7 is "Legacy of Jade", the keystone of a Flesh
  Crucible, an affinity of Pale Sovereign's Demand and the skill of a Prism of Belief are numbers
  too. The description file has the lookup alone (`mages_legacy_index`), mod-extractor's
  `descriptions` the `names` as well: `renderBlock` writes them, and `renderRolled` with "(...)"
  for the range, as the game does ("Grants Lesser Molten Affinity(...)"). A range (`renderRange`)
  has the name where both its ends are the same, and its numbers elsewhere, "Legacy of (1-14)". `statValueNames(index, statId)` gives a stat's names by
  value, the way back from a name on an item to the value of its mod; `null` for a stat without.
- **`gameDecimals(value, places)`** writes a number as the game writes a gem's
  cost and times: a 32-bit float to that many decimals, an exact half to the even
  digit (29.25 is `"29.2"`, 25.75 is `"25.8"`). The numbers of stat lines keep
  their handlers' own rounding: how the game rounds a half there is not known.
- **`options.selectFirst`** picks a block's line by other values, 0 too, before
  `selectBy`: a gem's quality bonus is worded by its own value ("+0(0-1) Targets").
- **`isPassiveStat(index, statId)`** says whether a line writes the stat's value as
  a passive (`passive_hash`): the value is a passive's skill id.
- **`blockStats(index, statId)`** gives the stats one block renders together,
  so a caller can render a stat with the others its line needs.
- **A two-line stat** has a literal `\n` in its template; the rendered line has
  a real line break there.
- **Keyword links** (`[Hit|Hits]`, `[Armour]`) are reduced to the text they
  show. With `options.markup` they stay as the game writes them, for a tooltip
  that underlines the word and opens its popup.
- **A line is chosen by its conditions** (`#`, `a|b`, `n`, `!n`). A value no
  line accepts renders nothing, and a block whose values are all zero is hidden.
  `table_only` lines (the in-game skill table) never render; `gem_quality` lines
  render only with `options.quality`, for a gem's quality bonus.
- **A stat described twice keeps its later block**, and `no_description <stat>`
  hides a stat outright.
- **Scopes:** a description file `include`s the one it falls back to (a skill's
  own file -> `skill_stat_descriptions.csd` -> the gem files ->
  `stat_descriptions.csd`). Pass `renderBlock` the chain of indexes, most
  specific first - follow it with `csdInclude` - and each stat resolves in the
  first file that describes it.
- **Order:** lines come in input order, or with `options.descriptionOrder` the
  way the game lists them: included files' lines first, each file in its own
  order.

`options.selectBy` picks lines by other values than it renders, for a range
renderer that gives a zero end of a range (`0-10`) the line of its other end.
`renderRange` is that renderer: it renders each end on its own, a zero end
picking the line of the other, pairs the two ends' lines by the stats each one
renders, and merges each pair number by number
(`Adds (1-2) to (4-5) Physical Damage`). The hyphen of a template's own
`{0}-{1}` stays text, so `Fires 2-4` and `Fires 3-6` become `Fires (2-3)-(4-6)`.
A line only one end draws keeps that end's text, in its place. Two options
fit a skill's level range rather than a roll: `zeroTakesOtherEnd: false`
(a 0 at one level means the game shows no line there, a curse with no level
limit) and `ascending: false` (the range reads from the first level to the
last, `(1.25-0.73)` for a time that shrinks). Each end prefers a line that shows the other end too: where the file words one
value apart ("1 second" beside "{0} seconds"), both ends take the general line
and the range stays (`Inherent Rage loss starts (1-2) seconds later`); an end
the file words alone ("Has 1 Charm Slot") takes the other end's general line
(`Has (1-3) Charm Slots`). A line
whose wording differs between the ends with no line for both ("reduced" at one,
"increased" at the other) cannot share a template and keeps the high end's text
(`selectWith`, the other end's values, is the option behind it). The mod extractor renders rolls through it, the
gem extractor a skill's level range.

### Rendering stats in a browser

The description file is large and only a Node extractor reads it from the
game. `pickStatDescriptions(index, statIds)` keeps the blocks a set of stats
needs, as plain JSON an extractor writes beside its data:

```ts
interface StatDescriptions {
  blocks: { stats: string[]; lines: string[]; order: number }[]; // each line as the file writes it: 1|# "{0}% increased [Armour|Armour]"
  stats: Record<string, number>;                                 // each stat to the block it resolves to
}
```

`statIndexOf(descriptions)` turns it into a `StatIndex` again, and
`renderBlock` and `renderRange` through it give the same lines as through the
whole file: each stat keeps the block the file resolves it to, a stat described
twice included, and a hidden one stays hidden. A chain comes out as one index;
each block keeps its place in the file (`order`), an included file's first, so
`descriptionOrder` lists the lines as before. The mod and rune extractors ship
the blocks of their stats this way, so a tooltip renders a mod or a socketed
rune at its values. Several sets picked from the same file make one index,
`statIndexOf([mods, runes])`: a stat renders through the first set that has it,
and the lines keep the file's order across them. The index of a set is kept, so
a second call with the same set costs nothing. The renderer and these two are exported alone
from `@poe2-toolkit/ggpk/stat-descriptions`, with nothing node-only behind it:

```ts
import { renderBlock, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';

const index = statIndexOf(descriptions);
renderBlock(index, ['local_physical_damage_reduction_rating_+%'], [42], { markup: true }).lines;
// ['42% increased [Armour|Armour]']
```

`decodeDdsIcons` is the icon-decode loop every icon-shipping extractor (item,
gem, rune) runs: given a `DdsSource` (anything with a `dds(path)` method) and an
iterable of DDS paths, it decodes each distinct path to PNG and returns a
`DdsIconsResult` (`{ icons, report: { packed, missing, missingRefs } }`) - no vendored
fallback, a path the source can't serve or decode is just skipped and named in
`missingRefs`.
The optional `transform(img, ddsPath)` hook runs on the decoded image before
encoding, for extractor-specific post-processing (e.g. item-extractor's
flask-sheet compositing). Up to `concurrency` distinct paths (default 16)
decode in flight at once - each decode is dominated by an awaited network
fetch, not CPU work, so overlapping them cuts wall-clock time without
changing the result.

`decodeSpriteIcons` is the same loop for the other way the data references art:
a UIImages name (`Art/2DArt/UIImages/InGame/...`, no extension) instead of a DDS
path. Each name resolves through the sprite index and is keyed as `<name>.png`,
carrying the rect the client draws rather than the whole backing sheet, and keyed
by name rather than by sheet since several names can share one. A column can move
between the two forms across patches (`SkillGems.UI_Image` did, in 4.5.5), so an
extractor that ships art usually wants both loops.

Both loops key a PNG by `iconFile(reference)`, so the reference the game data
holds (`Gem.icon`, an item's icon) leads to its file through the same function.
It is also exported alone from `@poe2-toolkit/ggpk/icon-file`, with nothing
node-only behind it, for a page that serves the PNGs:

```ts
import { iconFile } from '@poe2-toolkit/ggpk/icon-file';

iconFile('Art/2DArt/SkillIcons/SorceressIceNova.dds'); // 'Art/2DArt/SkillIcons/SorceressIceNova.png'
```

A name that already ends in `.png` comes back unchanged, so running data
through it twice is safe.

`mapConcurrent` is the general-purpose version of that
same worker-pool loop, for any other independent-awaits-in-a-loop case (e.g.
the tree extractor's sprite atlas build); it guarantees results land at their
original index, so callers that depend on input order (like atlas packing)
aren't affected by which call happens to finish first.

Concurrent requests for a bundle the CDN cache hasn't fetched yet (e.g. two
`decodeDdsIcons` workers whose DDS paths happen to live in the same bundle)
share a single in-flight fetch instead of each downloading the same bytes -
handled internally by `createCdnSource`, nothing callers need to do. Cache
writes are published atomically (temp file + rename), so a cache directory is
safe to share across worker threads and processes: a concurrent reader either
sees a complete bundle or no file, never a partial write.

All of it is pure TypeScript with no native dependencies, which keeps extraction
portable across machines and CI.

## CLI building blocks (`@poe2-toolkit/ggpk/cli`)

A separate subpath export for extractor CLIs, kept out of the main entry since
it's a CLI-authoring concern rather than part of the GGPK access layer:

| Export | What it does |
| --- | --- |
| `parseExtractorArgs(argv, usage)` | Parse `--patch/--tables/--cache/--out`; throws with `usage` on a missing flag. |
| `resolveExtractorArgs(argv, usage)` | `parseExtractorArgs`, then turns `--patch latest` into the version the patch server serves now. Reports it on stderr, with a reminder that `--tables` must come from that patch. Async. |
| `requiredFlags(argv, usage)` | The `--name value` flags of `argv` as a lookup that throws with `usage` on a missing one, for a CLI with flags of its own. |
| `resolveReported(patch, note)` | Turns `latest` into the live version and reports it on stderr with `note(version)`. Async. |
| `iconsSummary(report)` | The line on an icon report, the missing ones by name. |
| `writeIconTree(iconsDir, icons)` | Write a `{ path: png }` icon map under `iconsDir`, creating subdirectories as needed. |
| `runCli(main)` | Run a CLI `main`, printing its error to stderr and setting exit code 1 on failure. |

Every extractor's CLI is a few lines of package-specific output on top of these:
resolve the flags, `createCdnSource`, run the extractor, write its output,
print a summary.

## Game data basics

How the game's files are fetched and found, how tables are read, how stat text
is built and how images are stored is written up in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-ggpk/DATA.md), the shared part of the toolkit's game
data map.

## A note on `pathofexile-dat`

The bundle decoding and the sprite-layout parser this package relies on come from
`pathofexile-dat`'s `bundles.js` and `sprites.js` entry points. The `.datc64`
reader behind `exportTables` follows its reader too; it is ported here because
that package's `dat.js` entry did not load under Node before version 16. See
[NOTICE](../../NOTICE.md) for attribution.

## License

MIT. See [LICENSE](./LICENSE). Not affiliated with Grinding Gear Games; see
[NOTICE](../../NOTICE.md).
