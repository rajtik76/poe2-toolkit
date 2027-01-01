# @poe2-toolkit/stat-descriptions

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/stat-descriptions.svg)](https://www.npmjs.com/package/@poe2-toolkit/stat-descriptions)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=mods)**: the lines of every mod there are written by this package.

Reads **Path of Exile 2's stat description files** and writes a stat as the game
does: at a value, over a range, or as a roll with its range beside it. "42%
increased Armour" is a stat id and a number in the game's data; the words are in
these files.

No dependencies, no file read, no DOM: you hand it the text of a file, or the
blocks an extractor picked from one. Fetching a file is
[`@poe2-toolkit/ggpk`](../poe2-ggpk)'s. How the files look and work is in its
[DATA.md](../poe2-ggpk/DATA.md).

**Code only.** This package contains no game data.

## Install

```sh
npm install @poe2-toolkit/stat-descriptions
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## The functions

| Export | What it does |
| --- | --- |
| `buildStatIndex(csd)` | Parse a `stat_descriptions.csd` (UTF-16 text) into a per-stat index. |
| `csdInclude(csd)` | The `include "..."` path a `.csd` file falls back to, or `null`. |
| `renderBlock(index, statIds, vals, options?)` | Render numeric `(stat, value)` pairs into human-readable lines, through one index or a chain of them. |
| `renderRange(index, statIds, mins, maxs, options?)` | Render stats that span a range (a mod's roll, a skill from one gem level to another) as one line per block, each changing number as `(low-high)`. |
| `mergeRangeLine(minLine, maxLine)` | Merge one line rendered at a range's two ends into `(low-high)` form, the step `renderRange` takes. |
| `renderRolled(index, statIds, values, mins, maxs, options?)` | Render a mod at its rolled values with each roll's range beside it, as the game's advanced tooltip (Alt) shows it: `50(45-54)% increased Spell Damage`, a fixed roll as its number. A range is in the order of the roll's ends: -15 to -10 is `12(15-10)% reduced Charm Charges used`. |
| `mergeRolledLine(valueLine, rangeLine)` | Merge a line rendered at the values with the same line from `renderRange` into `value(first-second)` form, the range as that line has it, the step `renderRolled` takes. The words are the values' line's, as the game keeps them: "Has 1(1-3) Charm Slot". |
| `shownValues(index, statIds, values, options?)` | Each stat's value as its line shows it, its handlers applied (`per_minute_to_per_second`, `divide_by_one_hundred`, `negate`), parallel to `statIds`; `null` where no line shows it. The numbers a tooltip prints: the way back from a shown number to a raw value searches a roll's range for the value shown as that number (mod-core's `rawModValues`). |
| `shownRange(index, statIds, mins, maxs, options?)` | Each stat's range as its line shows it, parallel to `statIds`: `{ min, max }`, the numbers of `renderRange`'s `(low-high)`, handlers applied at both ends and each end picking its line as `renderRange` does. Low to high, as the line writes it (a "reduced" roll of -10 to -20 is 10 to 20); `null` for an end no line shows, and for a stat its line prints no number for ("Instant Recovery"). Where the ends are worded apart ("reduced" at one, "increased" at the other), both are read through the high end's line, the one `renderRange` keeps: -10 to 10 on "10% increased" is -10 to 10. Takes the same options as `renderRange`. |
| `shownUnits(index, statIds, mins, maxs)` | The unit each stat's line writes its value in (`ValueUnit`: `{ divisor, decimals?, rounding? }`), parallel to `statIds`: a leech held in hundredths is `{ "divisor": 100 }`, a "reduced" line's `{ "divisor": -1 }`. `undefined` where the line writes the raw value or no number, `null` where its rule is no unit. |
| `inUnit(unit, value)` | A raw value as its line writes it in that unit: 711 in hundredths is 7.11. |
| `statOrder(index, statId)` | The place of a stat's block in the file, the key `descriptionOrder` sorts by: to put a line written elsewhere (a mod's whole range) among rendered ones in the game's order. |
| `unknownHandlers(index)` | The handlers an index's lines name that the renderer does not know, whose numbers it would show raw. None in any description file of 1.0.0.5.3; a new patch may bring one. |
| `pickStatDescriptions(index, statIds)` | The description blocks a set of stats needs, as JSON (`StatDescriptions`), to render them later without the whole file. |
| `statIndexOf(descriptions)` | An index of those blocks again, for `renderBlock` and `renderRange`. |

`buildStatIndex` returns a `StatIndex`; pass it to `renderBlock` along with
parallel `statIds`/`vals` arrays. `renderBlock` returns a `RenderedBlock` with
`lines` (the rendered text), `lineStatIds` (the supplied stats each line
renders) and `unresolved` (any stat ids with no matching block). All of
these types are exported; see the exported types for full field docs.

The renderer follows the game's description files the way Path of Building
reads them:

- **Value handlers** (`per_minute_to_per_second`, `milliseconds_to_seconds_2dp`,
  `divide_by_ten_1dp_if_required`, `negate_and_double`, ...) transform a value
  before it is printed, keeping the decimals the handler asks for. One named
  `..._2dp_if_required` writes them where the exact value needs as many or more,
  a zero too: 4200 ms is "4.2 seconds" and 4197 ms "4.20 seconds", as the game
  shows two Hateforges (1.0.1.2.3). Every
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
- **`isNamedStat(index, statId)`** says whether a line writes a name in place of the
  stat's value (Mageblood's legacy, a skill, a passive): the value is a number of
  something, no amount.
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

## Rendering stats in a browser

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
a second call with the same set costs nothing. All of it runs in a browser:

```ts
import { renderBlock, statIndexOf } from '@poe2-toolkit/stat-descriptions';

const index = statIndexOf(descriptions);
renderBlock(index, ['local_physical_damage_reduction_rating_+%'], [42], { markup: true }).lines;
// ['42% increased [Armour|Armour]']
```

## License

MIT for the code. Game data is Grinding Gear Games' property; see the repository
[NOTICE](../../NOTICE.md).
