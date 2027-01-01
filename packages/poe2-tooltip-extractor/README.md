# @poe2-toolkit/tooltip-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tooltip-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/tooltip-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=tooltips)**: the Tooltips sheet shows what this package produces, with the code that gets it.

Builds, from the official GGPK / patch server, what
[`@poe2-toolkit/tooltip-core`](../poe2-tooltip-core) draws **Path of Exile 2
tooltips** from: the game's text colours, its keyword popups, the tooltip art,
the anointment items a notable's tooltip shows, the item frames an augment's
tooltip is drawn in, and the UI texts a gem's and an augment's tooltip read.

It works like the other extractors: source-agnostic, built on a
[`@poe2-toolkit/ggpk`](../poe2-ggpk) source, returning data and decoded PNGs
rather than writing anything.

**Code only.** This package contains no game data or art.

## Install

```sh
npm install @poe2-toolkit/tooltip-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractTooltips } from '@poe2-toolkit/tooltip-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables this extractor reads. Once per patch.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data, icons } = await extractTooltips(source);
```

`exportTables` decodes the tables into `tablesDir`. `GGPK_COLUMNS` lists the
columns this extractor reads per table, so nothing else is decoded, and
`GGPK_TABLES` the tables alone: see
[Decoding the tables](../poe2-ggpk#decoding-the-tables).

`extractTooltips(source)` resolves to a `TooltipBundle`:

```ts
interface TooltipBundle {
  data: TooltipData;         // what buildTooltip takes, see tooltip-core
  icons: TooltipIconsResult; // the art as PNGs + a pack/skip report
}

interface TooltipData {
  colours: Record<string, string>;   // markup tag -> CSS colour: { magic: '#8888ff', ... }
  keywords: Record<string, Keyword>; // popup id -> { term, definition }
  art: TooltipArt;                   // UI sprite names of the art
  anointments: Record<string, AnointmentItem>; // 'Ire' -> { name, icon }
  strings: Record<string, string>;   // ClientStrings id -> text: { ItemDisplaySkillGemCastTime: 'Cast Time', ... }
  images: Record<string, string>;    // inline mark -> UI sprite: { support_context_spell: 'Art/.../SupportContextTriggerSpell', ... }
  frames: Record<string, ItemFrame>; // ItemFrameType id -> { header, headerDouble, doubleLine, separator, colour }
  jewelRadii?: Record<string, string>; // a jewel's radius -> its size: { 1000: 'Small', 1500: 'Very Large', ... }
}
```

- **`colours`** are the game's own: the `MarkupColours` block of
  `metadata/ui/uisettings.xml`, the colour each markup tag in the game's text
  (`<magic>{...}`, `<unmet>{...}`) stands for, 181 of them. Three values give
  `#rrggbb`; the outline colours have four, alpha first, and give `#rrggbbaa`.
  Two more are no tag's but settings of the same file (`parseUiColours`), the colour of a
  desecrated mod's tier: `VeiledModAbyssHighlighted`, green, and `VeiledModBreachHighlighted`,
  the purple of a mod of the Genesis Tree.
- **`keywords`** are the popups an underlined word opens, keyed by the id a link
  in the text names (`[Hit|Hits]` links `Hit`). A `definition` keeps the game's
  markup, so it links further keywords; paragraphs are split by a blank line.
  Left out: popups GGG marks unreleased (`[DNT]`), and popups without a title of
  their own, which show an item or a modifier instead and come with the item
  tooltips.
- **`art`** names UI sprites, as gem-extractor's `tooltipArt` does: the passive
  tree headers (normal, notable, keystone, jewel socket; each a left cap, a
  middle strip and a right cap), the gem tooltip's art (`art.gem`: the title bar,
  the lineage one, the common background, the stat line band, the separator, the
  icon frame, the tabs (`tabActive`, `tabInactive`, `tabDivider`), the same sprites as gem-extractor's `tooltipArt`), the options
  of a quest reward (`art.options`: a row, the box of a number and the numbers, plain and lit), what an
  item's mods are drawn over (`art.item`: the dark band of the advanced view, the green one of a
  desecrated mod, the purple one of the Genesis Tree's, the green gem of the header, the mask of a Vaal
  unique's and the eye of Hinekora's Lock), and the pin
  button (`art.pin`: the pin, the cross and their square background, and
  `pin4k`, `close4k`, the outlined 4K sprites of the pin and the cross that
  GGG's web tree draws). `art.gem`
  also names the frame round a gem's tooltip (`border`) and a support's skill
  boxes (`supportBox`): the two boxes are cut from the one texture that holds
  both, see DATA.md. `icons` holds each as a PNG keyed by `iconFile(name)` from
  `@poe2-toolkit/ggpk`: `Art/2DArt/UIImages/InGame/NotablePassiveHeaderLeft.png`.
  A sprite the patch cannot serve is skipped and counted in `report.missing`, by
  name in `report.missingRefs`.

- **`strings`** are the game's UI texts a gem's, an augment's and an item's tooltip read, from
  `ClientStrings` and `ClientStrings2`, keyed by `Id`: only the rows `TOOLTIP_STRINGS` of
  tooltip-core names (row labels such as `"Cooldown Time"`, value templates such
  as `"{0}s ({1} uses)"`, the line on how a gem is used, an item's
  `"[Evasion|Evasion Rating]"` and `"Cold Damage"`). Line breaks come out as
  `\n`.
- **`images`** are the game's inline images, the `MarkupImages` block of
  `uisettings.xml`: the sprite a text's `<<mark>>` draws
  (`<<support_context_spell>>` in a skill's name), a UI sprite or a DDS path.
  A controller's buttons (`Controller/*`) are left out: the game draws them on
  a console only. `icons` holds each as a PNG.
- **`frames`** are the frames an item's tooltip is drawn in, one per row of
  `ItemFrameType`, keyed by its `Id` (`Currency`, `Gem`, `Normal`, `Magic`,
  `Rare`, `Unique`, ...): the header art behind a one-line title (`header`) and
  a two-line one (`headerDouble`, a rare's name over its base), whether the
  title takes two lines (`doubleLine`), the line between sections
  (`separator`) and the frame's colour (`colour`, `#rrggbb`, the item name's).
  An augment's tooltip is drawn in `Currency`, an item's in its rarity's. `icons` holds every sprite as a
  PNG. A frame whose art the patch's UI image index lacks is left out: two rows
  name PoE1 headers PoE2 does not ship (`DivinationCard`,
  `RunicSupporterFoil`), so `frames` has 15 of the 17 rows and no sprite of a
  frame counts as missing.
- **`jewelRadii`** are the names of the jewels' sizes, a jewel's "Radius" line, by
  the radius its mods give (`local_jewel_effect_base_radius`), from
  `PassiveJewelRadii`.
- **`keywordItems`** are the items a word of a text can name, by the key its link names
  (`[GreaterEssencePhysical|...]`): the item's id, as item-extractor keys it, and its
  icon, a DDS path. `icons` holds each icon as a PNG keyed by `iconFile(icon)`.
- **`anointments`** are the items that anoint a notable onto an amulet
  (`BlightCraftingItems`), keyed by the short name a tree node's `recipe` lists
  (`Ire`): the base's name (`Diluted Liquid Ire`) and its icon, a DDS path.
  `icons` holds each icon as a PNG keyed by `iconFile(icon)`.

`buildKeywords`, `buildKeywordItems`, `buildAnointments`, `buildStrings`, `buildFrames`, `buildJewelRadii`, `readMarkupColours`,
`parseMarkupColours`, `parseMarkupImages`, `readUiSettings` and `buildTooltipIcons` are
exported for a caller that needs one part. `TOOLTIP_ART` is the art they name,
`SUPPORT_BOXES_SPRITE` the texture the two skill boxes are cut from, `UI_SETTINGS_PATH`
where `uisettings.xml` is.

### Tables and columns this needs

`KeywordPopups`: `Id`, `Term`, `Definition`, `ItemReference`. `KeywordPopupItemReference`:
`BaseItemType`, `UniqueName`, `ItemVisualIdentity`. `Words`: `Text`. `BlightCraftingItems`:
`BaseItemType`, `NameShort`. `BaseItemTypes`: `Id`, `Name`, `ItemVisualIdentity`.
`ItemVisualIdentity`: `DDSFile`. `ClientStrings` and `ClientStrings2`: `Id`,
`Text`.
`ItemFrameType`: `Id`, `DoubleLine`, `HeaderSingle`, `HeaderDouble`, `Color`,
`Separator`. `PassiveJewelRadii`: `ID`, `Radius`. `GGPK_COLUMNS` lists them for `exportTables`. The colours come
from a file, not a table:
`metadata/ui/uisettings.xml`, fetched through the source.

## CLI: write the bundle to disk

```sh
poe2-tooltip-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/tooltips
```

All four flags are required; `--tables` must be decoded from the same patch,
with `poe2-export-tables` from `@poe2-toolkit/ggpk`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/tooltip-extractor \
  --tables ./tables/English \
  --cache ./.cache
```

It writes `tooltips.json` and the PNG tree under `icons/`.

## How it works

Where each piece lives in the game files is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-tooltip-extractor/DATA.md).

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
