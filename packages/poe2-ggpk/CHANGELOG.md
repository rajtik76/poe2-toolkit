# Changelog

All notable changes to `@poe2-toolkit/ggpk` are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.1.0] - 2027-01-01

### Added

- The package ships the dat-schema build its release was tested with, `schema/schema.json` (#187): the build of 2027-01-01
  09:52 UTC.
- `isNamedStat`, from `@poe2-toolkit/stat-descriptions`: whether a line writes a name in place of a stat's value.

### Changed

- `exportTables` decodes with the shipped schema, and fetches none unless asked to with `refreshSchema`. Until now the first
  export of a patch fetched dat-schema's latest build, so a column renamed there broke every version already on npm. A build
  kept in the patch's cache is used while it is newer than the shipped one.
- `exportTables` fails when the schema is not exactly as wide as the rows of a table asked for with `columns`. A patch that
  put a column into a table, or dropped one, had the columns after it read as wrong values. Every table the toolkit reads
  matches. A table asked for by its name alone is read as before.
- The hint to refresh the schema is in the error of every table that does not decode, not only under a kept schema, and it
  no longer names the kept file.

### Deprecated

- The entry `/stat-descriptions` (#189): import from `@poe2-toolkit/stat-descriptions`, where the code now is, by the same
  names. It still gives what it did and goes in the next major version. The main entry is unchanged.

### Removed

- The names this package gave four columns by their position: dat-schema names them all since poe-tool-dev/dat-schema#279.
  `PassiveSkillQuestStaticRewards.Icon` is still read, as another name of `QuestIcon`.

## [6.0.2] - 2027-01-01

### Fixed

- `exportTables` failed on `PassiveSkillQuestStaticRewards` with `no column "Icon"` wherever the table schema was fetched
  after 2026-12-31: dat-schema now names the column `QuestIcon`. It is read by either name.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** `GemSkill.gem` names the gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

### Added

- `StatDescriptions.names`: the names some values stand for, which `renderBlock` and `renderRolled` write in place of the
  number (#161, #178): "Legacy of Jade", with "(...)" for the range beside a rolled value, as the game has it. mod-extractor's
  `descriptions` have them.
- `statValueNames(index, statId)`: the names of a stat's values, by value; the type `StatValueNames`.
- `gemNameWithoutSlots(name)`: "Spectre" of "Spectre: {0}".

### Fixed

- **Every PNG of the game's art changes where it is half transparent** (#144): `decodeDds`, and with it `dds`, `uiSprite`,
  `decodeDdsIcons` and `decodeSpriteIcons`, gives straight alpha, as `RgbaImage` says. The game's textures hold their colours
  multiplied by the alpha, so the edges of item icons, frames and glows came out too dark. Extract the art again.
- `renderRolled` writes a range in the order of the roll's ends, as the game's advanced view does (#138):
  "12(15-10)% reduced Charm Charges used" for a roll of -15 to -10, not "12(10-15)%".

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Added

- `PassiveSkillQuestStaticRewards.UnlockText`, `Description` and `Icon`, columns dat-schema leaves
  unnamed (#133).

## [5.7.0] - 2026-12-29

### Added

- `shownUnits(index, statIds, mins, maxs)` and `inUnit(unit, value)` (#132, `ValueUnit`): the
  unit a line writes a value in, as data, and a raw value written in it.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Added

- `RenderOptions.passiveName` (#125): what a line shows for a passive's skill id
  (`passive_hash`), "Passives in Radius of Eldritch Battery can be Allocated".
- `isPassiveStat(index, statId)` (#125): whether a line writes the stat's value as a passive.

## [5.4.0] - 2026-12-27

### Added

- `gameDecimals(value, places)` (#108): a number to a fixed count of decimals as the game
  writes a cost and a time, an exact half to the even digit.
- `RenderOptions.selectFirst` (#118): the values that pick a block's line first, 0 too.
- `templateMaxQuality(chain)` (#106): the most quality an item template takes.
- `GrantedEffectsPerLevel.AdditionalAttackTime`, a column dat-schema leaves unnamed (#107).
- `gemProgressions(rows)`: the lowest and highest level of each gem progression.

### Fixed

- `renderBlock` and the rest show no line of a block with a stat a more specific file hides
  (`no_description`), also when another stat of the block leads to it (#107): Gas Arrow's
  Explosion has no "Impact radius", as in the game.
- `gemSkills` gives a skill of one fixed level that level, not 1: Pinnacle of Power has
  `maxLevel` 20, and `minLevel` 20. It reads one more column,
  `ItemExperiencePerLevel.ItemCurrentLevel`.

## [5.3.0] - 2026-12-26

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.2.0] - 2026-12-25

### Changed

- The CDN source retries a failed download for longer: six attempts over about
  1 min 45 s, up from three over 4 s. A 403 is now retried too. Right after a
  patch the CDN refuses some files for a while, and one refusal failed the whole
  extraction.

## [5.1.0] - 2026-12-23

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.
- Needs `pathofexile-dat` ^16.1.1, up from ^15.2.0.

## [2.2.0] - 2026-12-22

### Added

- The item template reader (`Metadata/Items/**/*.it`), which item-extractor had:
  `itemTemplateChain`, `parseItemTemplate`, `templateField`, `templateMaxSockets`,
  `templatePath` and `ItemTemplateFile`. gem-extractor reads a skill gem's support
  sockets with it (#72).
- `report.missingRefs` of `decodeDdsIcons` and `decodeSpriteIcons` (`IconsReport`):
  the references that `missing` counts. `mergeIcons` and `iconsResult`, and
  `iconsSummary` in `@poe2-toolkit/ggpk/cli`.

## [2.1.0] - 2026-12-21

### Added

- `schemaEnum(schema, name)` (#87): the names of a dat-schema enumeration by the
  value a column holds. The types `TableSchema` and `SchemaEnumeration`.
- `MOD_DOMAINS` and `modDomainName(domain)` (#87): the names of the mod domains,
  which item-extractor and mod-extractor each kept a copy of.
- `unknownHandlers(index)` (#89): the handlers of a description file the renderer
  does not know, whose numbers it would show raw.

## [2.0.1] - 2026-12-21

### Changed

- README: links to every sheet in the Explorer (poe2-toolkit.rajtik.com).

## [2.0.0] - 2026-12-21

### Added

- `gemSkills(source)` and `GEM_SKILL_COLUMNS` (#79): a `SkillGems` row to the
  skill an item's "Grants Skill" line names (`GemSkill`: the gem by
  gem-extractor's key, `ActiveSkills.DisplayedName`, the icon, the levels), and
  the tables and columns that reads. Shared by item-extractor (a base's skills)
  and mod-extractor (a mod's, `ModGrantedSkills`).

### Removed

- The schema corrections (#70): dat-schema names every column they named
  (poe-tool-dev/dat-schema#273, 2026-12-17: `PassiveSkills.HideConnection` and
  `GrantedItem`, `QuestStaticRewards.WeaponPassives`,
  `SoulCoreStatCategories.ItemClassFlag`, `ItemBoxPaperDollInventoryLayout`'s
  `Width`, `Height`, `X`, `Y`, `CellSize`). A patch kept with a schema from
  before that date named them by position only: `exportTables` now decodes it
  with the latest build in its place, as with `refreshSchema`, so it needs the
  network once. The alias `PassiveSkills.ApplyToArmour` stays.

## [1.14.0] - 2026-12-20

### Added

- `shownRange(index, statIds, mins, maxs, options?)` (#8): each stat's range as
  its line shows it, `{ min, max }` parallel to `statIds`, the numbers of
  `renderRange`'s `(low-high)` with the handlers applied at both ends. Each end
  picks its line as `renderRange` does; the range reads low to high as the line
  writes it, an end no line shows is `null`, as is a stat its line prints no
  number for ("Instant Recovery"). Where the ends are worded apart ("reduced"
  at one, "increased" at the other), both are read through the high end's
  line, as `renderRange` keeps it. Exported from the main entry and
  `/stat-descriptions`.

## [1.13.0] - 2026-12-17

### Fixed

- A CDN download on a slow line no longer fails. The 30 s limit covered the
  whole download, so the bundle index (over 100 MB) never came through under
  about 36 Mbit/s, and every retry hit the same limit. It now only counts time
  without data: waiting for the CDN to answer, or between two chunks.
- A download that times out names the file
  (`CDN timeout _.index.bin: no data for 30000 ms`) instead of a bare
  `TimeoutError`.

### Added

- `fetchTimeoutMs` on `createCdnSource` and `exportTables`: how long a download
  may go without data before it is given up. Default 30 000.

## [1.12.0] - 2026-12-17

### Changed

- `PassiveSkills` column 50 is named `HideConnection`, not `ApplyToArmour`:
  the game draws no line to the node. It is set on the same 19 nodes as
  `hideConnection` in GGG's tree export, the Smith of Kitava notables and the
  Duelist's weapon masteries, and dat-schema#273 names it so. `ApplyToArmour`
  stays an alias of it: a column list naming it (tree-extractor 2.5 and
  before) decodes as before, the same value under the old name, also once
  dat-schema names the column.

### Added

- `shownValues(index, statIds, values, options?)` (#64): each stat's value as
  its line prints it, its handlers applied and formatted, parallel to the stats; `null` where
  no line shows it. The way back from a shown number to a raw value
  (mod-extractor's `rawModValues`) is built on it.
- `SoulCoreStatCategories.ItemClassFlag` named: the `ItemClassFlags` value an
  item class needs for a rune's slot to apply to it (`0` `WEAPON`, the martial
  weapons; `5` `ARMOUR`; `8` none), which dat-schema leaves unnamed. It is how
  the game puts "Martial Weapon" and "Armour" runes on their items.
- `ItemBoxPaperDollInventoryLayout`'s `Width`, `Height`, `X`, `Y` and
  `CellSize` named (#61): an equipment slot's size in cells and its place on
  the paper doll, in pixels at the 1600 px reference height.
- `ITEM_CLASS_FLAGS` and `itemClassFlag(index)`: the schema's `ItemClassFlags`
  enum, which `ItemClasses.ItemClassFlags` and that column hold by index, for
  the item and rune extractors to name the same flags.

### Removed

- The names for `CharacterSkillDisplayMods.Mod` and `OffHandOnly`: dat-schema
  names both since poe-tool-dev/dat-schema#272. An extract decoded with a
  schema older than 2026-12-16 lacks them: decode it again with
  `refreshSchema: true` (`setup.mjs --refresh-schema`).

## [1.11.0] - 2026-12-16

### Added

- `pickStatDescriptions(index, statIds)`: the description blocks a set of
  stats needs, as JSON (`StatDescriptions`: each block's stats and its lines
  as the file writes them, and each stat to the block it resolves to).
  `statIndexOf(descriptions)` makes an index of them again; rendering through
  it gives the same lines as through the whole file. For a browser that
  renders stats at values it is given, such as a mod at its roll. Each block
  keeps its place in the file (`order`); `statIndexOf([a, b])` makes one
  index of several sets picked from the same file, the lines in the file's
  order across them, and keeps the index of each set for the next call.
- `@poe2-toolkit/ggpk/stat-descriptions`: the stat renderer
  (`renderBlock`, `renderRange`, `mergeRangeLine`, `blockStats`,
  `buildStatIndex`, `csdInclude`) and the two above, with nothing node-only
  behind it.
- `renderRolled(index, statIds, values, mins, maxs)` and its merge step
  `mergeRolledLine`, in the browser subpath too: a mod at its rolled values
  with each roll's range beside it, as the game's advanced tooltip (Alt)
  writes it, "50(45-54)% increased Spell Damage" (#52). The words are the
  rolled line's, as the game keeps them: "Has 1(1-3) Charm Slot".
- `statOrder(index, statId)`, in the browser subpath too: the place of a
  stat's block in its file, the key `descriptionOrder` sorts lines by.
- `CharacterSkillDisplayMods.Mod` and `CharacterSkillDisplayMods.OffHandOnly`
  named while dat-schema leaves them unnamed (poe-tool-dev/dat-schema#272):
  the display mod of a shield, a sword or a spear and the skill it grants.

### Fixed

- `renderRange` lost a range where the description file words one value
  apart ("1 second" beside "{0} seconds", "an additional Attack" beside "{0}
  additional Attacks"): it kept the high end alone ("2 seconds"). Each end now
  prefers a line that shows the other end too, so the range stays ("(1-2)
  seconds"); where the file keeps a line for one value alone ("Has 1 Charm
  Slot" beside "Has {0} Charm Slots"), that end takes the other's general
  line ("Has (1-3) Charm Slots"). A real change of wording ("reduced" and
  "increased") and a line for every value (a lure's name) keep the high end
  as before; an end at 0 with no line of its own leaves the other its own
  (#53). `RenderOptions.selectWith` carries the other end's values.

## [1.10.0] - 2026-12-16

### Changed

- The bundle index holds its five million file records in typed arrays
  instead of a `Map` of objects: about 130 MB in place of nearly 400 MB, and
  built three times faster. Opening the patch's files, which every extractor
  and export does, now peaks around 0.7 GB instead of 1.3 GB.

- `exportTables` keeps the table schema a patch is first decoded with as
  `<cacheDir>/<patch>/schema.json` and reads it from there later, instead of
  fetching dat-schema's latest build on every call. A new dat-schema release
  no longer changes or breaks the tables of a patch already decoded, and a
  cached patch decodes again offline.

### Added

- `exportTables` resolves to `{ schemaCreatedAt }`, when dat-schema built the
  schema the tables were decoded with (type `ExportTablesResult`).
- `refreshSchema: true` on `exportTables` and `--refresh-schema` on
  `poe2-export-tables`: fetch the latest schema again in place of the
  patch's, for when dat-schema fixes one of its columns. The new schema is
  kept only once every table has decoded with it.
- A table that fails to decode with the schema a patch keeps says so in the
  error, with the schema's date and the refresh to try.
- `exportTables` records what `tablesDir` holds in `_export.json` (patch,
  schema, package version, columns per table) and decodes only what is
  missing. Under the same patch, schema and package version the folder is
  added to: a table with its file and every column asked for is skipped, one
  lacking a column is decoded with the columns it had too, and when nothing is
  missing no schema is loaded and no bundle opened. Under another schema or
  package version every recorded table is decoded again with what is asked
  for, a column the schema no longer names dropped; under another patch the
  recorded tables are removed. The tables are decoded apart and moved in only
  once all of them have, so a failed export leaves the folder as it was. The
  result adds `decoded` and `removed`.
- A table asked for whole by one request and by columns by another is
  decoded whole and checked for the named columns: one the schema lacks
  fails the export instead of going missing from the file. `poe2-export-tables`
  hands the packages' requests on unmerged, so the check holds there too.
- A decode of the whole folder under another schema drops a recorded column
  the reader cannot place (one past a column of unknown width) instead of
  failing on it, as it drops one the schema no longer names.
- `redecode: true` on `exportTables` and `--redecode` on `poe2-export-tables`:
  decode every table of the folder again, after a change to the decoder.
- `readTablesRecord(tablesDir)` and the `TablesRecord` and `RecordedTable`
  types: what a tables folder holds, each table with the columns its file has.
- `pruneCache({ cacheDir, keep })`: removes the bundle cache of every patch
  not kept, only the folders this package made (named by a patch version,
  holding its bundle index or table schema), and returns the patches
  removed. `poe2-export-tables --prune-cache` calls it after the export.
- `poe2-export-tables` prints the date of the schema it decoded with.

## [1.9.0] - 2026-12-15

### Added

- `exportTables({ patch, tables, tablesDir, cacheDir })`: decodes game tables
  into the `<Name>.json` files `createCdnSource` serves, through the same
  bundle cache. A table name decodes every column the schema names and the
  reader knows the type of, `{ name, columns }` only those. Before this the
  tables had to be decoded
  with `pathofexile-dat`'s own CLI, which takes a Path of Exile 2 patch since
  the renumbering to `0.x` and `1.x` for the first game and fails. The three
  columns the toolkit reads that the schema leaves unnamed
  (`PassiveSkills.ApplyToArmour`, `PassiveSkills.GrantedItem`,
  `QuestStaticRewards.WeaponPassives`) are named here.
- `mergeTableRequests(requests)`: one request per table, with the columns of
  every request for it. `exportTables` merges its `tables` the same way, so
  the lists of several extractors can be given together.
- `poe2-export-tables` command: `exportTables` for the columns the packages
  named in `--tables-from` read (their `GGPK_COLUMNS`, or every column of
  their `GGPK_TABLES` for a release before those), with `--patch`, `--tables`
  and `--cache` as the extractor CLIs take them.
- `requiredFlags(argv, usage)` and `resolveReported(patch, note)` in
  `@poe2-toolkit/ggpk/cli`, the flag lookup and the `latest` report the
  extractor CLIs use, for a CLI with flags of its own.

## [1.8.1] - 2026-12-15

### Fixed

- Worker threads that fetch the same bundle into one cache at once no longer
  fail with `ENOENT` on the rename. The temp file was named by the process id
  and a counter, and worker threads share the id and each count from 0 in its
  own copy of the module: two of them wrote the same temp file, and the second
  rename found it gone. The temp name now carries a random UUID.

## [1.8.0] - 2026-12-14

### Added

- `renderBlock` option `markup`: keeps the game's keyword links in the line
  (`[Hit|Hits]`, `[Armour]`) instead of reducing them to the text they show,
  for a tooltip that underlines the word and opens its popup (#40).

## [1.7.0] - 2026-12-13

### Added

- `renderRange(index, statIds, mins, maxs, options?)`: renders stats that span
  a range as one line per block, each changing number as `(low-high)`, and
  `mergeRangeLine`, its merge step. Moved here from the mod extractor so the gem
  extractor can render a skill's level range the same way (#23). The two ends
  pair by the stats each line renders. For a level range,
  `zeroTakesOtherEnd: false` keeps a 0 end without a line (the game shows none)
  and `ascending: false` keeps the first end first.
- `blockStats(index, statId)`: the stats the block describing a stat renders
  together, as `renderBlock` finds it. With `renderBlock`'s `selectBy`, a gem's
  quality bonus renders as the game picks it with the skill's own values
  filled in (#35).

### Changed

- `iconFile` leaves a name that already ends in `.png` as it is, so applying it
  twice is safe; it used to add a second `.png` (#21). No name the toolkit
  produces ends in `.png`, so its own output is unchanged.

### Fixed

- `renderBlock` knows the three numeric value handlers it ignored (#37):
  `add_one`, `subtract_one`, and `degrees_per_second_to_degrees_2dp_if_required`,
  the seconds one turn takes, `360 / value` to 2 decimals as PyPoE has it
  (Blade Vortex: "Blades orbit you every 0.67 seconds", not 540). A line using
  one of them reads differently: four map mods ("Area contains 1 Reactivation
  Runes"), The Mhacha's Gift ("up to 3 Owl Feathers", as poe2db shows it) and
  Blade Vortex's orbit line.
- `renderBlock` (and so `renderRange`) breaks a two-line stat with a real line
  break where the template has a literal `\n`; it used to hand the two
  characters on, and each extractor replaced them itself, mod-extractor not at
  all (#39).

## [1.6.0] - 2026-12-13

### Added

- `iconFile(reference)`: the PNG file a decoded icon is keyed by, a DDS path
  with `.dds` swapped for `.png`, a sprite name with `.png` added.
  `decodeDdsIcons` and `decodeSpriteIcons` key by it, so a consumer that serves
  the PNGs finds the file for a reference without copying the rule. Also on its
  own subpath, `@poe2-toolkit/ggpk/icon-file`, which a browser can import (#17).

## [1.5.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [1.4.1] - 2026-12-11

### Changed

- Files are looked up in the bundle index by path hash. `pathofexile-dat`'s
  loader scanned the whole files table for every lookup, a miss above all:
  extracting the gems of Path of Exile 2 1.0 took 55 s and now takes under a
  second. The API is unchanged.

## [1.4.0] - 2026-12-01

### Added

- `resolveExtractorArgs` in `@poe2-toolkit/ggpk/cli`: parses the extractor flags
  like `parseExtractorArgs` and resolves `--patch latest` to the version the
  patch server serves now, reporting it on stderr.
- Depends on `@poe2-toolkit/patch-version` `^1.0.0`.

## [1.3.0] - 2026-11-30

### Added

- The CDN loader retries a transient failure (a dropped connection, a body cut
  short, the timeout, a 5xx or 429) twice, after 1 s and 3 s. A 404 still fails
  the run at once.

## [1.2.0] - 2026-10-14

### Added

- `renderBlock` takes a chain of indexes (a description file and the files it
  includes, read with the new `csdInclude`) and lists lines the way the game
  does. It reports the stats each line renders, honours `no_description` and
  never renders `table_only` lines.
- `descriptionOrder` option to list stat lines in description file order
  instead of the order of `statIds`.

### Fixed

- Value handlers now follow GGG's rules: `per_minute_to_per_second` divided by
  100 and every value was rounded to an integer, so 30 per minute rendered as
  0% instead of 0.5%. Most other handlers, `!n` conditions and the
  `gem_quality` / `table_only` line flags were ignored, and a value no line
  accepted fell back to the first line.
- A stat described in more than one block now uses the later block.

## [1.1.0] - 2026-09-05

### Added

- `decodeSpriteIcons(source, spriteNames, concurrency?)`, the sprite-name
  counterpart to `decodeDdsIcons`, for the UIImages names GGG's data uses
  alongside DDS paths. Each name resolves through the sprite index and is keyed
  as `<name>.png` - by name, not by backing sheet, since several names can share
  one sheet at different rects.

### Fixed

- `resolveSprite` and `uiSprite` no longer report a miss while the sprite index
  is still downloading. The index was assigned before it was filled, so every
  lookup that raced the first one read an empty map. Sequential callers never
  saw it; decoding 16 icons at once lost 94 of 98 gem hover images, and a miss
  is indistinguishable from art GGG has removed. The in-flight build is
  memoized now, not the map.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.6.1 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.

## [0.6.1] - 2026-07-17

### Fixed

- Bundle cache writes are now atomic (temp file + rename). Previously a
  concurrent `fetchFile` could read a partially written cache file - `readFile`
  happily returns truncated bytes mid-`writeFile` - and the bundle then failed
  to decompress with ooz-wasm's "Failed to decode". Impossible to hit before
  0.6.0's concurrency (fetches never overlapped), near-certain on a cold cache
  with concurrent extractors or `decodeDdsIcons`' 16-way decode; a warm cache
  masked it entirely. Also makes one cache directory safe to share across
  worker threads and processes, whose separate in-flight maps cannot
  deduplicate each other's fetches.

## [0.6.0] - 2026-07-17

### Added

- `mapConcurrent(items, concurrency, fn)`: a general-purpose bounded-concurrency
  loop for independent awaited calls. Results land at their original index
  regardless of completion order, so callers that depend on input order (e.g.
  sprite-atlas packing) are unaffected by which call finishes first.

### Changed

- `decodeDdsIcons` decodes up to 16 distinct DDS paths concurrently by default
  (new optional `concurrency` parameter), instead of one path at a time - each
  decode is dominated by an awaited network fetch, not CPU work.
- `CdnCachingLoader` (`createCdnSource`'s internals) now coalesces concurrent
  requests for the same not-yet-cached bundle into a single fetch, instead of
  each caller racing its own CDN request for identical bytes.

## [0.5.1] - 2026-07-17

### Fixed

- `renderBlock` now fills GGG's bare `{}` placeholder (implicit next value),
  not just `{0}`-style. Previously left the literal `{}` unrendered, e.g. in
  "{}% increased [Armour] from Equipped Body Armour".

## [0.5.0] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the extractor packages; tightened row
  and type safety.

## [0.4.1] - 2026-07-17

### Fixed

- Hardened decoding against malformed CDN data instead of throwing on
  unexpected shapes.

## [0.4.0] - 2026-07-02

### Added

- Decode uncompressed DX10 icons (DXGI formats 28/29/87/88).

### Changed

- Documented output contracts and added field-level JSDoc.

## [0.3.2] - 2026-06-28

### Changed

- Switched to the `pathofexile-dat` public API for the CDN source instead of
  its internal paths.

## [0.3.1] - 2026-06-27

### Fixed

- Fail loudly instead of silently continuing when `pathofexile-dat` internal
  paths break.

## [0.3.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.3.0 release.

## [0.2.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.2.0 release.

## [0.1.0] - 2026-06-23

### Added

- Initial public package, scoped under `@poe2-toolkit`.
