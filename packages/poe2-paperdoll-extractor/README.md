# @poe2-toolkit/paperdoll-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/paperdoll-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/paperdoll-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=paperdoll)**: the Paper doll sheet shows what this package produces, with the code that gets it.

Builds the **Path of Exile 2 equipment panel** (the paper doll) from the
official patch server: where each slot sits, the panel's art, the flask and
charm frames, the weapon set tabs and the small slots of the other weapon set.

**Code only.** This package contains no game data or art. It reads them from
the patch server through [`@poe2-toolkit/ggpk`](../poe2-ggpk).

## Install

```sh
npm install @poe2-toolkit/paperdoll-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

```ts
import { mkdir, writeFile } from 'node:fs/promises';
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { extractPaperdoll, GGPK_COLUMNS } from '@poe2-toolkit/paperdoll-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });
const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data, icons } = await extractPaperdoll(source);

console.log(data.slots.find((slot) => slot.id === 'Helm1'));
// { id: 'Helm1', inventoryType: 'Helm', x: 408, y: 62, width: 156, height: 156, cells: { width: 2, height: 2 }, source: 'data' }
console.log(icons.report); // { packed: 32, missing: 0, missingRefs: [] }

await mkdir('./public', { recursive: true });
await writeFile('./public/paperdoll.json', JSON.stringify(data));
```

`extractPaperdoll(source)` returns the same `Bundle{data, icons}` shape as the
other extractors. The CLI writes both to disk:

```sh
npx poe2-paperdoll-extract --patch latest --tables ./tables/English --cache ./.cache --out ./out/paperdoll
```

It writes `paperdoll.json` and the art as PNGs under `icons/`, each under its
DDS path with `.png` (ggpk's `iconFile`).

### `data`: the panel (`PaperdollData`)

Every box is `{ x, y, width, height }` in the panel art's pixels, which are
the game's reference pixels: its UI is laid out for a 1600 px high screen and
scaled by screen height / 1600 (0.9 at 1440p). The panel is its art,
`width` x `height` (980 x 764). Draw it at any size by scaling every box alike.

- **`cell`** is an inventory cell, 78. An item's art covers its base's
  `width` x `height` cells (item-extractor): a body armour 156 x 234.
- **`background`** is the panel's art, the frames of the ten equipment slots
  drawn in. Each piece of art is `{ image, image4k }`: the DDS path and its 4K
  variant's, for a screen above 1600 px. It is the PoE2 panel
  (`InventoryPanel/InventoryPanelUpperBackground`); the bundles also hold
  PoE1's (`InGame/4K/`, with five flask slots) and the console's.
- **`slots`** are where items go, each with an `id`, the
  **`inventoryType`** of the items it takes (item-extractor's `inventoryType`:
  `Weapon`, `Offhand`, `Helm`, `BodyArmour`, `Gloves`, `Boots`, `Belt`,
  `Amulet`, `Ring`, `Flask`) and its size in `cells`:
  - the ten equipment slots of the layout table, `id` its `Inventories.Id`
    (`Weapon1`, `Offhand1`, `Helm1`, `BodyArmour1`, `Gloves1`, `Boots1`,
    `Belt1`, `Amulet1`, `Ring1`, `Ring2`), the weapons with `weaponSet: 1`;
  - `Weapon2` and `Offhand2`, the second weapon set, at the first set's
    places (`weaponSet: 2`): the panel shows one set at a time; `Weapon3` and
    `Offhand3`, the third set a character may have (`weaponSet: 3`,
    `unlockable`);
  - `Ring3`, the third ring a character has once something gives it (the
    Ritualist's Unfurled Finger): `unlockable`, with its own `frame` (the
    panel's art has none for it), over the left ring as the amulet is over the
    right one (`source: 'inferred'`: no data places it, and only an older
    panel was seen with it);
  - `LifeFlask`, `ManaFlask` and `Charm1` to `Charm6`, which take `Flask`
    items of one class each (`itemClasses`: `LifeFlask`, `ManaFlask`,
    `UtilityFlask`). A charm slot not opened shows its `locked` art over it;
    `Charm4` to `Charm6` are `unlockable`, placed in the large frame (`charms`);
  - `IncursionArmLeft`, `IncursionArmRight`, `IncursionLegLeft` and
    `IncursionLegRight`, the Transcendent limbs beside the gloves and the boots
    (`inventoryType` `IncursionArm`, `IncursionLeg`): `unlockable` and
    **`wornOnly`**, as nothing opens them and the game draws one only while a
    limb is in it. The slot shows **`itemArt`**, a golden hand or foot, for any
    limb (an item's own `icon` is a stand-in), and sits at **`alone`** while the
    other of its pair is not shown.
- **`pieces`** are art drawn over the background, under the items: the two
  flasks' frames and the charms' frame, for three charm slots.
- **`charms`** is the rule of the charm slots, for an app that does not use
  paperdoll-core: `cap`, the most there can be (6); `stats`, what adds them, by
  the stats' names, of a `belt` and of `any` item, augment or passive;
  `largeFrom`, the number of them (4) from which the panel shows the
  **`largeFrame`** in place of the piece `Charms`, with the box of each charm slot
  in it (`slots`).
- **`tattoos`** are the runes tattooed on the body, which the Martial Artist's Runic
  Meridians gives sockets for (`stat`, `enable_chakras`): the `button` on the doll (its sign, and the
  game's `frame` under it by its state, all sprite names),
  the `panel` it opens, and its five `sockets`, each on the panel's art with the
  `itemClass` whose runes go in it. The art has the empty sockets; a rune's
  `socketArtShown` goes over one. The panel's box is where the game has it, left of
  the doll and level with the inventory's grid: an app without an inventory puts it
  where it likes.
- **`weaponSetTabs`** are the tabs over each weapon slot that swap the set
  shown, each with its `active` art (its set is shown) and its `inactive` art,
  and `sets`, the panel it is on: of two weapon sets, or of three, whose tabs
  sit further apart (still centred over the slot).
- **`otherSetSlots`** are the small slots beside the weapon slots that show the
  other sets' weapon and off hand item: one a side on the panel of two sets,
  two under each other on the panel of three (`sets`, `place`: 1 the top).
  The game draws their art at its 4K size in the panel's pixels (112 x 188);
  `inside` is the frame's inside, where the item goes.
- **`view`** is the part of the panel to show: its art from its top frame
  down. The art keeps above it the corners of the header the game draws over
  the panel ("Inventory" and its tabs), which the panel does not need.
- **`sockets`** says how an item's augment sockets sit on its art: two to a
  row, each socket the `ring` sprite (the empty socket, a UIImages name) at its
  size, `width` x `height` (62 x 62), `pitch` (78, a cell) from one socket's
  centre to the next, across and down, the sockets' centre `offset` from the
  art's centre (2 px left, 5 px up). A filled socket draws the augment's `socketArt`
  (rune-extractor) over the ring.
- **`jewelSockets`** says how an item's jewel sockets (Tabula Rasa's six) are
  drawn: the jewel socket's `ring` sprite (`JewelSocketEmpty`) at its size,
  62 x 62, and `fills`, the sprite a jewel shows over it by the id of the jewel's base
  (a Ruby's `Metadata/Items/Jewels/JewelStr`: `JewelSocketFilledRed`; an Emerald, a Sapphire, a Diamond). A jewel
  not listed (a Time-Lost one) shows the ring alone. They sit as the augment
  sockets do (`sockets`' `pitch` and `offset`). `source: 'inferred'`: no table
  links a jewel to its fill; the four match the trade site's Tabula Rasa.

**`source`** on each says where its place comes from: `data` for the layout
table's slots, `inferred` for the third ring, the arms' slots, when the charms' large frame shows and the jewel sockets' fills, `measured` for the rest, which no table or file of the game
places (the bundles hold no `.ui` file of the inventory). Those were measured
on the game: its art matched against a screenshot of the panel, to a pixel
(`MEASURED`). The layout table counts its coordinates from a panel origin 1 px
right of the art and 74 px above it; the slots are given on the art.

### `icons`: the decoded PNGs

`icons.icons` is the PNG of every piece of art the data names, 1x and 4K,
keyed by `iconFile(image)`, and of the socket's and the jewel socket's rings and the jewels' fills, keyed by their
name plus `.png`; `icons.report` counts what was `packed` and what
the patch could not serve (`missing`, skipped, by name in `missingRefs`).

The steps are exported apart too: `buildPaperdoll(source)` for the data,
`buildPaperdollIcons(source, data)` for the PNGs, `paperdollArt(data)` and `paperdollSprites(data)` for the names of
the art the data uses.

## How it works

Where the data lives and how it was found and measured:
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-paperdoll-extractor/DATA.md).

### Tables and columns this needs

`Inventories` (`Id`), `ItemBoxPaperDollInventoryLayout` (`Inventory`,
`Width`, `Height`, `X`, `Y`, `CellSize`, which dat-schema names since
dat-schema#273), `ChakraSlots` (`Id`, `ItemClass`) and `ItemClasses` (`Id`). `GGPK_COLUMNS` lists them: give it
to `exportTables` (`GGPK_TABLES` is the tables alone). The art is read as files of the source (`source.dds`), the
socket ring through the sprite index (`source.uiSprite`).

## License

[MIT](./LICENSE). Path of Exile is a trademark of Grinding Gear Games; this
package is not affiliated with or endorsed by Grinding Gear Games, and the data
and art it reads are theirs.
