# @poe2-toolkit/gem-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/gem-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/gem-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=skills)**: the Skills sheet shows what this package produces, with the code that gets it.

A **Path of Exile 2 skill as a player has it**: its gem, level, quality and
support sockets with the supports in them. Which support goes in which socket,
and what all of a character's supports take of its support gem capacity, by the
game's data and its own words. Framework-agnostic, no DOM.

What [`@poe2-toolkit/item-core`](../poe2-item-core) is for an item, this is for a
skill. Its one dependency is
[`@poe2-toolkit/stat-descriptions`](../poe2-stat-descriptions), which words a quality
bonus (pure code, no file read).

**Code only.** This package contains no game data. It comes from
[`@poe2-toolkit/gem-extractor`](../poe2-gem-extractor).

## Install

```sh
npm install @poe2-toolkit/gem-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { readFileSync } from 'node:fs';
import { characterSupportProblem, newSkill, socketSupport, supportCapacity, supportProblem } from '@poe2-toolkit/gem-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// gem-extractor's data, as its CLI writes it.
const data = {
  gems: read('./public/gems/gems.json'),
  scaling: read('./public/gems/gem_scaling.json'),
  kalguuranSupportLimits: read('./public/gems/kalguuran_support_limits.json'),
};

// Freezing Mark at level 11, its five support sockets empty.
let mark = newSkill(data, 'Metadata/Items/Gem/SkillGemFreezingMark', 11);

// Lightning Exposure does not support the mark, but it does the skill Charged Mark adds.
console.log(supportProblem(data, mark, 1, 'Metadata/Items/Gems/SupportGemLightningExposure')); // unsupported
mark = socketSupport(data, mark, 0, 'Metadata/Items/Gems/SupportGemChargedMark');
mark = socketSupport(data, mark, 1, 'Metadata/Items/Gems/SupportGemLightningExposure');
console.log(mark.supports);
// [ 'Metadata/Items/Gems/SupportGemChargedMark', 'Metadata/Items/Gems/SupportGemLightningExposure', null, null, null ]
console.log(supportProblem(data, mark, 2, 'Metadata/Items/Gems/SupportGemChargedMark')); // category

// The character's own limits, and the "Support Gem Capacity" line of the skills window.
const character = { level: 20, attributes: { str: 10, dex: 14, int: 8 } };
const skills = [mark, newSkill(data, 'Metadata/Items/Gems/SkillGemIceNova')];

console.log(characterSupportProblem(data, character, skills, 1, 0, 'Metadata/Items/Gems/SupportGemLightningExposure')); // null
console.log(supportCapacity(data, character, skills).kalguuran); // { used: 0, limit: 2, over: false }
```

## The skill

```ts
interface SkillInstance {
  gem: string;                  // the gem's key, as in gem-extractor's data
  level?: number;               // unset where you do not know it: no rule reads it
  quality?: number;             // in percent
  corrupted?: boolean;
  twiceCorrupted?: boolean;     // corrupted a second time, beside corrupted
  levelFromCorruption?: number; // 1 or -1
  levelFromGlobalModifiers?: number; // what the character's modifiers add
  source?: 'item' | 'passive' | 'weapon'; // what gives it, when it is no gem of the character's own
  supports: (string | null)[];  // each socket empty or a support gem's key, a skill gem's too in a meta gem
}
```

`newSkill(data, gem, level = 1)` makes one with as many sockets as its gem has at
most (`Gem.maxSupportSockets`: 5), all empty. `withSupportSockets(data, skill,
count)` gives it fewer or more, up to that. `socketSupport` puts a support in, or
throws saying why not; `unsocketSupport` takes one out. All give a new skill and
leave the one they were given.

## A gem's level and quality

`level` is the gem's own. A corruption changes it by one, kept apart in
`levelFromCorruption`: the skill works at both together, and requires what its own level
does, as the game shows ("18 Levels from Gem", "-1 Level from Corruption").
`gemLimits(gem, corrupted)` says how far each goes:

```ts
import { readFileSync } from 'node:fs';
import { gemLimits } from '@poe2-toolkit/gem-core';

const gems = JSON.parse(readFileSync('./public/gems/gems.json', 'utf8'));

gemLimits(gems['Metadata/Items/Gems/SkillGemArc']);       // { level: 20, levelFromCorruption: 0, quality: 20 }
gemLimits(gems['Metadata/Items/Gems/SkillGemArc'], true); // { level: 20, levelFromCorruption: 1, quality: 23 }
```

The 20 and 20% are the data's (`Gem.maxLevel`, `Gem.maxQuality`). What corruption adds is in no
table: it is the game's (1.0.1.2.2), whose market has no gem above level 21 or 23% and no
uncorrupted one above 20 or 20%. A gem from before 1.0 can have more. A gem corrupted twice
goes no further. A gem of one fixed level (`minLevel` and `maxLevel` alike: Pinnacle of Power, 20)
stays at it: its skill has data for no other. `fixedLevel(gem)` gives that level, `undefined` for
any other gem.

The levels the character's modifiers add ("+3 to Level of all Spell Skills") are kept apart in
`levelFromGlobalModifiers`, summed by the app: the skill works at them too, and neither what it
requires nor its sockets change ("13 Levels from Gem", "+3 Levels from Global Modifiers"). On a
skill of one fixed level they change nothing at all: the game shows them in its tooltip, every
value that of its own level, and no level in the skills window (Pinnacle of Power with an
Adonia's Ego worn, 1.0.1.2.3).

## A skill an item or an ascendancy grants

It is no gem, so no Jeweller's Orb adds a socket to it: "Item and Ascendancy Skill
socket number only increases with item or player level", 2 from skill level 1, 3 from
10, 4 from 15 and 5 from 20. `grantedSocketCount(data, skillLevel)` says how many: at
the level of an ascendancy's skill, and at the highest level the item allows for an
item's, 18 of "Level 12 Unleash (Max Level 18)": 4 sockets, though the character has it
at 12. A bonus to the level of skills adds none. An item's skill has the level
the item says; `grantedSkillLevel(data, gem, characterLevel)` gives an ascendancy's,
the highest whose required level the character has, or `null` for a gem with no
levels in the data. A bonus to the level of skills is yours to add.

```ts
import { readFileSync } from 'node:fs';
import { grantedSkillLevel, grantedSocketCount, newSkill, withSupportSockets } from '@poe2-toolkit/gem-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const data = {
  gems: read('./public/gems/gems.json'),
  requirements: read('./public/gems/gem_requirements.json'),
  grantedSkillSockets: read('./public/gems/granted_skill_sockets.json'),
};

// Exsanguinate, of the Blood Mage, for a level 33 character.
const level = grantedSkillLevel(data, 'Metadata/Items/Gems/SkillGemExsanguinate', 33) ?? 1;
const skill = { ...newSkill(data, 'Metadata/Items/Gems/SkillGemExsanguinate', level), source: 'passive' as const };

console.log(withSupportSockets(data, skill, grantedSocketCount(data, level)));
// { gem: 'Metadata/Items/Gems/SkillGemExsanguinate', level: 9, supports: [ null, null ], source: 'passive' }
```

`newSkill` and the rules below do not apply this by themselves: they know the most
sockets of a gem, not what grants it. The rule for the level is Path of Building's,
checked in the game on two characters, of level 33 and 55 (see gem-extractor's
[DATA.md](../poe2-gem-extractor/DATA.md#support-sockets-of-a-granted-skill)).

## Which support goes in a socket

`supportProblem(data, skill, index, support)` is `null` when it goes there, else
why not:

| Problem | |
|---|---|
| `unknown` | the data has no such skill or support |
| `not-support` | the gem is no support, and the skill no meta gem |
| `no-socket` | the skill has no such socket, or its gem may not have that many |
| `unsupported` | it supports neither the skill nor a further skill the gem or its other supports grant (gem-core's `supportPanel`, the types the other supports add counted in); in a meta gem, nor a skill socketed in it. Or the meta gem does not take the skill |
| `category` | the skill has a support of one of its categories (`Gem.families`), or the same gem |

A **meta gem** (`Gem.type` is `meta`: Blasphemy, Cast on Critical, Spell Totem) takes
skill gems in the same sockets, and supports for itself or for any of them. Which
skills is its own rule in the data, that of the support it grants
(`scaling[key].grantedSkills`): Blasphemy the curses, Cast on Critical the spells
that can be triggered. No meta gem goes in another, as the game's text says, nor a
skill only an item, a passive or a weapon grants, which is no gem. A
socketed skill is its key alone, with no level of its own.

`panelSkills(data, skill)` lists a skill and the skills in its sockets for
gem-core's `supportPanel`, the boxes of a support's tooltip.

What the other sockets hold counts, so check a skill read back from a link or a
store once it has all its supports: `supportProblem(data, skill, index,
skill.supports[index])` for each.

`characterSupportProblem(data, character, skills, skill, index, support)` asks the
same of the skill at `skill` among all the character's, then the limits they
share:

| Problem | |
|---|---|
| `lineage` | a lineage support goes in one skill of the character. `character.lineageLimit` is how many copies it may have: 1, and what the stat `lineage_support_gem_limit_+` adds |
| `kalguuran` | the character has as many Kalguuran supports as its level allows (`kalguuranLimit(data, level)`: 1 from level 1, 6 from level 80) |

`moveSupport(data, character, skills, from, to)` moves a support to another socket,
of its skill or of another (`{ skill, index }`), and gives the skills anew; a
support already there goes back in its place. `moveProblem` says why it cannot, in
the same words, for either of the two. Within one skill any order goes.

A slot of the window may hold no skill: `null` among the skills these functions
take (`SkillSlot`). `moveSkill(slots, from, to)` changes over what two slots hold, a
skill with its supports; `slots` is whatever the app keeps of them.
`skillMoveProblem(skills, from, to)` says why it should not: `no-slot`, `empty`, or
`granted` for a skill an item, a weapon or a passive gives, which is no gem of the
character's own. With `{ moveGranted: true }` as the last argument that one moves
too: the game does not let it, but in a planner the order may be the player's own.

`swapSocketedSkill(data, skills, socket, slot)` changes over what a meta gem's socket
and a slot hold, so a skill goes in the meta gem or out of it. It gives
`{ skills, unsocketed }`. As in the game, the supports of the one that goes in go
with it, to the free sockets in their order; `unsocketed` are those left over, which
the game puts in the inventory. A socket holds a gem alone, so the skill leaves its
level; the one that comes out has none, and empty sockets. `socketedSkillProblem`
says why not, in the words above, or `taken` where a support is in the socket.

A Kalguuran support is one crafted from Remnants (`origins` has `remnant`): no
column of the game's says so.

## Which skills a support supports

`canSupport(rule, skill)` answers it from a support's `supportRule` and a skill's
`skillTypes`, `withSupportTypes` counts in the types the skill's other supports add, and
`typeExpressionMatches` reads one expression of types.

```ts
import { canSupport, withSupportTypes } from '@poe2-toolkit/gem-core';

const exposure = data.gems['Metadata/Items/Gem/SupportGemStripAway'].supportRule!;    // Potent Exposure
const mark = data.gems['Metadata/Items/Gem/SkillGemFreezingMark'].skillTypes!;

canSupport(exposure, mark);                                      // false
// Charged Mark, socketed in Freezing Mark, grants a triggered Hit of its own:
const trigger = data.scaling['Metadata/Items/Gems/SupportGemChargedMark'].grantedSkills.find((skill) => skill.skillTypes)!;
canSupport(exposure, trigger.skillTypes!);                       // true

// The types the skill's other supports add count too:
canSupport(exposure, withSupportTypes(mark, socketedSupports.map((gem) => gem.supportRule!)));
```

`supportPanel(rule, skills)` splits a player's skills the way the game's
support tooltip lists them since 1.0.0.4.3, "Supportable Skills" and
"Unsupportable Skills": a skill is supportable when it, or a further skill it
has (its gem's, or one a socketed support grants), passes `canSupport`, and
only then are those further skills named under it. Its result is
`@poe2-toolkit/tooltip-core`'s `supportPanel` input. `panelSkill(data, gemKey,
supportKeys)` reads one of the player's skill gems, with the supports socketed in
it, the way `supportPanel` takes it: its types, the further skills it and its
supports grant (Charged Mark's trigger) and its supports' rules:

```ts
import { panelSkill, supportPanel } from '@poe2-toolkit/gem-core';

const skills = build.map(({ gem, supports }) => panelSkill(data, gem, supports)!);
supportPanel(data.gems['Metadata/Items/Gem/SupportGemStripAway'].supportRule!, skills);
```

`supportBrackets` gives the number the game prints in brackets after a
support's requirement, "+5 Dex (10)": the points of that attribute every
socketed support takes together, this one included; a gem that is not
socketed (one in the inventory) counts as if it were. Checked in the game:
with two Dex supports socketed both show 10 and one in the inventory 15; with
a third socketed all show 15. The character's socketed supports are the app's
to know, one entry per socket over all its skills:

```ts
import { supportBrackets } from '@poe2-toolkit/gem-core';

const socketed = build.flatMap(({ supports }) => supports.map((key) => data.gems[key]!));
supportBrackets(data.gems['Metadata/Items/Gems/SupportGemMomentum'], socketed, { isSocketed: false }); // { dex: 20 } with three Dex supports socketed, for tooltip-core
```

`supportRequirement(req, isSupport)` gives what one support takes, from its attribute weights:
`SUPPORT_ATTRIBUTE_POINTS` (5) of each it weighs. gem-extractor puts it on the gem.

## A quality bonus

`qualityLines(bonuses, level, quality)` words a skill's quality bonus at any quality, from
gem-extractor's `qualityBonuses`: the bonus with its range, the skill's own lines it adds to, and
the two together. What each holds is in
[gem-extractor's README](../poe2-gem-extractor/README.md#data-the-gems-gemdata).

```ts
import { readFileSync } from 'node:fs';
import { qualityLines } from '@poe2-toolkit/gem-core';

const scaling = JSON.parse(readFileSync('./public/gems/gem_scaling.json', 'utf8'));

console.log(qualityLines(scaling['Metadata/Items/Gems/SkillGemArc'].qualityBonuses, 17, 20)[0]?.bonus); // [ 'Chains +2(0-2) times' ]
```

`bonusLines` and `bonusRange` word a bonus alone, at a quality and from 0 to
`RANGE_QUALITY` (20), the range the game writes whatever a corrupted gem has.

## Support gem capacity

`supportCapacity(data, character, skills)` gives the line the skills window shows,
"Str (4/4), Dex (0/9), Int (4/8)": for `str`, `dex` and `int` how many supports of
that attribute are in all the skills together, `used`, of how many the character
may have, `limit`, one per 5 points of the attribute, and `over` when there are
more, which the game shows in red. (A support's own tooltip counts the same in
points, "+5 Int (20)": gem-core's `supportBrackets`.) `kalguuran` counts the
Kalguuran supports the same way, against their own limit.

Too little of an attribute is not a problem of a socket: an attribute can drop
under what is already socketed, so only the capacity says so. The attributes are
yours to give, gear and tree counted in.

**Not checked:** some meta gems limit the number of skills in them ("This Meta Gem
is limited to {0} socketed active skills" is among the game's texts), but where the
number is was not found. Nor was seen whether the game lists a skill in a meta gem
on a row of its own in a support's boxes. The game also does not stack supports that give global benefits
over several persistent skills (its Support Gem popup says so), but no column says
which supports those are.

## What it reads of the data

`GemCoreData` is `{ gems, scaling, kalguuranSupportLimits }`, and gem-extractor's
whole `GemData` fits: of a gem `type`, `skillTypes`, `supportRule`, `families`,
`lineage`, `supportRequirement`, `origins` and `maxSupportSockets`, of its scaling
`grantedSkills` with their types and rules. The two functions of a granted skill read
`GrantedSkillData`, `{ grantedSkillSockets, requirements }`, which `GemData` fits as
well. A test keeps the extractor's types fitting.

## License

MIT for the code. Game data is Grinding Gear Games' property; see the repository
[NOTICE](../../NOTICE.md).
