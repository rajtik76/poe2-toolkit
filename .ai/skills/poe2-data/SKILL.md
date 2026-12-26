---
name: poe2-data
description: Research Path of Exile 2 game data (GGPK tables, bundle file paths) through a local SQLite database of every table of a patch. Use when looking for where GGG's data holds something (a string, an id, a tag, a stat, a file), how tables link, what points at a row, or what changed between patches, before grepping JSON or guessing. Built by scripts/data-db in this repo.
---

# poe2-data: GGG's tables as SQLite

`scripts/data-db` (see `docs/DATA_DB.md`) builds a database of every table a patch has (about 1100 of the
1393 dat-schema lists for PoE2), with the keys between them, a full-text index of
every string and every file path of the bundle index. Ask it before searching
JSON by hand: a question like "where does this tag come from" is two queries.

## Only the live patch

Research the patch the game runs, never an older database. Compare the two first, and build a new one when they differ:

```sh
node scripts/data-db/query.mjs "SELECT value FROM _meta WHERE key = 'patch'"
node -e "import('@poe2-toolkit/patch-version').then(async (m) => console.log(await m.currentPatch()))"
```

A database of an older patch is for comparing the two.

## Build it

```sh
node scripts/golden-fixtures/setup.mjs --db   # extract (if needed), then the database
node scripts/data-db/build.mjs                # the database alone, of the extract's patch
node scripts/data-db/build.mjs --force        # again, though it is current
node scripts/data-db/build.mjs --patch 1.0.0.5.2
```

- Needs the extract: `setup.mjs` keeps the patch's bundle index and table schema
  in `.ggpk-extract/.cache/<patch>/`.
- Writes `.ggpk-extract/db/<patch>/poe2.db` (about 800 MB) from the tables it
  decodes into `.ggpk-extract/db/<patch>/tables/` (190 MB of JSON). The first
  run decodes for some minutes; later runs decode only what is missing.
- A database of the same patch, schema and layout is kept: the build says so and
  stops. `--force` builds it again.
- Nothing of it is committed: `.ggpk-extract/` is gitignored.

## Query it

```sh
node scripts/data-db/query.mjs "SELECT * FROM _meta"            # rows as JSON
node scripts/data-db/query.mjs --patch 1.0.0.5.2 "SELECT ..."   # another patch's database
node scripts/data-db/refs.mjs Tags 1297                         # every row that points at Tags row 1297
sqlite3 .ggpk-extract/db/1.0.0.5.3/poe2.db                      # where the sqlite3 CLI is there
```

## What it holds

| Table | Content |
| --- | --- |
| one per GGG table (`Mods`, `Tags`, `BaseItemTypes`, ...) | its rows; `_index` is the row index, columns as dat-schema names them; an array is JSON text (`json_each` reads it), a bool 0 or 1 |
| `_columns` | `tbl`, `col`, `type` (`foreignrow`, `row`, `enumrow`, `string`, `i32`, ...), `array` (0/1), `refs`: the table (or enumeration) a key points to |
| `_enums` | `enum`, `value`, `name`: dat-schema's enumerations (`ModDomains` 28 is `UNVEILED`) |
| `_text` | FTS5 over every string and id of every table: `text`, `tbl`, `col`, `row` |
| `_paths` | `path`: every file of the bundle index (about five million), lower case |
| `_tables` | `name`, `rows` |
| `_skipped` | `name`, `reason`: tables left out, their schema does not read them on this patch |
| `_meta` | `patch`, `schemaCreatedAt`, `format`, `builtAt`, `tables`, `paths` |

## Recipes

Find a string or an id anywhere (words split on `_` and spaces, not on capitals):

```sql
SELECT tbl, col, row, text FROM _text WHERE _text MATCH 'soul' AND text = 'soul';  -- exact: Tags 1297, Words 2777
SELECT tbl, col, row, text FROM _text WHERE _text MATCH 'soul*' LIMIT 50;           -- prefix: SoulInfluence..., soul_core
SELECT tbl, col, row, text FROM _text WHERE _text MATCH '"increased maximum life"';  -- a phrase
```

What points at a row: `node scripts/data-db/refs.mjs Tags 1297`. It reads every
column `_columns` says refers to the table, one key or a key list:
`Expedition2WarpingRuneStatToTag.Tag` row 1, the `SoulInfluence` mods'
`SpawnWeight_Tags`, ...

Follow keys (they are row indexes, `_index`):

```sql
SELECT s.Id AS stat, t.Id AS tag
FROM Expedition2WarpingRuneStatToTag w
JOIN Stats s ON s._index = w.Stat
JOIN Tags t ON t._index = w.Tag;
```

A key list:

```sql
SELECT m.Id FROM Mods m, json_each(m.SpawnWeight_Tags) j
WHERE j.value = (SELECT _index FROM Tags WHERE Id = 'soul');
```

What a column points to, and an enumeration's name:

```sql
SELECT col, type, array, refs FROM _columns WHERE tbl = 'Mods';
SELECT m.Id, e.name AS domain FROM Mods m
JOIN _enums e ON e.enum = 'ModDomains' AND e.value = m.Domain
WHERE m.Id = 'SoulInfluenceIncreasedLifePercent';                -- ITEM
```

Find a file (`GLOB` with a fixed start uses the index; `LIKE` does not):

```sql
SELECT path FROM _paths WHERE path GLOB 'metadata/items/*.it';
SELECT path FROM _paths WHERE path GLOB '*warping*';             -- anywhere: a full scan, under a second
```

Compare two patches: build both, then attach one to the other in the `sqlite3`
CLI (`query.mjs` runs one statement):

```sql
-- sqlite3 .ggpk-extract/db/1.0.0.5.3/poe2.db
ATTACH '.ggpk-extract/db/1.0.0.5.2/poe2.db' AS old;
SELECT name FROM _tables WHERE name NOT IN (SELECT name FROM old._tables);   -- new tables
SELECT Id FROM Mods WHERE Id NOT IN (SELECT Id FROM old.Mods);               -- new mods
```

## Pitfalls

- Keys are row indexes into the table they point to, not ids: always join on
  `_index`. An `enumrow` column is an index into an enumeration (`_enums`),
  starting at its `indexing` (1 for `ModDomains`).
- One patch per database. GGG reorders rows between patches: compare by `Id`,
  never by `_index`.
- Columns dat-schema leaves unnamed, and those the decoder cannot type, are not
  there. A value that looks wrong may be a column dat-schema has not named yet.
- Only the English tables (`Data/Balance`). Text that lives in files is not in
  the tables: stat description lines (`data/statdescriptions/*.csd`), item
  templates (`metadata/items/**/*.it`), UI layouts. `_paths` says which files
  exist; read one with `@poe2-toolkit/ggpk`'s `createCdnSource(...).file(path)`.
- Tables the schema lists but the patch lacks (about 300 of PoE1 content) are
  not there: `_tables` lists those that are.
- The database is built, never edited: change nothing in it; build it again.
