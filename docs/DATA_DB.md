# Research database: every GGG table in SQLite

The extractors read less than a tenth of the tables a patch has. Research into GGG's data
needs the rest too: where a tag comes from, which table holds a string, what
points at a row, which file exists. `scripts/data-db` builds a SQLite database of
every table a patch has, for that. It is a tool of this repository, not an npm
package, and it ships no game data: the database is built on your machine.

## Build it

```sh
npm run build                                  # the scripts use @poe2-toolkit/ggpk's dist
node scripts/golden-fixtures/setup.mjs --db    # the extract, then the database
```

Or, with an extract already there:

```sh
npm run data:db                                # the database of the extract's patch
node scripts/data-db/build.mjs --patch 1.0.0.5.2
node scripts/data-db/build.mjs --force         # build it again, though it is current
node scripts/golden-fixtures/setup.mjs --db --force-db
```

How it is built:

1. The bundle index (`_.index.bin`, which the extract keeps in
   `.ggpk-extract/.cache/<patch>/`) lists every file the patch has, about five
   million paths, read in one pass in about a second.
2. The tables are those of dat-schema's schema for PoE2 whose file
   (`data/balance/<name>.datc64`) the index holds: about 1100 of the 1393 the
   schema lists. `@poe2-toolkit/ggpk`'s `exportTables` decodes them into
   `.ggpk-extract/db/<patch>/tables/` (190 MB of JSON). The first time takes
   some minutes; after that it decodes only what is missing.
3. Node's built-in `node:sqlite` (Node 22.13 on, nothing installed) writes
   `.ggpk-extract/db/<patch>/poe2.db` (about 800 MB): into a new file first,
   moved in place at the end, so a build that stops keeps the database there was.

A database of the same patch, schema and layout is kept: the build says so and
stops in a second. One folder per patch, so two patches can be compared.
`.ggpk-extract/` is gitignored: nothing of it is committed.

## What it holds

| Table | Content |
| --- | --- |
| one per GGG table (`Mods`, `Tags`, `BaseItemTypes`, ...) | its rows; `_index` is the row index, the columns as dat-schema names them; an array is JSON text, a bool 0 or 1 |
| `_columns` | each column's type, whether it is an array, and the table (or enumeration) a key points to (`refs`) |
| `_enums` | dat-schema's enumerations: `ModDomains` 28 is `UNVEILED` |
| `_text` | a full-text index (FTS5) of every string and id of every table, with its table, column and row |
| `_paths` | every file of the bundle index, lower case |
| `_tables` | the tables and their row counts |
| `_skipped` | the tables left out, each with why: dat-schema's columns do not fit the patch's file yet. The build names them too |
| `_meta` | patch, schema date, layout version, when it was built |

## Use it

```sh
node scripts/data-db/query.mjs "SELECT tbl, col, row, text FROM _text WHERE _text MATCH 'soul' AND text = 'soul'"
node scripts/data-db/refs.mjs Tags 1297      # every row whose key or key list points at Tags row 1297
node scripts/data-db/query.mjs --patch 1.0.0.5.2 "SELECT * FROM _meta"
sqlite3 .ggpk-extract/db/1.0.0.5.3/poe2.db   # where the sqlite3 CLI is there
```

`query.mjs` prints the rows as JSON, read only. Keys between tables are row
indexes: join on `_index`, and compare two patches by `Id`, never by row.

## The AI skill

[`.ai/skills/poe2-data/SKILL.md`](../.ai/skills/poe2-data/SKILL.md) is a skill in
the Agent Skills format: how to build the database, its tables, recipes (find a
string or an id, follow keys and key lists, read an enumeration, find a file,
compare two patches) and the pitfalls (keys are row indexes, unnamed columns are
missing, text that lives in files is not in the tables). Give it to your AI agent;
for Claude Code, link it into `.claude/skills/`:

```sh
mkdir -p .claude/skills && ln -s ../../.ai/skills/poe2-data .claude/skills/poe2-data
```
