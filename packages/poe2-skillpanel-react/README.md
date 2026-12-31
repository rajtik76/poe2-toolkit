# @poe2-toolkit/skillpanel-react

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/skillpanel-react.svg)](https://www.npmjs.com/package/@poe2-toolkit/skillpanel-react)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=skills)**: the Skills sheet is drawn by this package, with the code that does it.

A React component that draws the **Path of Exile 2 skills window** built by
[`@poe2-toolkit/skillpanel-scene`](../poe2-skillpanel-scene): a row a skill,
expanded or collapsed, its icon, name and level, its own socket and its
support sockets, a minion's commands, the support gem capacity, the rows scrolled
under the window's frame. A skill's and a support's tooltip shows beside it, drawn
by [`@poe2-toolkit/tooltip-react`](../poe2-tooltip-react).

It draws and does nothing else: where everything sits is the scene's, which
support goes where is `gem-core`'s, what a tooltip says is `tooltip-core`'s.

**Code only.** This package contains no game data or art. You supply the scene,
the tooltips and the image URLs.

## Install

```sh
npm install @poe2-toolkit/skillpanel-react @poe2-toolkit/skillpanel-scene @poe2-toolkit/gem-core @poe2-toolkit/tooltip-core @poe2-toolkit/ggpk
```

React 18+. ESM only. TypeScript types are included.

## Usage

```tsx
import { iconFile } from '@poe2-toolkit/ggpk/icon-file'; // the browser-safe entry
import { moveProblem, moveSkill, moveSupport, skillMoveProblem } from '@poe2-toolkit/gem-core';
import type { GemData } from '@poe2-toolkit/gem-extractor';
import { SkillPanelView } from '@poe2-toolkit/skillpanel-react';
import type { SkillPanelTarget } from '@poe2-toolkit/skillpanel-react';
import { buildScene } from '@poe2-toolkit/skillpanel-scene';
import type { PanelLayout, PanelSlot } from '@poe2-toolkit/skillpanel-scene';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { useState } from 'react';

const character = { level: 22, attributes: { str: 20, dex: 45, int: 40 } };

/** `data`: gem-extractor's data and skillpanel-extractor's window as `layout`; `tooltipData`: tooltip-extractor's. */
export function Skills({ data, tooltipData }: { data: GemData & { layout: PanelLayout }; tooltipData: TooltipData }) {
  const [skills, setSkills] = useState<PanelSlot[]>([
    { skill: { gem: 'Metadata/Items/Gem/SkillGemBonestorm', level: 5, supports: ['Metadata/Items/Gem/SupportGemBurgeon', null] }, weaponSet: 1 },
    { skill: { gem: 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill', level: 6, source: 'item', supports: [null, null] }, active: true, minions: 6 },
    // A free slot.
    { skill: null },
  ]);
  const scene = buildScene(data, skills, { character });
  const instances = skills.map(({ skill }) => skill);
  const art = (reference: string) => `/art/${iconFile(reference)}`;

  // A support's tooltip over its levels, a skill's (and its commands') at its own.
  const tooltip = (target: SkillPanelTarget) => {
    // What the skill has of its own (its level and what changes it, its quality and corruption), all of it the tooltip's.
    const { gem: own, supports: _supports, source: _source, ...options } = target.row.skill!;
    const key = target.kind === 'support' ? target.socket.support! : own;

    return buildTooltip({ kind: 'gem', id: key, gemData: data, ...(target.kind !== 'support' && options) }, tooltipData);
  };

  return (
    <SkillPanelView
      scene={scene}
      artUrl={art}
      width={485}
      supportMoveProblem={(from, to) => moveProblem(data, character, instances, from, to)}
      onMoveSupport={(from, to) => {
        const moved = moveSupport(data, character, instances, from, to);

        setSkills(skills.map((slot, at) => (slot.skill === null ? slot : { ...slot, skill: moved[at]! })));
      }}
      skillMoveProblem={(from, to) => skillMoveProblem(instances, from, to)}
      onMoveSkill={(from, to) => setSkills(moveSkill(skills, from, to))}
      onToggle={(index) => setSkills(skills.map((skill, at) => (at === index ? { ...skill, collapsed: !skill.collapsed } : skill)))}
      tooltips={{ data: tooltipData, artUrl: art, tooltip }}
    />
  );
}
```

| Prop | |
| --- | --- |
| `scene` | what `buildScene` returned |
| `artUrl` | the URL of an image's PNG, given a UIImages sprite name (the window's art, a lineage support's) or a DDS path (a gem's icon and item art) |
| `width` | the window's width on the page in CSS pixels, the scene's own when unset. Every box scales alike |
| `onToggle` | called with a row's place to expand or collapse it: build the scene again with it |
| `onSelect` | called with what a click (or Enter, as they are buttons) picks (`SkillPanelTarget`): a skill, by its icon or its own socket, a command, or a support socket. With it, an empty socket is a button too. Its second argument is the button's element, to open a menu or a picker of your own beside |
| `onMoveSupport` | called with the socket a support is dragged from and the one it is let go on (`{ skill, index }`): give both to gem-core's `moveSupport`, which changes them over where the other holds a support. Without it, supports are not dragged |
| `supportMoveProblem` | why a support cannot go there, or `null`: gem-core's `moveProblem`. While it is dragged the sockets that take it are marked; any other says why not and does not take it. Every socket where unset |
| `onMoveSkill` | called with the slot a skill is dragged from and the one it is let go on: gem-core's `moveSkill`. Without it, skills are not dragged |
| `skillMoveProblem` | why a skill cannot go there, or `null`: gem-core's `skillMoveProblem` |
| `onSwapSocketedSkill` | called with a meta gem's socket (`{ skill, index }`) and a slot when a skill is dragged from one to the other, either way: gem-core's `swapSocketedSkill`. Without it, skills stay out of meta gems and in them |
| `socketedSkillProblem` | why the two do not change over, or `null`: gem-core's `socketedSkillProblem` |
| `onMinions` | called with a row's place and `1` or `-1`. Without it the plus and the minus are grey, as the game has them when they do nothing |
| `onClose` | called by the close button, drawn only with it |
| `tooltips` | `{ data, artUrl, tooltip, className?, gemTooltip? }`: tooltip-extractor's data, where the tooltip images are, and the tooltip of a target or `null`, given `{ alt, held }`. Without it, no tooltips |
| `tooltipScale` | how big the tooltip is drawn against the page's text, 1 by default |
| `highlighted` | `{ row, socket? }`: the row, or its support socket, to outline |
| `texts` | the window's own texts, why something cannot be moved among them (`DEFAULT_TEXTS`, the English client's), for another language |
| `className` | added to the root's `poe2-skillpanel` |

## What it draws

- The window's background, the rows in its viewport, then its frame and its title
  bar over them. The rows scroll by the wheel, a touch or the keyboard; the game's
  scrollbar shows where they are, and is not drawn where they all fit.
- Each row as the scene has it. A skill's name too long for the place before its level
  goes on on a second line, and so does a command's, as in the game (the scene's
  `width`).
  A support's art is cut by its socket's circle (the
  piece's `hole`). The plus and the minus of minions are white art, drawn in the
  text's colour.
- The "Support Gem Capacity" text, red where there are more supports than the
  attribute allows; the Kalguuran count once there is such a support.
- A support that should not be there (the scene's `problem`) with a red ring, its
  element marked `data-problem`.

With `onMoveSupport`, a support is dragged out of its socket by a held pointer or a
touch and let go on another, of its skill or of another. A press becomes a drag once
the pointer has moved `DRAG_SLOP` (4 px); `RELEASE_WAIT` (100 ms) is how long a release
the browser did not report is waited for. With `onMoveSkill`, a
skill is dragged by its own socket, its supports with it, and let go anywhere on
another row, an empty slot's too; one an item, a weapon or a passive gives is not,
unless both `buildScene` and `skillMoveProblem` are given `moveGranted: true`.
With `onSwapSocketedSkill`, a skill let go on a socket of a meta gem goes in it, its
supports to the free ones, and one in such a socket goes out on another row. The places that take it are marked; over one that does not, the game's warning over
the gem says why (`texts.warning`, `texts.problems`). The wheel scrolls the rows meanwhile, Escape gives up.
A click still picks: offer the same without a pointer, as a keyboard cannot drag.

A tooltip shows while the pointer or the focus is on a skill, a command or a
support, placed beside it and never over it; Alt or its pin holds it,
and one opened by a tap stays until a touch elsewhere (tooltip-react's `useHoverTooltip`).

## Styling

The texts take the page's font: the game's is Fontin SmallCaps, and Fontin for the
warning (`.poe2-skillpanel-refused`). Set these on `.poe2-skillpanel`:

| Variable | Default | |
| --- | --- | --- |
| `--poe2-skillpanel-font-size` | `26px` | in the window's reference pixels |
| `--poe2-skillpanel-text` | `#b9ab8d` | names, numbers, stats |
| `--poe2-skillpanel-label` | `#7b6750` | "Level:" |
| `--poe2-skillpanel-level-changed` | `#8888ff` | the level's number where corruption or the character's modifiers change it |
| `--poe2-skillpanel-title`, `-dim`, `-over` | `#e8dcc0`, `#7d7464`, `#d20000` | the capacity's attributes, its numbers, and those over |
| `--poe2-skillpanel-ink` | `#1d1408` | the window's title |
| `--poe2-skillpanel-off` | `#4c4c4c` | a plus or a minus that does nothing |
| `--poe2-skillpanel-border` | `#6b5a34` | the border of a command's stat box |
| `--poe2-skillpanel-drop`, `-drop-over` | a green ring | a socket that takes the dragged support, and the one under the pointer |
| `--poe2-skillpanel-drop-skill`, `-drop-skill-over` | a golden light | the same of a slot and the dragged skill |
| `--poe2-skillpanel-warning`, `-refused` | `#cc5c5c`, `#bdbdbd` | "Warning:" over a place that does not take what is dragged, and why |
| `--poe2-skillpanel-problem`, `-highlight` | a red and a gold inner shadow | a wrong support, what is outlined |

## License

MIT for the code. Game data and art are Grinding Gear Games' property; see the
repository [NOTICE](../../NOTICE.md).
