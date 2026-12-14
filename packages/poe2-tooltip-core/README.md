# @poe2-toolkit/tooltip-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tooltip-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/tooltip-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

The **Path of Exile 2 tooltips** as data. Give it a passive tree node and get the
tooltip the game draws for it: the text, the colour of every run of it, the
underlined words and the popups they open, and the art. Framework-agnostic: no
DOM, no React. [`@poe2-toolkit/tooltip-react`](../poe2-tooltip-react) draws it.

**Code only.** The colours, popups and art come from
[`@poe2-toolkit/tooltip-extractor`](../poe2-tooltip-extractor), read from the
game's files at run time.

This first version covers the passive tree. Gems and items come next (#40).

## Install

```sh
npm install @poe2-toolkit/tooltip-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { shownNode } from '@poe2-toolkit/tree-core';

const node = shownNode(tree, 52847, allocation);            // the node as the build shows it
const tooltip = buildTooltip({ kind: 'node', node }, tooltipData);

// A node known outside the tree (a planner's reference) needs only what the tooltip reads:
buildTooltip({ kind: 'node', node: { name, nameMarkup, stats, statsMarkup, isNotable: true, recipe } }, tooltipData);
```

`tooltipData` is the `data` of `extractTooltips` from the extractor. One call
gives the whole tooltip:

```ts
interface Tooltip {
  frame: 'normal' | 'notable' | 'keystone' | 'jewel' | null; // the header's kind
  header: { left: string; middle: string; right: string } | null; // its art
  title: Line;
  sections: Line[][];        // a gap between two of them
  anointment: { name: string; icon: string }[]; // a notable's anointment items, shown by the title
  align: 'left' | 'center';  // the sections: a node's stats left, a keyword popup centred
}

type Line = Span[];          // an empty line is a gap between paragraphs

interface Span {
  text: string;
  colour: string;            // a key of tooltipData.colours, e.g. 'magic'
  keyword?: string;          // underline it; its popup is buildTooltip({ kind: 'keyword', id })
  underline?: true;
  italic?: true;
  bold?: true;
}
```

The art is UI sprite names, an anointment item's icon a DDS path. The extractor
writes each as a PNG named by `iconFile(reference)` from `@poe2-toolkit/ggpk`.

### Keyword popups

An underlined word carries the key of its popup. The popup is a tooltip of its
own, built by the same call:

```ts
const popup = buildTooltip({ kind: 'keyword', id: 'Ignite' }, tooltipData);
```

Its text links further popups the same way. Nothing is built before someone
opens it: following every link from one popup reaches over a hundred others.
`buildTooltip` throws for an id the data has no popup for; a link to one reads as
plain text, so a span's `keyword` is always one it has.

### Colours

A span names its colour by the game's own markup tag (`magic`, `unique`,
`valuedefault`), and `tooltipData.colours` maps the tag to the colour the game
uses. To restyle, change the map, or the CSS variables `tooltip-react` reads.
The markup can spell a colour out (`<rgb(110,87,66)>{...}`); the span's `colour`
is then the CSS colour itself.

Which part of a tooltip is in which colour, and which header each node kind
draws, is the game client's decision, not its data's. The package sets it, in
`TOOLTIP_COLOURS` and `NODE_FRAMES`:

| Part | Colour |
| --- | --- |
| a passive node's name | `skillpopuptitle` |
| its stat lines | `magic` |
| its flavour text, in italics | `unique` |
| a keyword popup's title | `skillpopuptitle` |
| its text | `#baad86`, not a markup colour of the game's: measured from GGG's own web tree |

| Node kind | Header |
| --- | --- |
| normal, mastery, attribute, class start, ascendancy start and normal | `normal` |
| notable, ascendancy notable | `notable` |
| keystone | `keystone` |
| jewel socket | `jewel` |

### The game's markup

`markupLines(text, colour, data, style?)` reads the game's markup into lines of
spans; `buildTooltip` uses it for every text it shows.

- `[Key|Shown]` and `[Key]` link the popup `Key`, showing the text after the pipe
  (or the key).
- `<tag>{...}` colours the text inside with the tag's colour; `underline`,
  `italic` (`i`, `I`) and `bold` (`b`) style it; tags nest. A tag that is neither
  reads as plain text.
- `<rgb(r,g,b)>{...}` spells the colour out; `<font:'fontin'>{...}` leaves the
  font to the renderer.
- An inline icon (`<<ExpedRuneFire>>`) is left out for now.

## What a node tooltip shows

The node's name, its stat lines, its flavour text, and the items that anoint it
(the node's `recipe`, each with its name and icon, as the game shows them by
the title). The name and stat lines are `nameMarkup` and `statsMarkup` from
`tree-core` when the node has them (with links), `name` and `stats` otherwise. Pass the node `shownNode` gives, and the tooltip shows the
class override or the attribute or variant pick the build shows.

What else a planner shows in a node's tooltip (a socketed jewel, a picker) is the
app's, drawn below the tooltip.

## License

MIT - see [LICENSE](./LICENSE).
