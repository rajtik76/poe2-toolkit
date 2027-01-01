# @poe2-toolkit/skillpanel-scene

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/skillpanel-scene.svg)](https://www.npmjs.com/package/@poe2-toolkit/skillpanel-scene)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=skills)**: the Skills sheet shows what this package produces, with the code that gets it.

The **Path of Exile 2 skills window as a scene** any view can draw: a character's
skills in their rows, expanded or collapsed, each with its icon, name and level,
its own socket and its support sockets, and what is drawn in them; the commands of
a minion skill; the support gem capacity. Framework-agnostic, no DOM: a canvas,
SVG, React or a server draws the same scene.

It places; which support goes where and what the supports take is
[`@poe2-toolkit/gem-core`](../poe2-gem-core)'s.

**Code only.** This package contains no game data. The window comes from
[`@poe2-toolkit/skillpanel-extractor`](../poe2-skillpanel-extractor), the gems from
[`@poe2-toolkit/gem-extractor`](../poe2-gem-extractor).

## Install

```sh
npm install @poe2-toolkit/skillpanel-scene @poe2-toolkit/gem-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { readFileSync } from 'node:fs';
import { newSkill, socketSupport } from '@poe2-toolkit/gem-core';
import { buildScene } from '@poe2-toolkit/skillpanel-scene';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The extractors' data, as their CLIs write it.
const data = {
  layout: read('./public/skillpanel/skillpanel.json'),
  gems: read('./public/gems/gems.json'),
  scaling: read('./public/gems/gem_scaling.json'),
  kalguuranSupportLimits: read('./public/gems/kalguuran_support_limits.json'),
};

const bonestorm = socketSupport(data, newSkill(data, 'Metadata/Items/Gem/SkillGemBonestorm', 5), 0, 'Metadata/Items/Gem/SupportGemBurgeon');
const warrior = { ...newSkill(data, 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill', 6), source: 'item' as const };

const scene = buildScene(
  data,
  [
    { skill: bonestorm, weaponSet: 1, effect: true },
    { skill: warrior, active: true, minions: 6, collapsed: true },
  ],
  { character: { level: 22, attributes: { str: 20, dex: 45, int: 40 } } },
);

const [first, second] = scene.rows;
console.log(first!.name!.text, first!.x, first!.y, first!.height); // Bonestorm 17 25 190
console.log(first!.supports[0]!.pieces.map((piece) => piece.image.split('/').at(-1)));
// [ 'SkillPanelSocketSupportWhite', 'ChannellingDamageSupportGem.dds', 'SkillPanelSocketSupportWhiteTop' ]
console.log(second!.name, second!.y, second!.height); // null 245 80
console.log(scene.capacity.counts!.int); // { used: 1, limit: 8, over: false }
```

## What it takes

`buildScene(data, skills, options = {})` takes the character's skills in the order
to show them, each a `PanelSkill`: gem-core's `SkillInstance` under `skill`, and
what only the app knows of it.

| Field | |
|---|---|
| `skill` | the gem, its level and supports; the row shows the level it works at, `level` with `levelFromCorruption` and `levelFromGlobalModifiers`. Its `source` says what gives a skill that is no gem of the character's: its own socket then shows the crossed weapons (`item`, `weapon`) or the clover (`passive`) in the gem's place |
| `collapsed` | the row is one line: the sockets smaller, no name, level or commands |
| `active` | a persistent skill that is on: the light round its icon, and the ornate frame of a buff |
| `weaponSet` | the weapon set it is used with, shown in the stat box |
| `stat` | a text of the app's own for the stat box, where the game shows its damage numbers. **The toolkit computes no DPS**: without it the box is empty |
| `minions` | their number, in the stat box between a minus and a plus, in the text's place |
| `commands` | the commands of a minion skill, a band each: `name`, `icon`, `stat` |
| `warning` | the red mark on the icon |
| `effect` | the skill effect button at the row's end |

A slot with no skill in it is `{ skill: null }` among them (`EmptySlot`), with
`collapsed` like any other: the game shows the character's free slots so.

`options.moveGranted` lets the app move the skills that are no gem of the character's
too, which the game does not: give gem-core's `skillMoveProblem` the same.

`options.character` (gem-core's `SupportCharacter`) has the scene count the
capacity and check the character's limits of supports; without it only each skill's
own rules are checked.

## The scene

Every box is in the window's reference pixels. Draw, in this order:

1. **`background`**, cut at the window's edges (it is wider).
2. **`rows`**, at `viewport` and cut at its edges. Their boxes are the scrolled
   content's, from the viewport's top left: move them up by the scroll.
   `contentHeight` is how far there is to scroll.
3. **`frame`**, **`titleBar`**, **`close`**, the **`scrollbar`** (its box, the
   art of its `track` and `thumb`; how long the thumb is and where it sits is the
   view's to say, from `contentHeight` and the scroll), and the texts at `title` and
   `capacity.lines`, from `capacity.counts` (gem-core's `supportCapacity`; `null`
   without a character).

A row has:

- **`bands`**: its art, one piece, or the head, a band a command and the sockets'.
- **`toggle`**: the button that collapses or expands it, its art by state.
- **`icon`**: `pieces`, to draw in order.
- **`name`**, **`level`**: a text and where it goes, `null` on a collapsed row; `level` also for a
  skill given without one, and for one of a single fixed level (Pinnacle of Power), as in the game. A name, a command's too, has a `width`, up to the place of the level:
  the game breaks a longer one into two lines. `level.changed` where corruption or the character's modifiers
  changed it: the game draws the number in blue.
- **`stat`**: the box, its text, its arrow, the weapon set, and the minions' buttons,
  white art to tint.
- **`socket`**: the skill's own, its `pieces` in order.
- **`supports`**: each socket with its `index`, the `support` in it, whether that
  is a `skill` gem (`meta` on the row: a meta gem, which takes them), its name as
  `label`, its `pieces` in
  order (the ring, the support's art, the ring over it; an empty one the ring
  alone), and **`problem`**: why the support should not be there (gem-core's
  `characterSupportProblem`), or `null`. It is drawn all the same: the app says so.
- **`commands`**, **`effect`**.
- **`carried`**, on the row and on each support socket: what to draw round the pointer
  while the skill, or the support, is moved, as the game does: the gems' items, a
  skill's supports beside it, a socket's ring for a gem without art. Empty where there is nothing to move, a skill an item
  or a passive gives among them; with the option `moveGranted` that one has its plate.

The row of an empty slot has its `bands`, its `toggle` and the ring in `socket`, and
`null` or nothing for the rest.

A piece's `image` is a UIImages sprite name or a DDS path;
`iconFile(image)` of `@poe2-toolkit/ggpk/icon-file` gives its PNG's name in the
extractors' `icons/`: the window's in skillpanel-extractor's, the gems' in
gem-extractor's. A piece with a **`hole`** is larger than its socket: draw only
what is inside that circle.

`label` is the skill's name on a collapsed row too. A gem the data lacks shows its key for a name and no art.

## What it reads of the data

`SkillPanelSceneData` is `{ layout, gems, scaling, kalguuranSupportLimits }`:
skillpanel-extractor's `SkillPanelData` as `layout`, and gem-extractor's `GemData`,
of whose gems it reads `name`, `icon`, `itemArt` and `socketArt` beside what
[gem-core reads](../poe2-gem-core#what-it-reads-of-the-data). The shapes are
spelled out (`PanelLayout`, `PanelGem`), so it depends on no extractor; a test
keeps the extractors' types fitting them.

What a scene speaks in of gem-core is handed on, so a view takes this package
alone.

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
