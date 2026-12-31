# @poe2-toolkit/rune-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/rune-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/rune-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=augments)**: the Augments sheet shows what this package produces, with the code that gets it.

Builds **Path of Exile 2 rune / soul-core** data and icons from the
official GGPK / patch server, in a flat shape a build front-end can consume.

It mirrors [`@poe2-toolkit/item-extractor`](../poe2-item-extractor) and
[`@poe2-toolkit/gem-extractor`](../poe2-gem-extractor): source-agnostic, built on a
[`@poe2-toolkit/ggpk`](../poe2-ggpk) source, returning formatted data and decoded
icon PNGs rather than writing into the package. A soul core is a base item, so its
icon is the base's visual identity - the same art the item extractor decodes; this
package decodes it too, so it stands alone.

**Code only.** This package contains no game data or art.

## Install

```sh
npm install @poe2-toolkit/rune-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

The library **returns formatted data**. It performs no I/O of its own beyond what
the source serves, and it never writes to disk.

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractRunes } from '@poe2-toolkit/rune-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables this extractor reads. Once per patch.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data, icons } = await extractRunes(source);
```

> `currentPatch()` asks the patch server which version is live. The CDN serves
> only that one, so a pinned version 404s as soon as GGG ships an update.

`exportTables` decodes the tables into `tablesDir`. `GGPK_COLUMNS` lists the
columns this extractor reads per table, so nothing else is decoded, and
`GGPK_TABLES` the tables alone: see
[Decoding the tables](../poe2-ggpk#decoding-the-tables).

`extractRunes(source)` resolves to a `RuneBundle` - the rune `data` plus decoded
`icons`:

```ts
interface RuneBundle {
  data: RuneData;         // runes keyed by the game's id
  icons: RuneIconsResult; // decoded icon PNGs + a pack/skip report
  descriptions: StatDescriptions; // the description blocks of every stat the augments grant
}
```

The steps are exported separately too: `buildRunes(source)` for the data,
`buildRuneIcons(source, data)` for the PNGs and
`buildRuneDescriptions(source, data)` for the descriptions. `descriptions` are
the blocks of GGG's `stat_descriptions.csd` that write `effectStats` and
`bondedStats` (`pickStatDescriptions` from `@poe2-toolkit/ggpk`): an item's
tooltip sums the stats of its socketed augments and writes them through them,
as the game does ("36% increased Armour, Evasion and Energy Shield" from two
Greater Iron Runes). A third of them are stats no item mod rolls, so
mod-extractor's `descriptions` do not cover them.

Field-level docs live on the exported types themselves - `Rune`, `RuneIconsResult`
- so your editor shows each field's meaning on hover and they ship in the `.d.ts`.
The rest of this section is the shape and the rules the types alone don't tell you.

### `data`: the runes (`RuneData`)

`RuneData` is a plain object keyed by the **game's id** of the augment, the cell
`BaseItemTypes.Id` as it is, with its shown name inside (`name`). The id is the unique
identifier of an augment: item-core, tooltip-core and the paper doll packages take it, and a
name finds it but never stands for it. Each value is a `Rune` (here with one of its three slots in
`effectsMarkup`, `bondedMarkup`, `effectStats` and `bondedStats`):

```json
"Metadata/Items/SoulCores/RuneFire": {
  "name": "Desert Rune",
  "hash": 1021849378,
  "levelRequirement": 15,
  "effects": [
    "Martial Weapon: Adds 7 to 11 Fire Damage",
    "Wand or Staff: Gain 14% of Damage as Extra Fire Damage",
    "Armour: +14% to Fire Resistance"
  ],
  "effectsMarkup": ["Armour: +14% to [Resistances|Fire Resistance]"],
  "bonded": [
    "Martial Weapon: 30% increased Ignite Magnitude",
    "Wand or Staff: 30% increased Ignite Magnitude",
    "Armour: +20 to maximum Life",
    "Armour: +20 to maximum Mana"
  ],
  "bondedMarkup": ["Armour: +20 to maximum Life", "Armour: +20 to maximum Mana"],
  "effectStats": [{ "slot": "Armour", "stats": [{ "stat": "base_fire_damage_resistance_%", "value": 14 }] }],
  "bondedStats": [
    { "slot": "Armour", "stats": [{ "stat": "base_maximum_life", "value": 20 }, { "stat": "base_maximum_mana", "value": 20 }] }
  ],
  "slotClasses": { "Martial Weapon": [], "Wand or Staff": ["Wand", "Staff"], "Armour": [] },
  "slotFlags": { "Martial Weapon": "WEAPON", "Wand or Staff": null, "Armour": "ARMOUR" },
  "slotIds": { "Martial Weapon": "Martial Weapon", "Wand or Staff": "Wand or Staff", "Armour": "Armour" },
  "icon": "Art/2DItems/Currency/Runes/FireRune.dds",
  "socketArt": "Art/2DArt/UIImages/InGame/RuneSocketFilled",
  "socketArtShown": "Art/2DArt/UIImages/InGame/RuneSocketFilled",
  "type": "Rune",
  "typeMarkup": "[Rune|Rune]",
  "limit": null,
  "stackSize": 10,
  "description": null,
  "extraDescription": null,
  "flavourText": null,
  "socketBound": false,
  "canSocketInUniqueItems": true,
  "canSocketInJewellery": true,
  "canSocketInCorruptedSanctified": true,
  "canSocketInMartialArtistSlots": true
}
```

- **`name`** is the name the game shows (`BaseItemTypes.Name`), each once in the data.
  To find the id of a name, look for the entry that has it.
- **`hash`** is the game's number of the augment (`BaseItemTypes.HASH32`). It is given for
  information only: the id is the identifier, and nothing is keyed or linked by the
  number.
- **`levelRequirement`** is the character level to equip, or `null` when the core
  requires none (a `RequiredLevel` of 0 becomes `null`).
- **`effects`** are rendered stat lines, each `"<slot>: <rendered stat>"`. The
  slot comes from `SoulCoreStatCategories.Display` (e.g. `All Equipment`,
  `Martial Weapon`, `Armour`), or the category's `Id` where GGG leaves the
  display empty (`Helmet`, `Boots`, `Body Armour`, ...); one soul core groups
  several slot categories, so a single rune's effects span more than one slot.
  Within a slot the lines follow the description file's order, and a multi-line
  stat keeps a real newline.
- **`bonded`** are the bonded effects (`SoulCoreStats.BondedStats`), in the same
  `"<slot>: <rendered stat>"` form; empty when the rune has none.
- **`icon`** is the raw GGPK DDS path of the soul core base's art (`null` if none),
  decoded to PNG by `buildRuneIcons`.
- **`socketArt`** is what the game draws in a socket holding the augment, over
  the empty ring: a UIImages sprite name from `CustomSocketArt.Art`
  (`Art/2DArt/UIImages/InGame/RuneSocketFilledFire`), each augment its own
  (fire, cold, Abyss, Azmeri runes). `null` for an augment the table has no row
  for (idols, the ward and charging runes, a few others): no table names what
  the game draws for those.
- **`socketArtShown`** is what the game shows in the socket, every augment's:
  its `socketArt`, else the art of its kind (`DEFAULT_SOCKET_ART`): a rune's
  `RuneSocketFilled`, a soul core's `SoulCoresSocketFilled`, an idol's Azmeri
  art of its colour tag (`primal_idol`, `sacred_idol`, `vivid_idol`,
  `wild_idol`). No table holds these defaults; they were seen in the game (a
  Lesser Ward Rune shows the rune's, an Idol of Kraityn the vivid Azmeri art,
  and every idol with a row has the Azmeri art of its tag), the soul core's by
  likeness (one soul core has no row). `null` for the four Carved idols, tagged
  `rune` with no colour: what the game shows for them is not known.
  `buildSocketArtIcons` decodes it to the name plus `.png`.
- **`effectsMarkup`** and **`bondedMarkup`** are the lines as the game's own
  tooltip writes them: keyword links kept (`All Equipment: +6 to
  [Dexterity|Dexterity]`, the slot's links too), and the slot named as the game
  names it. Where a category has no display, the game names it by the item
  classes it targets, not by its id: `Helmets: ...` where `effects` reads
  `Helmet: ...` (checked against the game). A tooltip reads a link's key to
  underline the word and open its popup.
- **`slotClasses`** maps each slot the lines name, as `effectsMarkup` writes it
  without its links (`Helmets`, `Wand or Staff`), to the item classes it
  applies to: `ItemClasses.Id`, the same as item-extractor's `itemClass`
  (`{ "Wand or Staff": ["Wand", "Staff"], "Helmets": ["Helmet"] }`), from
  `SoulCoreStatCategories.TargetItemClasses`. The game names no classes for
  `All Equipment`, `Armour` and `Martial Weapon`: their lists are empty, and
  `slotFlags` says which items they cover. With both a planner picks the slots
  of an item an augment is socketed in (tooltip-core's `socketed: { slots }`).
- **`slotFlags`** maps the same keys to the item class flag a slot needs
  (`SoulCoreStatCategories.ItemClassFlag`, by the schema's `ItemClassFlags`
  names): `Martial Weapon` `WEAPON`, `Armour` `ARMOUR`, `Weapon` `WEAPON` beside
  its caster classes, `null` for a slot of its classes alone. A slot applies to
  an item whose class is in `slotClasses` or has the flag (item-extractor's
  `classFlags`: a crossbow has `WEAPON`, a wand does not, a shield and a focus
  have `ARMOUR`); one with neither, `All Equipment`, to any.
- **`effectStats`** and **`bondedStats`** are the stats behind the lines, one
  entry per slot (`SoulCoreStats` row): `{ slot, stats: [{ stat, value }] }`,
  the slot keyed as in `slotClasses` (empty for a line without one), the values
  raw. An item applies them as it applies its own mods: an Iron Rune's
  `local_physical_damage_+%` raises a weapon's physical damage, which
  tooltip-core's item tooltip shows. A stat the game never scales (`Stats.IsScalable`)
  has `scalable: false`: an item's "increased effect of Socketed Augment Items" does not
  raise it (Legacy of Northpaw's "Base Critical Hit Chance").
- **`itemTags`**, only on an augment that has them, are the tags it gives the
  item it is socketed in, one entry per slot: `{ slot, tags }`, the slot keyed
  as in `slotClasses`. The six warping runes give one each: Medved's Tending's
  "Body Armour: Can roll Soul modifiers" gives a body armour `soul`, so the
  mods whose spawn weights ask for `soul` roll on it (mod-extractor's
  `canRoll` with the tag among the item's). From the `effectStats` that
  `Expedition2WarpingRuneStatToTag` maps to a tag
  (`warping_rune_add_item_tag_2` to `soul`).
- **`slotIds`** maps the same keys to the category's `SoulCoreStatCategories.Id`
  (`"Weapon": "Martial Or Caster Weapon"`, `"Helmets": "Helmet"`): a key that
  does not change with the shown text.
- **`type`** is the augment's kind as the player reads it: `Rune`, `Soul Core`,
  `Idol`, `Abyssal Eye` (the gazes) or `Congealed Mist` (`Raven-Touched Shard`).
  `typeMarkup` keeps the link. Go by this field, not the name: 18 idols have a
  `Talisman` base id, and the unique augments name no kind at all.
- **`effectStat`** is the stat of an item that raises the effect of its augments of
  this kind: `local_rune_effect_+%` ("100% increased effect of Socketed Runes") for a
  rune, `local_soul_core_effect_+%` for a soul core, `null` for the other kinds. One
  stat raises every kind: `local_socketed_items_effect_+%` ("Socketed Augment Items").
- **`limit`** is how many of the augment an item may hold, or `null` when there
  is no limit: `count`, and `label`, what the game writes after "Limited to"
  (`1`, or `1 Ancient Augment` for the unique augments; `labelMarkup` keeps its
  link). `id` is the limit's row (`SoulCoreLimits.Id`: `GenericLimit1`,
  `AncientAugment`, `AldursLegacyLimit1`); `shared` is `true` where the limit
  counts a kind of augment together, every augment of that `id` (one Ancient
  Augment in an item, whichever), `false` where it counts the augment alone.
- **`stackSize`** is the base's stack size (10 or 1), or `null` for the unique
  augments, which are no currency items.
- **`description`** is the augment's own text, worded for the slots it fits:
  `Place into an empty Augment Socket in a Body Armour or a Focus to apply its
  effect to that item. ...`. It comes from `SoulCores.Description`, else from
  the base's `CurrencyItems.Description`, and is `null` when neither has one
  (80 augments in 1.0.0.3.3, such as `Desert Rune`). The game's generic text,
  `ClientStrings.ItemDescriptionSoulCore`, is not filled in here.
  `descriptionMarkup` keeps the `[Augment]` links.
- **`extraDescription`** is a further line a few augments carry (`Forged by the
  Passion of Aldur`), or `null`; `extraDescriptionMarkup` keeps its links. The
  game does not show it on the augment's own tooltip.
- **`flavourText`** is the base's flavour text (104 augments: the gazes, the
  Aldur runes, `Raven-Touched Shard`, ...), lines split by `\n`, or `null`.
- **`canSocketInUniqueItems`**, **`canSocketInJewellery`** and
  **`canSocketInCorruptedSanctified`** say where the augment goes
  (`SoulCores.CanSocketInUniqueItems`, ...): the Aldur runes go in no unique and
  no jewellery, an Iron Rune anywhere.
- **`canSocketInMartialArtistSlots`** is `SoulCores.CanSocketInMartialArtistSlots`
  as it is: `true` on 128 runes and three idols in 1.0.0.5.3. Those are
  the Martial Artist's chakras (Path of Building's `canSocketInChakraSlots`), no
  item's sockets, so item-core does not read it. `buildRunes` throws for tables decoded without the
  column: decode them again.
- **`socketBound`** is `true` for an augment that, once socketed, cannot be
  replaced (91 on 1.0.1.2.2, Astrid's Creativity among them); its tooltip says "Socket-bound".

### `icons`: the decoded PNGs (`RuneIconsResult`)

`icons.icons` is PNG bytes keyed by output path - each rune's `icon` DDS path with
its extension swapped to `.png`, which the CLI writes as files under `icons/`.
Each rune's `socketArtShown` sprite name is decoded too (`buildSocketArtIcons`), keyed
by the name plus `.png`. Icons are deduplicated, so it's one PNG per distinct `icon`. `icons.report` counts
what happened: `packed` decoded successfully, `missing` could not be served or
decoded (skipped, never substituted), and `missingRefs` names them. Rune art lives under `Art/2DItems/...` as
uncompressed DX10 textures (dxgi 28); the patch CDN serves them and `decodeDds`
handles that format, so a pure `createCdnSource` decodes all of them.

`icons.icons` also carries the three fixed **item-socket UI textures**, keyed by
stable logical paths rather than raw GGG texture paths:

- `ui/rune-socket.png` - the rune content only, no ring (`runesocketfilled`)
- `ui/soul-core-socket.png` - the soul-core content only, no ring (`soulcoressocketfilled`)
- `ui/socket-empty.png` - the bare metal ring
  (`soulcoressocketempty`; GGG ships no rune-specific empty, so this is shared)

These are UI chrome, not per-rune data, and all three are distinct layers. The ring
(`socket-empty`) is drawn for every socket; the filled textures carry only the
content and are layered over the ring for an occupied socket, so the ring stays
visible whatever the socket holds. `buildSocketIcons(source)` builds them alone;
`icons.report` sums their pack/skip counts in with the rune icons.

## CLI: write the bundle to disk

```sh
poe2-rune-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/runes
```

All four flags are required. It writes `runes.json`, `stat-descriptions.json`
(the bundle's `descriptions`) and the icon PNG tree under `icons/`.

`--patch latest` asks the patch server for the version it serves now, the
only one the CDN still has; `--tables` must be decoded from that same patch,
with `poe2-export-tables` from `@poe2-toolkit/ggpk`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/rune-extractor \
  --tables ./tables/English \
  --cache ./.cache
```


## How it works

Where each piece of data lives in the game files, what the columns mean and how
they join is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-rune-extractor/DATA.md).

- Soul cores carry only numeric `(stat id, value)` pairs. The package joins
  `SoulCores` -> `SoulCoreStats` -> `Stats` and renders each pair to text with the
  stat-description engine from `@poe2-toolkit/ggpk` (GGG's own
  `stat_descriptions.csd`, read straight from the GGPK).
- Each effect line is prefixed with the equipment slot it applies to, from
  `SoulCoreStatCategories` (e.g. `All Equipment: +9 to Dexterity`,
  `Martial Weapon: Adds 4 to 6 Fire Damage`).
- A soul core's icon is its base's `ItemVisualIdentity` (the same art the item
  extractor decodes), kept as a raw DDS path and decoded to PNG by
  `buildRuneIcons`. An icon the source cannot serve is skipped and reported, never
  pulled from a vendored asset.
- The three item-socket UI textures are decoded by `buildSocketIcons` from fixed
  GGG paths under `art/textures/interface/2d/2dart/uiimages/ingame/` into the same
  stable-named, skip-and-report contract.
- The type, the limit and the description join `SoulCores` to `SoulCoreTypes`,
  `SoulCoreLimits` and `ClientStrings2`; the stack size and most descriptions
  come from the base's `CurrencyItems` row.
- Cores whose name contains `DNT` (`[DNT]`, `[DNT-Unused]`) are dropped, names
  are trimmed, and a `RequiredLevel` of 0 becomes `null`. These rules follow Path
  of Building's soul-core export.

### Tables and columns this needs

`SoulCores` (`BaseItemType`, `RequiredLevel`, `Limit`, `Description`,
`ExtraDescription`, `Type`, `IsSocketBound`, `CanSocketInUniqueItems`,
`CanSocketInJewellery`, `CanSocketInCorruptedSanctified`,
`CanSocketInMartialArtistSlots`), `SoulCoreStats` (`SoulCore`, `StatCategory`,
`Stats`, `StatsValues`, `BondedStats`, `BondedStatsValues`),
`SoulCoreStatCategories` (`Id`, `Display`, `TargetItemClasses`, and
`ItemClassFlag`, which dat-schema names since dat-schema#273), `ItemClasses`
(`Id`, `Name`), `SoulCoreTypes` (`Id`, `Name`, `EffectStat`),
`SoulCoreLimits` (`Id`, `Limit`, `Text`), `ClientStrings2` (`Text`), `CurrencyItems`
(`BaseItemType`, `StackSize`, `Description`), `BaseItemTypes` (`Id`, `HASH32`, `Name`,
`ItemVisualIdentity`, `FlavourText`, `Tags`), `FlavourText` (`Text`), `ItemVisualIdentity`
(`DDSFile`), `CustomSocketArt` (`BaseItemType`, `Art`), `Expedition2WarpingRuneStatToTag`
(`Stat`, `Tag`), `Tags` (`Id`) and `Stats` (`Id`, `IsScalable`) are
required - a source whose `tablesDir` lacks one will throw reading the
missing table file. `GGPK_COLUMNS` lists these tables with the columns the
extractor reads: give it to `@poe2-toolkit/ggpk`'s `exportTables`.

## Attributions and legal

This is an unofficial, fan-made project, **not** affiliated with, endorsed by, or
sponsored by Grinding Gear Games. "Path of Exile 2" is a trademark of Grinding
Gear Games, and all game content, data, and art are their property. Thank you to
Grinding Gear Games for making Path of Exile 2.

GGPK access is provided by [`@poe2-toolkit/ggpk`](../poe2-ggpk), which builds on
[`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer) (MIT, © SnosMe).
Full attribution is in the repository [NOTICE](../../NOTICE.md).

## License

MIT - see [LICENSE](./LICENSE).
