# @poe2-toolkit/paperdoll-react

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/paperdoll-react.svg)](https://www.npmjs.com/package/@poe2-toolkit/paperdoll-react)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=paperdoll)**: the Paper doll sheet is drawn by this package, with the code that does it.

A React component that draws the **Path of Exile 2 paper doll** built by
[`@poe2-toolkit/paperdoll-scene`](../poe2-paperdoll-scene): the equipment
panel's art, each item's art in its slot, its rune sockets with the runes in
them, its jewel sockets with the jewels' fills (Tabula Rasa's six), the locked
charm slots, the weapon set tabs and the other set's items in
the small slots. An item's tooltip shows on its art and a socketed rune's on
its socket, drawn by
[`@poe2-toolkit/tooltip-react`](../poe2-tooltip-react).

It draws and does nothing else: where everything sits is the scene's, what a
tooltip says is `tooltip-core`'s.

**Code only.** This package contains no game data or art. You supply the
scene, the tooltips and the image URLs.

## Install

```sh
npm install @poe2-toolkit/paperdoll-react @poe2-toolkit/paperdoll-scene @poe2-toolkit/item-core @poe2-toolkit/tooltip-core @poe2-toolkit/ggpk
```

React 18+. ESM only. TypeScript types are included.

## Usage

```tsx
import { iconFile } from '@poe2-toolkit/ggpk/icon-file'; // the browser-safe entry
import { augmentSlots, newItem, socket } from '@poe2-toolkit/item-core';
import { buildScene } from '@poe2-toolkit/paperdoll-scene';
import type { PaperdollSceneData } from '@poe2-toolkit/paperdoll-scene';
import { PaperdollView } from '@poe2-toolkit/paperdoll-react';
import type { PaperdollTarget } from '@poe2-toolkit/paperdoll-react';
import { buildTooltip, itemInstanceInput } from '@poe2-toolkit/tooltip-core';
import type { ItemInstanceData, TooltipData } from '@poe2-toolkit/tooltip-core';
import { useState } from 'react';

/**
 * `data`: paperdoll-extractor's panel as `layout`, item-extractor's `items`, rune-extractor's `augments`, mod-extractor's
 * `mods` and `descriptions`; `tooltipData`: tooltip-extractor's. Each extractor writes its PNGs as `iconFile(reference)`.
 */
export function Doll({ data, tooltipData }: { data: PaperdollSceneData & ItemInstanceData; tooltipData: TooltipData }) {
  const [weaponSet, setWeaponSet] = useState<1 | 2 | 3>(1);
  const armour = socket(data, newItem(data, 'Metadata/Items/Armours/BodyArmours/FourBodyStr8', 'rare'), 0, 'Metadata/Items/SoulCores/RuneEnhance'); // a Vaal Cuirass, an Iron Rune
  const scene = buildScene(data, { BodyArmour1: armour }, weaponSet);
  const art = (reference: string) => `/art/${iconFile(reference)}`;

  // An item's tooltip from item-core's item, its advanced view while Alt is down, and a jewel's in its jewel socket; an
  // augment's as the game shows it in that item's socket.
  const tooltip = (target: PaperdollTarget, { alt }: { alt: boolean }) => {
    if (target.kind !== 'augment') {
      const input = itemInstanceInput(data, target.kind === 'item' ? target.item.item : target.socket.jewel!);

      return input === null ? null : buildTooltip({ ...input, advanced: alt }, tooltipData);
    }

    const id = target.socket.augment!;
    const slots = augmentSlots(data.items[target.item.item.base]!, data.augments[id]!);

    return buildTooltip({ kind: 'augment', id, augmentData: data.augments, socketed: { slots } }, tooltipData);
  };

  return <PaperdollView scene={scene} artUrl={art} width={490} onWeaponSet={setWeaponSet} tooltips={{ data: tooltipData, artUrl: art, tooltip }} />;
}
```

| Prop | |
| --- | --- |
| `scene` | what `buildScene` returned |
| `artUrl` | the URL of an image's PNG, given a DDS path (the panel's art, an item's) or a UIImages sprite name (a socket's ring and art, a jewel socket's ring and fill) |
| `width` | the panel's width on the page in CSS pixels: the width of the scene's `view`, 980 when unset. Every box scales alike |
| `hiRes` | draws the panel's 4K art (`image4k`), for a panel drawn larger than the game's reference |
| `onWeaponSet` | called with the set a tab picks: build the scene again with it |
| `tooltips` | `{ data, artUrl, tooltip, className?, gemTooltip? }`: tooltip-extractor's data, where the tooltip images are, and the tooltip of a target (an item in its slot, an augment in its socket, a jewel in its jewel socket: only that of what the pointer is on, a jewel's alone) or `null`, given `{ alt, held }`: `alt` while Alt is down, which in the game both holds the tooltip and shows its advanced view (build it with `advanced: alt`); `held` while Alt or its pin holds it. `className` goes on the tooltip (tooltip-react's `TooltipView`), `gemTooltip` opens a gem a line links ("Grants Skill"). Without it, no tooltips |
| `onSelect` | called with the item, the socketed augment or the socketed jewel a click (or Enter, as they are buttons) picks, or an empty slot (`{ kind: 'slot', slot }`, `PaperdollSelection`): with it, a slot with no item drawn is a button too (`.poe2-paperdoll-slot`) |
| `slotOverlay` | the app's own drawing over a slot (a badge, a clear button), given the scene's slot, in a box of the slot's size (`.poe2-paperdoll-overlay`). The box takes no pointer: give what should `pointer-events: auto` |
| `highlighted` | the ids of the slots to outline (`.poe2-paperdoll-highlight`, `--poe2-paperdoll-highlight`) |
| `tooltipScale` | how big the tooltip is drawn against the page's text, 1 by default: give the doll's zoom to scale the tooltip with it, as the game scales both |
| `itemLabel` | the name an item is read out by; its unique's or its base's by default |
| `tattoos` | of the panel of the runes on the body: `tooltips` (`{ data, artUrl, tooltip(socket, index, { alt, held }) }`) and `onSelect(index)`, which makes an empty socket a button too |
| `onTattoos` | called by the button of those runes in place of opening the panel, for an app that draws `TattooPanel` itself |
| `className` | added to the root's `poe2-paperdoll` |

## What it draws

- The scene's `view` of the panel, its top frame down (`.poe2-paperdoll-view`
  cuts it out; the tooltip is outside it, so it is not cut with it).
- The panel's art, the flask and charm frames, then each slot: its own `frame`
  where it has one (the third ring's), an item's art as a button over the whole
  slot (focusable, named by `itemLabel`), its sockets over it. A socket
  is the empty ring with the augment's socket art over it (paperdoll-scene's
  `art`: what the game shows); an augment whose art is not known shows the
  ring alone. An empty socket is drawn and takes no pointer; a socket with an
  augment or a jewel takes it on its round ring alone, so between the sockets the
  pointer is on the item. Where the main pointer is a finger (`(pointer: coarse)`),
  8 reference pixels past the ring too (`SOCKET_REACH`).
- The button of the runes on the body, where the scene has them (`scene.tattoos`), in the
  game's frame, which lights up under the pointer. It opens
  their panel over the doll (`.poe2-tattoos-modal`, `--poe2-tattoos-backdrop`), nearly as
  high as the doll, so its sockets are large enough for a finger on a phone; its cross,
  Escape or a press beside it closes it. The game has the panel beside its inventory, which
  a doll alone has not: an app with room for it takes `onTattoos` and draws `TattooPanel`
  (`tattoos`, `artUrl`, `width`, `hiRes`, `onSelect`, `tooltips`) where it likes.
- A charm slot that is not opened: its locked art.
- An empty limb slot, where the app asked for it: the slot's picture dimmed
  (`.poe2-paperdoll-empty`, `--poe2-paperdoll-empty-opacity`, 0.35). The game shows none.
- A two-handed weapon's `ghost` in its empty off hand (big or small slot): its
  art dimmed (`.poe2-paperdoll-ghost`, `--poe2-paperdoll-ghost-opacity`, 0.35),
  without sockets, taking no pointer.
- The weapon set tabs, the shown set's in its active art (`aria-pressed`).
- The small slots with the other sets' items scaled into them, their sockets
  with them.

The tooltip shows while the pointer or the focus is on an item or a socket
(looked up in the scene each time it is drawn, so a scene built anew shows its
own),
beside it and never over it, as the game's: right or left (first the side of
the panel with more room), else below or above, the first that fits in the
area it can be seen in (tooltip-react's `clipBounds`: the window less its scrollbars and the app's `--poe2-tooltip-inset-top` and `-bottom`, cut down by
any ancestor that clips its content), slid along that side to stay in it;
one that fits on no side is moved into that area, over what it is about rather
than out of sight (`placeTooltip`, exported); placed again whenever its size
changes after it opened (a font arriving). It is drawn at the page's text size times
`tooltipScale`, takes no pointer (the pointer stays on the item under it) and
closes a moment after the pointer leaves (tooltip-react's `POPUP_CLOSE_DELAY`),
so it does not blink between an item and its sockets.
While **Alt** is held or the tooltip is pinned, it stays (`useTooltipPin` of
tooltip-react), so its links and pin can be reached; let go, it goes to what
the pointer is on, or closes. One opened by a tap stays too, until a touch elsewhere, and takes the finger.

Restyle from the app's stylesheet: `.poe2-paperdoll` and its parts
(`.poe2-paperdoll-view`, `-item`, `-slot`, `-socket`, `-jewel`, `-ghost`, `-tab`, `-other`,
`-overlay`, `-highlight`, `-tooltip`). The
tooltip reads tooltip-react's CSS variables.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
