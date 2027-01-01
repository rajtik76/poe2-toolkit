# Game data basics: where the bytes come from

This is the shared part of the toolkit's game data map: how Path of Exile 2's
files are fetched and found, how the tables are read, how stat text is built
and how images are stored. Each extractor's own `DATA.md` covers its tables
and links back here:

- [passive tree](../poe2-tree-extractor/DATA.md)
- [gems](../poe2-gem-extractor/DATA.md)
- [items](../poe2-item-extractor/DATA.md)
- [mods](../poe2-mod-extractor/DATA.md)
- [runes, soul cores and idols](../poe2-rune-extractor/DATA.md)
- [tooltips](../poe2-tooltip-extractor/DATA.md)
- [paper doll](../poe2-paperdoll-extractor/DATA.md)
- [skills window](../poe2-skillpanel-extractor/DATA.md)

Checked against patch **1.0.0.2** (2026-12-11). The binary container is
documented well in the
[Bundle scheme](https://github.com/poe-tool-dev/ggpk.discussion/wiki/Bundle-scheme)
page of the ggpk.discussion wiki, and every table's column layout in
[dat-schema](https://github.com/poe-tool-dev/dat-schema); neither is repeated
here.

## At a glance

```mermaid
flowchart LR
    server["<b>Patch server</b><br/>which patch is live"]
    cdn["<b>Patch CDN</b><br/>Bundles2/ for that patch"]
    index["<b>_.index.bin</b><br/>path hash to bundle"]
    tables["<b>Tables</b><br/>Data/Balance/*.datc64"]
    text["<b>Stat text</b><br/>*.csd descriptions"]
    images["<b>Images</b><br/>*.dds, art/uiimages1.txt"]
    other["<b>Other files</b><br/>e.g. passiveskillgraph.psg"]

    server --> cdn --> index
    index --> tables
    index --> text
    index --> images
    index --> other
```

## Getting the files

There is no local install to read: everything comes from GGG's patch CDN, the
same one the game client updates from.

1. **Which patch is live.** The patch server (`patch.pathofexile2.com`, TCP
   port 13060) answers the two-byte handshake `0x01 0x07` with the CDN base
   URL, e.g. `https://patch-poe2.poecdn.com/1.0.0.2/`. The last path segment is
   the patch version. `@poe2-toolkit/patch-version` does this exchange.
2. **The bundles.** Files live in compressed bundles under
   `https://patch-poe2.poecdn.com/<patch>/Bundles2/`. The CDN serves only the
   live patch: an old version answers 404 as soon as GGG ships the next one.
3. **The index.** `Bundles2/_.index.bin` is itself a bundle. Decompressed, it
   lists every bundle and, for every file, which bundle holds it and where.

Version numbers are not monotonic across eras: PoE2 builds were numbered
`4.x` in early access, `0.5.x` later, and `1.0.0.1` at release. Tools that
tell PoE1 from PoE2 by the `4.` prefix (the stock `pathofexile-dat` exporter
did before version 16) take a current PoE2 patch for PoE1 and fail;
`exportTables` in this package reads PoE2 only.

### Finding a file in the index

A file is looked up by the **MurmurHash64A of its lower-cased path** with seed
`0x1337b33f`, so `Data/Balance/PassiveSkills.datc64` and
`data/balance/passiveskills.datc64` are the same file. The files table is a
flat array of 20-byte records: u64 hash, then i32 bundle index, offset inside
the decompressed bundle and size. Bundle names are a separate table in index
order.

`pathofexile-dat`'s `FileLoader` finds a file by scanning the whole files
table for the hash, byte by byte, on every lookup. That is fine for a few
files and ruinous for many: the gem extractor tries a description file for
every stat set of every skill, falling back when one is missing, and spent 55 s
there on 1.0. `@poe2-toolkit/ggpk` hashes the table once (`IndexedFileLoader`),
which took the same run under a second. The table is big: 1.0.0.3.3 lists
4,929,511 files. The lookup keeps the 20-byte records as they are, in one
buffer, beside a table of slots in an `Int32Array`, about 130 MB together; a
`Map` with an object per file took nearly 400 MB.

## Tables

PoE2's tables are `Data/Balance/<Name>.datc64`; translations sit in
`Data/Balance/<Language>/`. A `.datc64` file is a row count, fixed-width rows
and a variable-length section for strings and arrays. Nothing in the file says
what the columns are: that knowledge is dat-schema, reverse-engineered by the
community and published as one JSON file for the latest patches only.

Things that matter when reading them:

- **Foreign keys are row indexes**, not ids. A row's index shifts whenever GGG
  inserts rows before it, so compare tables across patches by an id column,
  never by index.
- **One schema per game.** dat-schema holds a PoE1 and a PoE2 definition of
  many tables (`validFor`); pick the PoE2 one.
- **Unnamed columns.** Some columns are known by position and type only, until
  someone works out what they are and dat-schema names them. Every column the
  toolkit reads is named there since poe-tool-dev/dat-schema#279 (2027-01-01).
- **Renamed columns.** dat-schema renames a column once someone works out what
  it is. A column list that still names the old column fails with `no column
  "..."`. 1.0 renamed `Mods.IsEssenceOnlyModifier` to
  `IsUnscalable` and `GrantedEffectsPerLevel.EffectOnPlayer` to
  `ReservationMultiplier`. `PassiveSkillQuestStaticRewards.Icon`, as this package
  once named it, is `QuestIcon` there since poe-tool-dev/dat-schema#278
  (2026-12-31) and is read by either name.
- **Rows that grew.** After a patch, a table's real row width can exceed what
  the schema adds up to (six tables the toolkit reads did on 1.0.0.1, until
  dat-schema caught up for 1.0.0.2; on 1.0.1.2.3 none does). Columns before
  the new bytes still read correctly, the ones after them do not, and the file
  does not say where the new bytes are. So `exportTables` fails on such a table
  when its columns are asked for by name; export again with `refreshSchema` once
  dat-schema catches up. An `interval` column (`Mods.Stat1Value`) is a min and a
  max, twice its type's width.

`exportTables` decodes tables into one JSON file per table (`<Name>.json`, an
array of rows with an added `_index`), and `createCdnSource` serves them from
that directory.

dat-schema has no build per patch: its `latest` release changes whenever the
community fixes a column. This package therefore ships a copy of one build,
`schema/schema.json`, and `exportTables` decodes with it. The file's `createdAt`
(seconds since 1970) says which build it is; `exportTables` returns it as
`schemaCreatedAt`. The build a patch was decoded with is kept beside that patch's
bundles, as `<cacheDir>/<patch>/schema.json`, once every table has decoded with
it. One fetched with `refreshSchema` is used from there until this package ships
a newer one.

Beside the tables, `exportTables` records what the folder holds in
`<tablesDir>/_export.json` (`TablesRecord`): the patch, the schema's
`createdAt`, the version of this package, and each table with the columns it
was decoded with (none listed: every column). A later export reads it to decode only what is missing, to
add to the folder under the same patch, schema and package version, to decode
it again whole under another schema or package version, and to start it
again, its recorded tables removed, under another patch.

## Stat text: `.csd` files

Game data stores stats as numbers: a stat id such as
`life_regeneration_rate_per_minute_%` and a value. The text the player reads
comes from stat description files. Despite the extension they are UTF-16 text.

| File | Size in 1.0.0.2 | Blocks | Includes |
|---|---|---|---|
| `data/statdescriptions/stat_descriptions.csd` | 33.5 MB | 11 389 | nothing, the base file |
| `data/statdescriptions/passive_skill_stat_descriptions.csd` | 1.0 MB | 284 | `stat_descriptions.csd` |
| `data/statdescriptions/gem_stat_descriptions.csd` | 5.6 MB | 1 442 | `stat_descriptions.csd` |

Skills also have their own per-stat-set files, which the gem extractor uses;
see its `DATA.md`.

A block, as it appears in the base file:

```
description
	1 life_regeneration_rate_per_minute_%
	2
		1|# "Regenerate {0}% of maximum Life per second" per_minute_to_per_second_2dp_if_required 1
		#|-1 "Regenerate {0}% of maximum Life per second" per_minute_to_per_second_2dp_if_required 1
	lang "Portuguese"
	2
		...
```

- The second line lists the stats the block renders together (one block can
  cover a min and a max, for example), the third how many variant lines follow.
- Each variant line starts with one **condition** per stat: `#` is any value,
  `1|#` is 1 or more, `#|-1` is -1 or less, `5` is exactly 5, `!0` is anything
  but 0. The first line whose conditions all accept the values wins.
- Then the template in quotes, with `{0}`, `{1}` for the values and `{0:+d}`
  for a signed value, then **handlers** as `name stat-number` pairs:
  `negate 1`, `per_minute_to_per_second 1`, `milliseconds_to_seconds 1`,
  `divide_by_one_hundred 1` and about fifty more. `_0dp`, `_1dp`, `_2dp`
  suffixes round, and `_2dp_if_required` writes the decimals only where the exact
  value needs them (4200 ms is "4.2", 4197 ms "4.20"). A few are not arithmetic on the value alone:
  `degrees_per_second_to_degrees_2dp_if_required` turns a turn rate into the
  seconds one turn takes (360 / value, as PyPoE's `TQNumberFormat` with
  multiplier 360 and exponent -1 has it; Path of Building and poe2db print the
  raw rate), and the lookup handlers (`passive_hash`, `affliction_reward_type`,
  `display_indexable_support`, ...) name a row of another table.
- English comes first; other languages follow as `lang "..."` blocks.
- `no_description <stat>` hides a stat on purpose.
- Templates carry the same markup as names: `[ref|display]` shows `display`.

**Resolving a stat.** A file can start with `include "..."`. A stat resolves
in the most specific file that describes it, then its includes, as Path of
Building resolves it. A stat described twice in one file keeps the **last**
block: `skill_stat_descriptions.csd` ends with skill-table blocks that
supersede some tooltip blocks. A stat id may appear in the file with a `base_`
prefix the data lacks (`curse_duration_+%` is described as
`base_curse_duration_+%`).

`buildStatIndex` and `renderBlock` of [`@poe2-toolkit/stat-descriptions`](../poe2-stat-descriptions)
implement all of the above.

## Images

### DDS files

Icons and art are DDS textures. The toolkit decodes them in process, base mip
level only:

| Header | Format |
|---|---|
| DX10, DXGI 70-72, or legacy `DXT1` | BC1 |
| DX10, DXGI 73-75, or legacy `DXT3` | BC2 |
| DX10, DXGI 76-78, or legacy `DXT5` | BC3 |
| DX10, DXGI 97-99 | BC7 |
| DX10, DXGI 28-29 | uncompressed R8G8B8A8 |
| DX10, DXGI 87-88 | uncompressed B8G8R8A8 |

The textures hold their colours **multiplied by the alpha** (UI sprites, item icons, the tree's art): next to no half
transparent pixel is brighter than its alpha, and the game adds them to what is behind. A PNG has straight alpha, so the
decoder divides by it. Measured on the game (1.0.1.2.2): the line of an item's dark band is `58,54,44` over black, the
texture's own value at an alpha of 116, and the separators of three items follow the divided image over their whole length.
GGG's own export of the passive tree has the multiplied colours too.

Item and rune icons are uncompressed R8G8B8A8 (DXGI 28). An earlier decoder
without that format reported every one of them as missing, which looked like
the CDN not hosting them.

### Sprite names and `art/uiimages1.txt`

Some table columns hold a DDS path you read directly. Others hold a **sprite
name**, a logical name with no extension that points into a shared sheet. The
sheet index is `art/uiimages1.txt`, a UTF-16 list of about 28 000 lines:

```
"Art/2DArt/UIImages/InGame/PassiveTree/PassiveTreeMainCircle" "Art/Textures/Interface/2D/2DArt/UIImages/InGame/PassiveTree/PassiveTreeMainCircle.dds" 0 0 3999 3999
```

That is the name, the DDS file, and the rectangle inside it: left, top, right,
bottom, inclusive (`0 0 3999 3999` is 4000 × 4000 pixels). Some names exist
only as a 4K variant, under `/InGame/4K/` where the base name has `/InGame/`.
A column can switch between a DDS path and a sprite name from one patch to the
next, so check which one you have.

## Pitfalls

- **`pathofexile-dat`'s own loader empties the bundle cache.**
  `CdnBundleLoader.create(root, patch)` removes the whole cache root when
  `<root>/<patch>` does not exist yet, so one look at an older patch throws
  away every bundle of the current one (about 850 MB on 1.0). Nothing in this
  package uses it: `createCdnSource` and `exportTables` keep one folder per
  patch and delete none, so an old patch's folder stays until you remove it.
- **The live patch only.** A pinned patch version breaks the day GGG ships an
  update, because the CDN stops serving it. Ask the patch server.
- **Missing art is real.** Some files a table names are not in the index at
  all; 1.0.0 ships three unique item icons GGG never uploaded. A `null` from
  a lookup means the file is absent, not that the CDN failed.
- **Big files, many lookups.** `stat_descriptions.csd` is 33.5 MB of text: read
  and parse it once per run, not per item.
