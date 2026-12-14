# @poe2-toolkit/tooltip-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tooltip-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/tooltip-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Builds what [`@poe2-toolkit/tooltip-core`](../poe2-tooltip-core) draws **Path of
Exile 2 tooltips** from, straight from the official GGPK / patch server: the
game's text colours, its keyword popups, the tooltip art and the anointment
items a notable's tooltip shows.

It works like the other extractors: source-agnostic, built on a
[`@poe2-toolkit/ggpk`](../poe2-ggpk) source, returning data and decoded PNGs
rather than writing anything.

**Code only.** This package ships no game data and no art. Everything it produces
is read from the patch server at run time and handed back to you.

## Install

```sh
npm install @poe2-toolkit/tooltip-extractor @poe2-toolkit/ggpk
```

Node 22+. ESM only. TypeScript types are included.

## The contract

```ts
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { extractTooltips } from '@poe2-toolkit/tooltip-extractor';

const source = await createCdnSource({
  patch: await currentPatch(),
  tablesDir: './tables/English',
  cacheDir: './.cache',
});

const { data, icons } = await extractTooltips(source);
```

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
}
```

- **`colours`** are the game's own: the `MarkupColours` block of
  `metadata/ui/uisettings.xml`, the colour each markup tag in the game's text
  (`<magic>{...}`, `<unmet>{...}`) stands for, 181 of them. Three values give
  `#rrggbb`; the outline colours have four, alpha first, and give `#rrggbbaa`.
- **`keywords`** are the popups an underlined word opens, keyed by the id a link
  in the text names (`[Hit|Hits]` links `Hit`). A `definition` keeps the game's
  markup, so it links further keywords; paragraphs are split by a blank line.
  Left out: popups GGG marks unreleased (`[DNT]`), and popups without a title of
  their own, which show an item or a modifier instead and come with the item
  tooltips.
- **`art`** names UI sprites, as gem-extractor's `tooltipArt` does: the passive
  tree headers (normal, notable, keystone, jewel socket; each a left cap, a
  middle strip and a right cap), and the pin button (`art.pin`: the pin, the
  cross and their square background). `icons` holds each as a PNG keyed by `iconFile(name)` from
  `@poe2-toolkit/ggpk`: `Art/2DArt/UIImages/InGame/NotablePassiveHeaderLeft.png`.
  A sprite the patch cannot serve is skipped and counted in `report.missing`.

- **`anointments`** are the items that anoint a notable onto an amulet
  (`BlightCraftingItems`), keyed by the short name a tree node's `recipe` lists
  (`Ire`): the base's name (`Diluted Liquid Ire`) and its icon, a DDS path.
  `icons` holds each icon as a PNG keyed by `iconFile(icon)`.

`buildKeywords`, `buildAnointments`, `readMarkupColours`, `parseMarkupColours`
and `buildTooltipIcons` are exported for a caller that needs one part.

### Tables and columns this needs

`KeywordPopups`: `Id`, `Term`, `Definition`. `BlightCraftingItems`:
`BaseItemType`, `NameShort`. `BaseItemTypes`: `Name`, `ItemVisualIdentity`.
`ItemVisualIdentity`: `DDSFile`. `GGPK_TABLES` lists the tables. The colours come
from a file, not a table: `metadata/ui/uisettings.xml`, fetched through the
source.

## CLI: write the bundle to disk

```sh
poe2-tooltip-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/tooltips
```

All four flags are required. It writes `tooltips.json` and the PNG tree under
`icons/`.

## How it works

Where each piece lives in the game files is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-tooltip-extractor/DATA.md).

## Attributions and legal

This is an unofficial, fan-made project, **not** affiliated with, endorsed by, or
sponsored by Grinding Gear Games. "Path of Exile 2" is a trademark of Grinding
Gear Games, and all game content, data, and art are their property. This package
ships code only and stores nothing derived from the game. Thank you to Grinding
Gear Games for making Path of Exile 2.

GGPK access is provided by [`@poe2-toolkit/ggpk`](../poe2-ggpk), which builds on
[`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer) (MIT, © SnosMe).
Full attribution is in the repository [NOTICE](../../NOTICE.md).

## License

MIT - see [LICENSE](./LICENSE).
