# @poe2-toolkit/tooltip-react

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tooltip-react.svg)](https://www.npmjs.com/package/@poe2-toolkit/tooltip-react)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

A React component that draws a **Path of Exile 2 tooltip** built by
[`@poe2-toolkit/tooltip-core`](../poe2-tooltip-core): the game's header art with
the title over it (a gem's title bar with its icon and first tag), a gap or the
separator art between sections, a gem's stat lines on their band and its art
behind it, the tabs the game shows one at a time (a gem's skills and stat sets),
every run of text in the game's colour, and a keyword's popup while the pointer
or the focus is on the underlined word.

It draws and does nothing else. What the tooltip says is `tooltip-core`'s; where
it sits on the page (following the pointer, kept inside the screen) is the app's.

**Code only.** This package contains no game data or art. You supply the tooltip
data and the image URLs.

<p align="center">
  <a href="https://poe2-toolkit.rajtik.com/?sheet=tooltips">
    <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tooltip-react-v0.3.0/tooltips-demo.gif" alt="The Explorer's Tooltips sheet: a passive node's tooltip and a keyword popup, a support gem with its skill boxes, an augment with its bonded lines, an item in the advanced view" width="720">
  </a>
  <br>
  <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tooltip-react-v0.3.0/tooltip-passive.png" alt="A notable's tooltip with the Ignite keyword popup open" width="236">
  <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tooltip-react-v0.3.0/tooltip-gem.png" alt="Potent Exposure's support gem tooltip with its supportable and unsupportable skill boxes" width="236">
  <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tooltip-react-v0.3.0/tooltip-augment.png" alt="Desert Rune's tooltip with its bonded lines" width="236">
  <br>
  Every tooltip drawn by <code>TooltipView</code>, live in the
  <a href="https://poe2-toolkit.rajtik.com/?sheet=tooltips">Explorer's Tooltips sheet</a>.
</p>

## Install

```sh
npm install @poe2-toolkit/tooltip-react @poe2-toolkit/tooltip-core @poe2-toolkit/ggpk
```

React 18+. ESM only. TypeScript types are included.

## Usage

```tsx
import { iconFile } from '@poe2-toolkit/ggpk/icon-file'; // the browser-safe entry
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView } from '@poe2-toolkit/tooltip-react';

const tooltip = buildTooltip({ kind: 'node', id: skill, tree }, tooltipData);

<TooltipView
  tooltip={tooltip}
  data={tooltipData}
  artUrl={(reference) => `/icons/${iconFile(reference)}`}
>
  {/* optional: the app's own content below the sections */}
</TooltipView>
```

| Prop | |
| --- | --- |
| `tooltip` | what `buildTooltip` returned |
| `data` | the tooltip data it was built from: the colours, and the keyword popups a linked word opens |
| `artUrl` | the URL of an image's PNG, given a UI sprite name or a DDS path: an anointment item's icon, and from the gems' data a gem's icon and hover image and the skills' icons in a support's boxes. Each extractor writes its own as `iconFile(reference)`: `tooltip-extractor` the tooltips' art, `gem-extractor` the gems' |
| `gemTooltip` | the tooltip of a gem a line links ("Grants Skill"), see [A gem's tooltip on its skill](#a-gems-tooltip-on-its-skill) |
| `children` | the app's own content, drawn after the sections: a socketed jewel, a picker |
| `className` | added to the root's `poe2-tooltip` |
| `pin` | `{ pinned, onToggle }`: draws the pin button, see below |

A notable's anointment items show as icons by the title, each named on hover,
and on a tap in a small box, for a touch screen: one name at a time, closed by a
tap anywhere else or on the same icon again.
The sections align as the tooltip says (`align`): a node's stats to the left, a
keyword popup's text centred.

## Keeping a tooltip open

The game's way, also on GGG's web tree: while **Alt** is held (Option on a Mac)
the tooltip holds still and takes the pointer, so its links and its pin can be
reached. The pin keeps it open; once pinned it shows a cross, which closes it, as
Escape does. `useTooltipPin()` keeps that state; the app moves the tooltip.

```tsx
import { TooltipView, useTooltipPin } from '@poe2-toolkit/tooltip-react';

const pin = useTooltipPin();

// pin.held: Alt is down or the tooltip is pinned. Stop moving it with the
// pointer, keep it when the pointer leaves the node, and let the pointer onto it.
<div style={{ pointerEvents: pin.held ? 'auto' : 'none', ...position }}>
  <TooltipView tooltip={tooltip} data={tooltipData} artUrl={artUrl} pin={{ pinned: pin.pinned, onToggle: pin.toggle }} />
</div>
```

| `useTooltipPin()` | |
| --- | --- |
| `frozen` | Alt is down; it lets go when Alt comes up or the window loses focus |
| `pinned` | the pin was clicked |
| `held` | `frozen` or `pinned` |
| `toggle` | for the pin button: pins, or closes a pinned tooltip |
| `unpin` | closes a pinned tooltip; Escape does too |

The `pin` prop draws the button in the top-right corner with the game's art
(`data.art.pin`): a pin, and a cross once pinned. Without the prop there is no
button. On a header with a symbol (`Tooltip.symbol`) the pin is drawn as small as the game draws it, 26% of the
header's height, off the symbol; the button is as large as ever. Alt keeps its keydown from the browser, which would otherwise move the
focus to the menu bar on Windows and Linux.

In the game, Alt also turns an item's tooltip to its advanced view: each mod on
its own with its range, "Prefix" and "Suffix" at the left edge, each mod's tier
at the right. Build the item's tooltip with `advanced: pin.frozen` (tooltip-core)
and it changes while Alt is held. The labels at a line's edge (`Span.edge`) are
drawn in small type in the body's margin. Behind them is the game's dark
band (`Span.band`), one for a group of mods at the left and one for each mod at the right.
A line with a label or a dark band keeps a margin on both sides, so neither covers its text. A
mod of several lines has one band, and its tier level with their middle (`Span.lines`), also
where a line wraps. With tooltip data that lacks the band's art, each label is on a dark box of its own.

An item with a desecrated mod has the game's green gem over both ends of its header
(`Tooltip.symbol`) and a green band at both ends of the mod's lines (`Span.band`; purple for a
mod of the Genesis Tree), from the tooltip's edge inwards, as tall as the lines. A Vaal unique has
its mask in the place of the gem.

A click inside the tooltip (the pin, a tab, a linked word) stops there: it does
not bubble to what the tooltip sits in, an item tile that opens on click, even
through a React portal.

## Tabs

A gem with several skills, or a skill with several stat sets, comes with
`tooltip.tabs`, drawn after the first `tooltip.tabsAt` sections: a row of tabs
(`role="tablist"`) drawn with the game's art (`tooltip.tabArt`: each tab its
left corner, a strip stretched to its label and its right corner, the row on the
game's line), the first open, and the open tab's content under it, which
may hold a row of its own (Freezing Trap's skills, then the open skill's stat
sets). A click opens another tab; another skill's sets open on their first.

## A quest reward's options

`tooltip.options` (see tooltip-core) are drawn under the sections, a row each on the
game's art: its number in a box and its lines beside it, the picked one lit, the art of
the others dimmed. Without the art (tooltip data from before it) the number is text. A
row carries `data-picked`.

## A support's skill boxes

A support gem's `tooltip.panels` (see tooltip-core) are drawn side by side under
the body, as tall as each other: each box drawn with the game's art (its frame,
its title bar with the tick or cross, its body, in nine slices), a row per skill
with its icon through `artUrl` (a DDS path), framed in its name's colour 2
units in as the game frames it, every other
row a shade lighter, and under a row each further skill the support takes, on
the game's branch line, ticked. Without the art (tooltip data from before it)
a box gets a plain border and its marks as text. A box carries
`data-supported`.

A gem's `tooltip.border` is the game's frame round the tooltip, drawn over its
edge in nine slices, its soft shadow outside.

The boxes are laid out in the game's own unit, a pixel of its UI art, 1/22.6
of the font size: in the game's screenshots the box text's capitals are 16
units tall, 0.714 of a Fontin SmallCaps font size, so the art keeps its size
against the text at any font size. (The layout file's font size, `NormalSC` at
33 in `metadata/ui/uisettings.xml`, is not in these units.) The spacing (the title 42 units in, a row 34 units tall round
the 30-unit icon square, the name 7 units after it) is in no file, the client
lays the tooltip out itself: it is measured from the game's screenshots.

## Keyword popups

A keyword's popup is a `TooltipView` of its own, built with
`buildTooltip({ kind: 'keyword', id })` when it opens and drawn below the word,
moved left, narrowed or opened above it when it would leave the area it is seen in: the window, cut down by any ancestor that clips its content (a scrolling panel). Its own links open further
popups the same way. The "(?)" after a line that is no known modifier of the game has a popup too, which says so. It stays a moment (`POPUP_CLOSE_DELAY`, 200 ms) after the
pointer leaves the word, so a slanted path onto the popup's links keeps it. The pointer has to reach the word,
so the tooltip must take pointer events (`pointer-events: none` on it or a parent
turns the links off): hold it with `useTooltipPin` above.

That area is `clipBounds(element)`, exported for an app that keeps its own
tooltip in view the same way: `{ left, top, right, bottom }` in window
coordinates, the window less its scrollbars (the root's client area) cut down
by each ancestor that clips its content, with `EDGE_MARGIN` (8 px) to keep
from its edge.

A bar of your app fixed over the page covers what lies under it. Say how much of the window it takes, on any
element round the tooltips, and they and their popups keep out of it:

```css
:root {
  --poe2-tooltip-inset-top: 28px;
  --poe2-tooltip-inset-bottom: calc(3.5rem + env(safe-area-inset-bottom));
}
```

### A tooltip in a view of your own

`useHoverTooltip` is the whole of it for a view of a game panel, as
paperdoll-react's and skillpanel-react's have it: the tooltip opens on what the
pointer or the focus is on, beside it and never over it (`placeTooltip`), closes a
moment after the pointer leaves, and stays while Alt or its pin holds it. Opened by
a tap, it stays until a touch elsewhere and takes the finger, so its links and its pin can be tapped.

```tsx
import { useHoverTooltip } from '@poe2-toolkit/tooltip-react';
import type { TooltipData, Tooltip } from '@poe2-toolkit/tooltip-core';
import { useRef } from 'react';

const PARTS = { left: { x: 0, tooltip: 'Fire' }, right: { x: 300, tooltip: 'Cold' } } as const;

export function View({ data, tooltipOf }: { data: TooltipData; tooltipOf: (keyword: string) => Tooltip }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { hover, popup } = useHoverTooltip<keyof typeof PARTS>({
    rootRef,
    width: 400,
    look: { data, artUrl: (reference) => `/art/${reference}.png` },
    tooltip: (part) => tooltipOf(PARTS[part].tooltip),
    anchor: (part) => ({ left: PARTS[part].x, top: 0, width: 100, height: 40 }),
  });

  return (
    <div ref={rootRef} style={{ position: 'relative', width: 400, height: 40 }}>
      <button type="button" {...hover('left')}>Left</button>
      <button type="button" {...hover('right')}>Right</button>
      {popup}
    </div>
  );
}
```

`tooltip` is asked again at every render, so it says what the view shows now, and
given `{ alt, held }`: `alt` while Alt is down (build an item's tooltip with
`advanced: alt`), `held` while Alt or the pin holds it. `anchor` gives the part's box
in the root's pixels. `scale` draws the tooltip larger or smaller than the page's
text (1 by default), `className` goes on the element that places it.

### A gem's tooltip on its skill

An item's "Grants Skill: Level 5 Chaos Bolt" links its gem (`Span.gem`, tooltip-core's
`GemLink`: gem-extractor's key and the level the item gives). The game shows the
gem's tooltip on it; the gem's data is the app's, so the app gives it through
`gemTooltip`, called while the popup is open:

```tsx
<TooltipView
  tooltip={itemTooltip}
  data={tooltipData}
  artUrl={artUrl}
  gemTooltip={({ key, level }) =>
    gemData.gems[key] ? { tooltip: buildTooltip({ kind: 'gem', id: key, gemData, level }, tooltipData), artUrl: gemArtUrl } : null
  }
/>
```

It opens the same way a keyword's popup does. `null` draws no popup (a gem the app
has not loaded yet: it shows once the app gives it). Without `gemTooltip` the skill
is only underlined. A popup's own lines use the `gemTooltip` of the tooltip it
opens from.

## The game's text outside a tooltip

`TooltipText` draws lines of the game's text with no tooltip around them: a list
of mods, a stat line beside a picker. The lines are what tooltip-core reads the
game's markup into (`markupLines`), drawn as a tooltip's body draws them, through
the same CSS variables: the font, each span's colour, a linked word underlined
with its popup on hover or focus, a gem's tooltip through `gemTooltip`. No frame,
header or background: the page's own shows behind it. The bands and the labels of a
tooltip's own lines reach `1em` out of it at both sides, as into a tooltip's margin: leave
them that room.

```tsx
import { markupLines, TOOLTIP_COLOURS } from '@poe2-toolkit/tooltip-core';
import { TooltipText } from '@poe2-toolkit/tooltip-react';

// A mod's lines as an item's tooltip writes them: mod-extractor's statsMarkup, in the mods' colour.
const lines = mod.statsMarkup.flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, tooltipData));

<TooltipText lines={lines} data={tooltipData} artUrl={artUrl} className="mod-lines" />
```

| Prop | |
| --- | --- |
| `lines` | the lines to draw, `markupLines`' output or a tooltip's own |
| `data` | the colours the spans name, and the keyword popups a linked word opens |
| `artUrl` | the URL of an inline image's PNG and of a popup's art, as for `TooltipView` |
| `gemTooltip` | a linked gem's tooltip, as for `TooltipView` |
| `numbers` | picks out the numbers (tooltip-core's `pickNumbers`, a range's dash an em dash), so they take their own colour: `--poe2-tooltip-number-colour` and `--poe2-tooltip-number-dash-colour`, each the line's colour until set. A reading aid, not the game's look |
| `className` | added to the root's `poe2-tooltip-text` |

## A larger tooltip

`--poe2-tooltip-scale` sizes the whole tooltip, popups and all, over whatever sizes the app has set:

```css
.my-tooltips {
  --poe2-tooltip-scale: 1.5;
}
```

Give the sizes you set yourself (the text, header, tabs, icon, pin, separator, bands, widths and the popup's gap) as one
length in `px` or `rem`, a zero with its unit (`0px`): one in `em` follows the text, which is scaled already, and would be scaled twice.
`--poe2-tooltip-title-padding`, `--poe2-tooltip-border-outset`, `--poe2-tooltip-underline-offset` and `--poe2-tooltip-underline-thickness`
are the other way round: used as they are set, so give them in `em` and they follow the text. `--poe2-tooltip-title-size` takes either.

The text is set at that size, so it stays sharp, and the popups keep to the window. `TooltipText` keeps the page's size, its popups follow the scale.

## Styling

Every visual choice reads a CSS variable first, so an app restyles the tooltip
from its own stylesheet, without a prop:

| Variable | Default |
| --- | --- |
| `--poe2-tooltip-colour-<tag>` | the game's colour of that tag, from `data.colours` (`--poe2-tooltip-colour-magic`: `#8888ff`) |
| `--poe2-tooltip-scale` | `1`, the size of the whole tooltip: `1.5` makes its text, its art, its pin and its popups half as large again. On any element round it. The window still bounds a popup, and the tooltip `useHoverTooltip` places |
| `--poe2-tooltip-inset-top`, `--poe2-tooltip-inset-bottom` | `0px`, what the app's fixed bars take of the window at its top and bottom: any length, not a percentage |
| `--poe2-tooltip-font-size` | the page's; set it so keyword popups (`1rem` otherwise) match the tooltip |
| `--poe2-tooltip-font` | `serif`. The game's face is Fontin (titles in Fontin SmallCaps); its files are licensed, so the toolkit names it and never ships it. The tooltip sets no common ligatures: Fontin's Italic, Bold and SmallCaps cuts lack the "ffi" one, which a browser would draw as a gap ("Su x" for "Suffix") |
| `--poe2-tooltip-background` | `rgba(0, 0, 0, 0.85)` |
| `--poe2-tooltip-header-height` | `44px`, half the art's 88 |
| `--poe2-tooltip-header-double-height` | `64px`, the header of a two-line title: a rare item's name over its base |
| `--poe2-tooltip-popup-width` | `28em`, the widest a keyword popup gets; never wider than the window, less 8px each side |
| `--poe2-tooltip-popup-gap` | `4px` between a keyword popup and its word |
| `--poe2-tooltip-popup-background` | `#000`: a popup covers the tooltip's own text, and a nested one another popup's, so it is opaque |
| `--poe2-tooltip-pin-size` | `24px`, the pin button |
| `--poe2-tooltip-title-size` | `1.2em`; set it per `[data-frame]` to size a notable's title as the game does |
| `--poe2-tooltip-max-width` | the widest a tooltip gets before its lines wrap: `45em` a passive's, measured on the game's Atlas, `32em` a gem's and an item's (a jewel's line on how it is used wraps, as in the game) |
| `--poe2-tooltip-background-size` | `80% auto`, the art behind a gem's tooltip, from its top right corner |
| `--poe2-tooltip-separator-height` | `0.49em`, as on the game's items, the separator art between sections |
| `--poe2-tooltip-icon-size` | `3em`, a gem's icon by its title |
| `--poe2-tooltip-tab-height` | `1.6em`, a tab drawn with the game's corners and strip |
| `--poe2-tooltip-tab-line-height` | `3px`, the game's line a row of tabs stands on |
| `--poe2-tooltip-tab-closed-opacity` | `0.65`, a closed tab |
| `--poe2-tooltip-panel-border` | `1px solid rgba(111, 154, 152, 0.45)`, a support's skill box without the game's art, and the line under its title |
| `--poe2-tooltip-panel-stripe` | `#161616`, every other row of a box, as the game shades it |
| `--poe2-tooltip-option-dimmed` | `saturate(0.5) brightness(0.8)`, the filter on the art of a quest reward's option not picked |
| `--poe2-tooltip-edge-background` | `rgba(0, 0, 0, 0.6)`, the box of a label at a line's edge ("Prefix" at the left, a mod's tier at the right) with no band behind it |
| `--poe2-tooltip-line-height` | the game's, against the size of the text: `1.18` on an item and an augment, `1.35` on a gem, `1.14` on a passive |
| `--poe2-tooltip-band-width` | `5em`, how far the band of a desecrated mod reaches in from each edge |
| `--poe2-tooltip-mod-band-width` | `3em`, how far the dark band of the advanced view reaches in |
| `--poe2-tooltip-border-outset` | `0.575em`, how far a gem tooltip's frame (its shadow) reaches past the tooltip |
| `--poe2-tooltip-title-white-space` | `pre-line`: a name too long for the tooltip's width breaks onto a second line, each line centred; `nowrap` keeps it on one line, as the game does (its tooltip grows as wide as the name) |
| `--poe2-tooltip-unrecognised-colour` | the "(?)" after a line that is no known modifier of the game; `#aaaaaa` |
| `--poe2-tooltip-number-colour`, `--poe2-tooltip-number-dash-colour` | `TooltipText` with `numbers`: the colour of a number and of a range's dash. Unset, each its line's colour, so the line reads as the game's but for the dash |
| `--poe2-tooltip-line-white-space` | `pre-line`: a line keeps the breaks of its text and wraps at the tooltip's width; `nowrap` keeps each on one line, for a list of mods in `TooltipText` |
| `--poe2-tooltip-title-padding` | `1.5em`, the room between a header's title and its caps, so a short name never touches their ornament |
| `--poe2-tooltip-underline-offset` | `0.16em`, how far a linked word's underline is below the letters: on the game's tooltips about a quarter of a capital's height below the baseline, further than a browser's own |
| `--poe2-tooltip-underline-thickness` | `0.08em`, the underline's thickness, two pixels of the game's text |

`spanColour(colour, data)` is a span's colour as the tooltip draws it, its CSS variable
with the game's colour behind it, for text an app draws itself.

The root carries `data-frame` (`normal`, `notable`, `keystone`, `jewel`, `gem`, `item`),
so a stylesheet can size a notable's title as the game does. The parts have class
names: `poe2-tooltip__header`, `__title`, `__subtitle`, `__icon`, `__item`, `__foot`, `__anointment`,
`__pin`, `__cap` and `__symbol` (a header's cap with a symbol over it, and the symbol), `__body`, `__section`, `__line`, `__block` (the lines a band or a mark is for together), `__band` (one end of a band), `__gap`, `__separator`, `__tabs`,
`__tablist`, `__tab`, `__tabpanel`, `__image` (an inline image in a line), `__unrecognised` (the "(?)" after a line that is no known modifier),
`__keyword`, `__edge` (a label at a line's edge, `__edge--left` or `__edge--right`), `__popup`, `__anointment-name`, `__panels`, `__panel`,
`__panel-box`, `__panel-title`, `__panel-row`, `__panel-icon-frame`, `__panel-granted`, `__border`, `__options`, `__option`, `__option-row`, `__option-number`.
A rare's or a unique's name over its base is the title and the subtitle, both in the
header art made for two lines. The game sets a gem's and an item's tooltip (`data-frame=item`, an augment's too)
in Fontin SmallCaps throughout; set `--poe2-tooltip-font` for `[data-frame=gem]`
and `[data-frame=item]` to match it.

## License

MIT - see [LICENSE](./LICENSE).
