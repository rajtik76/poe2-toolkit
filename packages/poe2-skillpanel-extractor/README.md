# @poe2-toolkit/skillpanel-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/skillpanel-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/skillpanel-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=skills)**: the Skills sheet shows what this package produces, with the code that gets it.

Builds the **Path of Exile 2 skills window** from the official GGPK / patch server:
its art, and where each piece sits, the rows expanded and collapsed, the skill's
own socket and its five support sockets, the stat box, the band of a minion's
command.

The rows of a character come from
[`@poe2-toolkit/skillpanel-scene`](../poe2-skillpanel-scene), which puts its skills
in this window.

**Code only.** This package contains no game data or art: it reads them from the
source you give it.

## Install

```sh
npm install @poe2-toolkit/skillpanel-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## Usage

```ts
import { mkdir, writeFile } from 'node:fs/promises';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { extractSkillPanel } from '@poe2-toolkit/skillpanel-extractor';
import { resolvePatch } from '@poe2-toolkit/patch-version';

const source = await createCdnSource({ patch: await resolvePatch('latest'), cacheDir: './.cache', tablesDir: './tables/English' });
const { data, icons } = await extractSkillPanel(source);

console.log(data.width, data.height); // 970 1266
console.log(data.row.expanded); // { image: 'Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelExpandGem', height: 190 }
console.log(icons.report.missing); // 0

await mkdir('./public/skillpanel', { recursive: true });
await writeFile('./public/skillpanel/skillpanel.json', JSON.stringify(data));
```

It reads no table, only the sprite index, so `tablesDir` may be empty.

The two steps are exported apart too: `buildSkillPanel(source)` for the data,
`buildSkillPanelIcons(source)` for the PNGs. `skillPanelArt` lists the sprite names
the data uses, `MEASURED` the places that were measured on the game's window.

## The contract

### `data`: the window (`SkillPanelData`)

Every box is in the game's reference pixels (its UI is laid out for a 1600 px high
screen): draw the window at any size by scaling every box alike. An image is a
UIImages sprite name. A row's places count from the row's top left, a command's
from its band's; a socket's are its middle.

| Field | |
|---|---|
| `background`, `frame`, `titleBar`, `close` | the window's own pieces: the background first, the rest over the rows |
| `title`, `capacity` | the middle of the title, and of the two lines of the "Support Gem Capacity" text |
| `viewport`, `rows`, `scrollbar` | the part the rows show through, where the first one starts, the gap between two |
| `row` | an expanded and a collapsed row, the bands of a row with commands, the button that expands it, the icon and what goes over it, the name, the level, the stat box, the skill effect button |
| `command` | what is in a command's band |
| `sockets.expanded`, `sockets.collapsed` | the skill's own socket and the five support sockets: their middles, rings and the sizes of the art in them; `meta` the rings of a meta gem's row |
| `carried` | a skill or a support being moved: the size of its art on the pointer, and where a skill's supports go beside it |
| `granted` | what the skill's own socket shows for a skill an item, a weapon or an ascendancy gives, no gem of the character's |

`source` says where the places come from: `measured` on the game's window, or
`inferred` where the game was not seen with it: the order of the bands of a second
to fourth command (`row.commands.source`), and the size of a lineage support's art
in a socket (`lineage.source`).

### `icons`: the decoded PNGs

Every sprite the data names, under its name plus `.png` (`iconFile(reference)` of
`@poe2-toolkit/ggpk/icon-file` gives the key), and a `report` of what could not be
served (`missing`, by name in `missingRefs`). The gems' own art is gem-extractor's.

## CLI

```sh
poe2-skillpanel-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/skillpanel
```

All four flags are required. It writes `skillpanel.json` and the PNGs under
`icons/`.

## Where the data lives

[DATA.md](DATA.md): which sprite is what, and how the places were measured.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
