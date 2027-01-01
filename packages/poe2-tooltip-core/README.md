# @poe2-toolkit/tooltip-core

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tooltip-core.svg)](https://www.npmjs.com/package/@poe2-toolkit/tooltip-core)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=tooltips)**: the Tooltips sheet shows what this package produces, with the code that gets it.

The **Path of Exile 2 tooltips** as data. Give it a passive tree node, a gem,
an augment (a rune, soul core or idol) or an item and get the tooltip the game draws for it: the text, the colour of every run of it, the
underlined words and the popups they open, and the art. Framework-agnostic: no
DOM, no React. [`@poe2-toolkit/tooltip-react`](../poe2-tooltip-react) is one way to
draw it; any framework can.

**Code only.** This package contains no game data or art. The colours, popups
and art come from
[`@poe2-toolkit/tooltip-extractor`](../poe2-tooltip-extractor).

It covers the passive tree, gems, augments and items.

## Install

```sh
npm install @poe2-toolkit/tooltip-core
```

Node 22+ or any bundler. ESM only. TypeScript types are included.

## Usage

```ts
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

// `skill` is a passive's skill id, for example the one under the pointer; `tree` is tree-core's TreeData.
const tooltip = buildTooltip({ kind: 'node', id: skill, tree }, tooltipData);
// As a build shows it: what its class or ascendancy has there, and the attribute or the variant it picked.
buildTooltip({ kind: 'node', id: skill, tree, allocation }, tooltipData);

// A page that has only the passives it shows gives those as the tree:
buildTooltip({ kind: 'node', id: skill, tree: { nodes: { [skill]: tree.nodes[skill]! } } }, tooltipData);
```

`tooltipData` is the `data` of `extractTooltips` from the extractor. One call
gives the whole tooltip:

```ts
interface Tooltip {
  frame: 'normal' | 'notable' | 'keystone' | 'jewel' | 'gem' | 'item' | null; // the header's kind
  header: { left: string; middle: string; right: string } | null; // its art
  symbol?: string;           // over the header's art at both ends: the green gem of an item with a desecrated mod, the mask of a Vaal unique
  title: Line;
  sections: Line[][];        // a gap between two of them
  anointment: { name: string; icon: string }[]; // a notable's anointment items, shown by the title
  align: 'left' | 'center';  // the sections: a node's stats left, a keyword popup centred
  // A gem's tooltip fills these too:
  banner?: string;           // the one-image title bar
  subtitle?: Line;           // the first tag, under the title; a rare item's base, under its name
  icon?: { image: string; frame: string };
  background?: string;       // the art behind the tooltip
  border?: string;           // the frame round the whole tooltip, drawn in nine slices
  separator?: string;        // the art between sections
  sectionStyles?: { align: 'left' | 'center'; band?: string; before?: 'gap' | 'line' | 'none' }[];
  tabs?: TooltipTab[];       // shown one at a time, after the first tabsAt sections
  tabsAt?: number;
  tabArt?: { active: HeaderArt; inactive: HeaderArt; divider: string }; // the game's tab corners, strip and line
  panels?: TooltipPanel[];   // a support's "Supportable Skills" and "Unsupportable Skills" boxes, given the player's skills
  foot?: Line[];             // the last lines, under the options: an Atlas passive's "Unallocated"
  options?: TooltipOptions;  // numbered choices of a quest reward or an Atlas passive, under the sections: { items: { number, picked, lines }[], art? }
}

interface TooltipTab {
  label: Line;
  sections: Line[][];
  sectionStyles: SectionStyle[];
  tabs?: TooltipTab[];       // a skill's stat sets
}

type Line = Span[];          // an empty line is a gap between paragraphs

interface Span {
  text: string;
  colour: string;            // a key of tooltipData.colours, e.g. 'magic'
  keyword?: string;          // underline it; its popup is buildTooltip({ kind: 'keyword', id })
  passive?: number;          // the words name a passive, by skill id: an instilled amulet's notable, From Nothing's keystone
  unrecognised?: true;       // the line is no known modifier of the game, but text the app gave: mark it
  image?: string;            // an inline image in place of text (`text` is empty): a UI sprite name
  imageHeight?: number;      // how tall the image is against the text; as tall without it
  underline?: true;
  italic?: true;
  bold?: true;
  edge?: 'left' | 'right';   // at the line's edge, in small type: the advanced view's "Prefix" and "T1"
  band?: string;             // an image behind the line (`text` is empty), at both its ends or at its `edge` alone: a mod's
  lines?: number;            // how many lines, this one the first, a `band` or a label at the right is for; 1 without it
  gem?: { key: string; level?: number }; // the words name a gem's skill ("Grants Skill"): a renderer opens the gem's tooltip
}
```

The art is UI sprite names, an anointment item's icon a DDS path. The extractor
writes each as a PNG named by `iconFile(reference)` from `@poe2-toolkit/ggpk`.

### A quest reward

A passive a quest grants, by its skill id, from the tree's `questRewards`:

```ts
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

const tooltip = buildTooltip({ kind: 'questReward', id: skill, tree, allocation }, tooltipData);
```

One without a choice reads as a small passive. One with choices is named by the picked
one ("Venom Draught of the Veil"), or by itself without a pick, says "Select one option
to allocate" and lists every choice in `options`, numbered as the game numbers them, the
picked one lit and the others in a dimmed colour. The game shows "???" for a reward the
character has not found; a build does not say which those are, so the whole tooltip shows.

### A passive of the Atlas

`kind: 'node'` with the Atlas tree (tree-core's [Atlas tree](../poe2-tree-core#the-atlas-tree)) and its allocation:

```ts
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

const tooltip = buildTooltip({ kind: 'node', id: skill, tree: atlas, allocation }, tooltipData);
```

One with a choice has its own lines, then "Selected option can be reallocated at any time" and every option in `options`,
numbered in the game's order. An allocated passive has the name of its option ("Divined Blessing: Seeking
Shrine"), which is lit, the first one without a pick. A word that names an item ("Perfect Essence of
Abrasion") carries it in `item`, from `keywordItems` of the tooltip data: its id, and the icon the game draws before the
word. It does so in every tooltip: an Expedition Tablet's "Expedition Logbooks" has it too. With an `allocation`, a
passive not in it (but a tree's root) says "Unallocated" in `foot`, under everything else. Not shown yet, which the game has: the line
"Applies to Level 75+ Areas".

### A gem

```ts
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

// the gem by its id, and gem-extractor's data that has it: its gems, scaling and requirements
const input = { kind: 'gem', id: 'Metadata/Items/Gems/SkillGemIceNova', gemData } as const;

buildTooltip(input, tooltipData);                  // over the gem's levels, from its tier to 20
buildTooltip({ ...input, level: 7 }, tooltipData); // the gem at level 7
// a player's gem: level 18 with -1 from corruption and 20% quality; advanced: true is the game's Alt view
buildTooltip({ ...input, level: 18, levelFromCorruption: -1, corrupted: true, quality: 20 }, tooltipData);
// a skill of level 13 with +3 from the character's modifiers
buildTooltip({ ...input, level: 13, levelFromGlobalModifiers: 3 }, tooltipData);
// twiceCorrupted: true says "Twice Corrupted" in place of "Corrupted"
```

A gem's tooltip follows the game's own, checked against screenshots of it:

- the header: the gem's icon in its frame, its name, its first tag under it, on
  the gem title bar (`banner`, `icon`, `subtitle`); its hover image behind the
  tooltip (`background`), the common one for a gem without;
- the rows, in the game's order: further tags, category (a support's families),
  level (no tier: poe2db shows one, the game does not), a support's cost and reservation
  multiplier, reservation, cost, cooldown with stored uses,
  attack speed, time and added time (for a spell its cast time, "Instant" for none; for
  another skill its "Use Time"; none for a persistent skill, by the skill's types,
  `skillTypes`), crit chance, an attack's
  damage (the first stat set's), the level and attributes it requires (a
  support's own level, below), a support's requirement ("Support Requirements: +5 Int", below), the weapon it
  needs. The labels and value templates are the game's
  (`ClientStrings`, `TOOLTIP_STRINGS`): `"Cast Time"`, `"{0}s"`,
  `"{0}% of base"`. Times and chances have two decimals, an exact half going to
  the even digit, as in the game: a cast time of 0.125 is "0.12s";
- the separator, then the description;
- the stat lines, every other one on the band (`SectionStyle.band`). A gem with
  several skills (Freezing Trap's own and the two it grants) or a skill with
  several stat sets shows them as **tabs**, one at a time as the game does in its
  advanced view (Alt; without it the game shows the first alone)
  (`tabs`, drawn after the first `tabsAt` sections): a skill's tab is named by
  its stat set when it has one ("Throw"), by the skill when its sets get tabs of
  their own ("Freezing Trap": "Primary Explosion | Small Explosions"), each
  later set's attack damage under its tab, unless it is the first one's;
- the quality bonus from 0 to 20 quality, "Corrupted", the flavour text, and the game's line
  on how the gem is used.

**A quality** (`quality`) shows as the game shows it: its row, and its bonus added into
the skill's own line ("Chains 10 times"), or a line more where the skill has none. At 0
there is neither. The advanced view (`advanced`) has the bonus on its own, "Chains
+2(0-2) times", at 0 too, under the tab of each stat set it is added to. Over the level range, whose lines are ranges, it is on its own
as well. The bonus is worked out from gem-extractor's `qualityBonuses`; data without
them throws.

**A level corruption changed** (`levelFromCorruption`) is written as the game writes it:
"Level: 17", "18 Levels from Gem", "-1 Level from Corruption". A gem of one fixed
level (`minLevel` and `maxLevel` alike: Pinnacle of Power) has no "Level" row, and needs no `level` given. Costs and lines are of level
17, what the gem requires of its own 18.

**Levels from the character's modifiers** (`levelFromGlobalModifiers`: "+3 to Level of all
Spell Skills") are written the same way: "Level: 16", "13 Levels from Gem", "+3 Levels from
Global Modifiers", the requirement that of 13. The app sums them: the package does not know
the character. With a corruption's too there is a row for each, the global modifiers' first,
in the order of the game's texts; the game was not seen with both. A level the skill has no
data of (a skill gem has 40) is
[left out](#what-is-wrong-with-the-input). A gem of one fixed level takes any number of them: the
game writes "20 Levels from Gem (Max)" and "+3 Levels from Global Modifiers" with no "Level" above,
and every value stays that of its level. Tooltip data from
before these rows lacks their texts and throws: extract it again.

Over the level range a number that changes reads `(3-20)`, its dash drawn as
an em dash; the range starts at the gem's tier where gem-extractor gives
`tierRange`, as poe2db shows it. The game shows one level at a time.

The gem data is spelled out in this package's own types (`TooltipGemData`: `TooltipGem`,
`TooltipGemScaling`, `TooltipGemRequirement`), which gem-extractor's output fits (a
test keeps it so). The bonus is worked out by gem-core's `qualityLines`.

#### A support's level and requirement

A support's "Requires" row reads `requirement`, as a skill gem's does, and shows
above level 1 only: "Requires: Level 65" on most lineage supports (Zarokh's
Revolt), none on the others (Seraph's Heart, Uhtred's Rite) and on Momentum, as in
the game (1.0.1.2.2). `req.level` (`SkillGems.MinLevelReq`) is not read: it differs
from the game on all of those, and poe2db follows it.


A support gem's tooltip shows what it takes of the character's support gem
capacity, from gem-extractor's `supportRequirement`: "Support Requirements: +5
Int", after the level it requires, as poe2db places it. The game follows each
attribute with a number in brackets, "+5 Int (10)": the points of that
attribute every socketed support takes together, this one included (one in the
inventory counts as socketed). It belongs to the character, not to the gem, so
it goes in as `supportBrackets`, per attribute, and the tooltip prints it as
given; gem-core's `supportBrackets` computes it from the character's
socketed supports:

```ts
import { supportBrackets } from '@poe2-toolkit/gem-core';

buildTooltip({ ...input, supportBrackets: supportBrackets(gem, socketed, { isSocketed: false }) }, tooltipData);
```

Without it (or with `null`) the row ends at "+5 Int". Gem data from before
`supportRequirement`, and tooltip data from before the row's label
(`TOOLTIP_STRINGS.supportRequirements`), show no row.

#### A support's skill boxes

Since 1.0.0.4.3 the game's tooltip of a support gem ends in two boxes: the
player's skills it supports ("Supportable Skills", with a tick) and the ones it
does not ("Unsupportable Skills", with a cross). Which skills the player has is
the app's to know; gem-core's `supportPanel` splits them, and the split
goes in as `supportPanel`:

```ts
import { panelSkill, supportPanel } from '@poe2-toolkit/gem-core';

// The skills of the player's build: each skill gem with the supports socketed in it
const skills = build.map(({ key, supports }) => panelSkill({ gems, scaling }, key, supports)!);

buildTooltip({ ...input, supportPanel: supportPanel(gems[key].supportRule, skills) }, tooltipData);
```

The tooltip gets `panels`: a box per list, an empty one too, its title the game's
(`TOOLTIP_STRINGS.supportable`, `unsupportable`), a row per skill with its icon,
and under a skill the support takes only through a further skill, that skill
(Wind Dancer, then Gale Force; an empty line for one with no name, as the game
shows Charged Mark's trigger). Each carries its art (`art`: the box with its title bar and mark,
the branch lines) from tooltip-extractor's
`art.gem.supportBox`. A skill gem's tooltip has no boxes.

Every gem's tooltip also carries `border`, the game's frame round it
(`HoverFrameGem`), from `art.gem.border`. Tooltip data from before either has
neither: the tooltip is built without them.

### An augment

```ts
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

// the augment by its id (a Desert Rune), and rune-extractor's data that has it
const input = { kind: 'augment', id: 'Metadata/Items/SoulCores/RuneFire', augmentData: runes } as const;

buildTooltip(input, tooltipData);
buildTooltip({ ...input, socketed: true }, tooltipData); // in an item's socket
buildTooltip({ ...input, socketed: { slots: ['All Equipment', 'Armour', 'Boots'] } }, tooltipData); // in boots
buildTooltip({ ...input, bonded: true }, tooltipData);   // with its bonded effects
```

A rune's, soul core's or idol's tooltip follows the game's own, checked against
screenshots of runes, soul cores, idols, a gaze, an Aldur rune and a
socket-bound shard:

- the header: the currency frame (`tooltipData.frames.Currency`: its header
  art, separator and colour), the name in the frame's colour;
- "Stack Size: 1/10", the type ("Rune", "Soul Core", "Idol", linked) and
  "Limited to: 1" or "Limited to: 1 Ancient Augment";
- "Requires: Level 60";
- "Socket-bound";
- the effects, one line per slot, with their links (and the bonded effects
  with `bonded`);
- the flavour text;
- the description: the augment's own, or for a currency augment without one
  (a Desert Rune) the game's generic text (`ClientStrings.ItemDescriptionSoulCore`);
  an augment that is no currency item and has none (Legacy of Kingsguard) shows
  none.

A separator stands between the groups; one the augment has nothing for is left
out. `socketed` shows the augment as the game does when its socket in an item
is hovered: without the stack size and the description. Given the item's slots
it shows only the lines for that item, as the game does (a Greater Iron Rune in
boots shows its `Armour:` line, not its weapon lines); a line with no slot
always shows. The slots are named as the game's lines name them, the keys of
rune-extractor's `slotClasses` (`Helmets`, not `effects`' `Helmet`), and a slot
matches exactly, so list the general ones an item is too: boots are
`['All Equipment', 'Armour', 'Boots']`. item-core's `augmentSlots(base, augment)` gives
the slots that apply to an item's base, the general ones too: from `slotClasses`, and
from `slotFlags` for those that name an item class flag (`Armour`, `Martial Weapon`).

An entry of a rune-extractor older than 1.3.0 lacks fields the tooltip reads:
`buildTooltip` throws saying so, rather than on the first missing one.

The game shows no bonded effects (`Rune.bonded`) on an augment's tooltip, only
on the item it is socketed in, each line after the label "Bonded:"
(`ClientStrings.ItemDisplayShamanOnly`, linked). `bonded` adds them the same way,
under the effects: for a planner's list to pick an augment from, where the
reader wants all it does. Their look on an item is the game's; on an augment's
own tooltip it is the toolkit's, as the game never draws it there.

The augment input is spelled out in this package's own type (`TooltipAugment`);
rune-extractor's `Rune` fits it (a test keeps it so).

### An item

```ts
import { buildTooltip, itemProperties } from '@poe2-toolkit/tooltip-core';

// item-extractor's data; mod-extractor's data; the descriptions of mod- and rune-extractor
const descriptions = [modBundle.descriptions, runeBundle.descriptions];

buildTooltip({ kind: 'item', base: 'Metadata/Items/Rings/FourRing1', items, mods, descriptions }, tooltipData); // an Iron Ring

buildTooltip({
  kind: 'item',
  base: 'Metadata/Items/Armours/Helmets/FourHelmetDexInt3', // Hooded Mask
  items,
  mods,
  descriptions,
  rarity: 'rare',
  title: 'Doom Visage',              // a rare's name, shown over its base
  quality: 20,
  character: { level: 60, str: 50, dex: 120, int: 40 }, // a requirement above it shows red
  explicits: [
    { id: 'LocalIncreasedEvasionRatingPercent1', values: [20] }, // a rolled mod: one value per roll
    'Strength1',                                                 // a mod alone: its whole range
  ],
  augments: [{ id: 'Metadata/Items/SoulCores/RuneEnhance' }],
  augmentData: runes,                // rune-extractor's data, which has them
  augmentSlots: ['All Equipment', 'Armour', 'Helmets'],
  corrupted: true,
}, tooltipData);
```

A mod of a unique given its `values` may carry `ranges` other than the mod's own, one
`[min, max]` per roll (`{ id: 'UniqueAllResistances27', values: [18], ranges:
[[15, 20]] }`): the advanced view shows them. A value that stands for a
name (Mageblood's legacy) has "(...)" there whatever its `ranges`. They come from a unique's definition
(below, "An item as item-core holds it").

**A line that is no known modifier.** On any item, a line the data has no mod for is
given as text. It shows as written and is never summed, and its spans are marked
`unrecognised`, always: tooltip-react writes "(?)" after such a line, and any other
renderer is to mark it too. What the game's advanced view says of it, the app may
give for an explicit: its `type`, a prefix's or a suffix's `tier`, and the marks a mod has:

```ts
import type { TooltipItemMod } from '@poe2-toolkit/tooltip-core';

const explicits: TooltipItemMod[] = [
  { text: 'Has 4 Augment Sockets', type: 'Unique' },              // "Unique" at the left, "U" at the right
  { text: '+12 to Something', type: 'Prefix', tier: 6 },          // "Prefix", "T6"
  { text: '5% more Something', type: 'Suffix', crafted: true },   // "Suffix", among the crafted, in their colour
  { text: 'Anything' },                                           // no label, after the mods
];
```

None of it is guessed: a type or a tier not given is not shown. An entry with an `id`
is that mod, its text and its type the data's.

An item's tooltip follows the game's layout, checked against the game's
tooltips of normal, magic, rare and unique weapons, armour, a shield, a
sceptre and belts, a separator between the groups:

- the header in the rarity's frame, a `foil` unique's in the game's `Foil` (`ItemFrameType` `Normal`, `Magic`, `Rare`,
  `Unique`; a runeforged base's, tagged `runeforged`, in the runic one,
  `RunicNormal` to `RunicUnique`, the blue header; `RARITY_FRAMES`, `RUNIC_FRAMES` and
  `FOIL_FRAME` name the rows): a rare's name (`title`) or a unique's over its base in the
  two-line header (`subtitle`); a magic item without a `title` is named from
  its affixes, prefixes, the base, suffixes ("Hale Iron Ring of the Fox", from
  mod-extractor's `name`), as the game names it. item-extractor has no base
  for a unique: one whose base the caller knows is given by both ids, `base` and
  `unique`; one without by `unique` alone, its name alone shown;
- the class line (item-extractor's `classLabel`, linked), "Quality: +20%" (a
  Catalyst's by its kind: "Quality (Mana Modifiers): +4%"),
  then the properties: physical damage, a row per element in its colour
  ("Cold Damage: 101-142"), chaos damage, critical hit chance (twice on a weapon that
  "Bifurcates Critical Hits": "9.02%, 9.02%"), attacks per
  second and a crossbow's reload time; block chance, armour, evasion rating,
  energy shield and runic ward; spirit; a flask's "Recovers 2164 Life over 3
  Seconds" or a charm's "Lasts 4 Seconds" (seconds to two places where they
  are no whole number, "3.50"), then "Consumes 10 of 93 Charges on use", the
  charges it holds when `charges` gives them ("Currently has 93 Charges") and
  a charm's effect ("Grants Immunity to Ignite"), from item-extractor's
  `flask`, the game's singular text where the number is 1. A value a mod, an
  augment or the quality changes is drawn in the game's `augmented` colour.
  Tabula Rasa's own stat (`local_unique_tabula_rasa_no_requirement_or_energy_shield`,
  its mod `RemoveStatsFromTabulaRasa`) leaves it no energy shield and no
  requirement, though its base, a Garment, has both, as the game shows it;
- a jewel's limit and size, under its class, as the game shows them: "Limited
  to: 1" (`limit`, item-extractor's; "1 Historic" for a timeless one, by its mod),
  and "Radius: Large", the size its mods or its base give, by its name in
  `jewelRadii`. A Time-Lost jewel's is the one an "Upgrades Radius to" mod names,
  Controlled Metamorphosis's "Variable", in the `augmented` colour. A unique's
  class line names who made it, where the game does (`origin`, item-extractor's):
  "Ezomyte Wand" on Adonia's Ego, "Kalguuran Jewel" on Heroic Tragedy. One of the `Vaal` (the origin's `id`)
  has their mask at both ends of the header, whether an orb changed it or not;
- "Requires: Level 54, 68 Str, 20 Int", with no separator above it where only the class line
  is there (a ring without quality, a staff): the label grey, the rest white, a
  number above the `character`'s in the game's red (`unmet`); none on a jewel
  (`itemClass` `Jewel`), as the game shows one;
- the item's enchantments (`enchants`), in the augments' light blue: the notables
  an amulet is instilled with ("Allocates Doomsayer"), then a corruption's mods.
  A notable is the mod `GrantedPassive` with its skill id for a value; its name
  comes from `passives` (tree-core's `TreeData.nodes` fits, or `{ name }` by skill
  id), underlined, and its words carry `passive`, the skill id. One `passives`
  lacks is left out and listed in `problems`; without `passives` it throws;
- the socketed augments' lines for the item's slots (as an augment's
  `socketed: { slots }` keeps them), as the game writes them on an item:
  without their slot, the stats of all of them summed by stat (two Greater
  Iron Runes in a body armour are one "36% increased Armour, Evasion and
  Energy Shield"), each raised by the item's "increased effect of Socketed Augment
  Items", "Runes" or "Soul Cores" (item-core's `augmentEffect`; not a value the game never scales), the bonded ones with `bonded` after "Bonded:". Where that
  cannot be written (no descriptions, an augment of an older rune-extractor
  without `effectStats`, a stat the descriptions lack), each augment's own
  lines, without their slot;
- "Grants Skill: Level 5 Skeletal Warrior Minion" with the skill's icon, in one
  section with the implicit mods under it, one line per skill: the base's one inherent skill
  (item-extractor's `grantedSkills`) over the gem's levels ("Level (1-20)", as
  Path of Building shows it; none for a skill of one fixed level, "Grants Skill:
  Pinnacle of Power" on Adonia's Ego) and the skills of its implicits without a level
  ("Grants Skill: Raise Shield", `source: 'implicit'`; not one granted only in
  the off hand), or the skills `grantedSkills` of the input gives
  in place of the base's: an item's own level (`level`, a value of the item no
  table holds), the game's "Level 12 Chaos Bolt (Max Level 17)" (`maxLevel`),
  one of a base's several (three amulets list many, an item grants one; none
  shows without it), or a unique's skills, which may differ from its base's
  (`{ gem: 'Metadata/Items/Gems/SkillGemPurityOfIce', level: 15 }`). A skill is named by the id of
  its gem, `gem`, and its `level` and `maxLevel` are ones the gem has: any other is
  [left out](#what-is-wrong-with-the-input). A skill
  that the base has not takes its name, icon and levels from a mod of the item that grants it, else from `gems` of the
  input (gem-extractor's `gems`: Grasp of Undeath's Mana Drain), named by its
  `skillName` (the skill's name, "Compose Requiem") where it has one, else by
  the gem's. After them,
  the skills of the item's mods (mod-extractor's `grantedSkills`: Herald of
  Ash, Cast on Block), over their levels, each once; one `grantedSkills` names
  shows as given there. A mod that writes a line itself (a Conqueror's "Grants
  Skill: Purity of Fire") has both, as in the game: this one, with the level, and its own among
  the item's mods. The skill's underlined words carry `gem` (`GemLink`:
  the gem's key and the level given, none over its range), as the game shows
  the gem's tooltip on them;
- the implicit mods, with no separator above them where the item grants a skill: the base's own
  (`implicits` of its entry) when the input names none;
- the explicit mods;
- "Corrupted", or "Twice Corrupted" (`twiceCorrupted`) in its place; on `Fists of Stone`
  (item-extractor's `unmodifiable`) "Unmodifiable" alone. Those show no requirement and no
  flavour text, and their defences go by the level of the `character`, without which they
  have none to show;
- "Mirrored" (`mirrored`), in the blue of the mods, as the game's market shows it (not
  seen on an item's own tooltip; the market draws a corruption's enchantment in
  another colour than the tooltip does);
- "Sanctified" (`sanctified`), as the game shows it under the mods, its
  keyword linked, in the colour it draws it in: no markup colour of the game
  is named for it, and the one measured on its tooltip is `fractured`'s.
  Neither an Exceptional base nor the jewels in an item's jewel sockets show on
  its tooltip (checked in game: Tabula Rasa with six jewels shows none of
  them; a jewel shows its own tooltip);
- a unique's flavour text;
- a flask's or a charm's line on how it is used ("Right click to drink. ..."),
  in italics; a jewel's ("Place into an allocated Jewel Socket on the Passive
  Skill Tree. ...", `ItemDescriptionPassiveJewel`, by its `itemClass`), as the
  game shows it in an item's jewel socket too. Under it, on Undying Hate, how often it
  can still be desecrated ("Can be Desecrated 1 Time.": four less the desecrated mods
  on it) and "Item becomes Unstable when Desecrated";
- Hinekora's Lock (`hinekorasLock`): its eye on a line of its own (`art.item.hinekorasLock`, `imageHeight` 1.6), and what the
  Lock does under it in grey italics, as on Temporalis (1.0.1.2.2).

**A jewel's mods.** From Nothing's line names a keystone, by its skill id in the
mod's values: its name comes from `passives`, as an instilled notable's does, and
one they lack throws. Undying Hate's may name a notable that is not on the tree: give
both, `passives: { ...tree.nodes, ...tree.jewelPassives }`. A mod that gives its stats to passives in the jewel's radius
(mod-extractor's `radiusPassives`) says so: "Small Passive Skills in Radius also
grant 2% increased Warcry Speed". The lines for the small passives, for the
notable ones and the jewel's own each come together, the kind of the item's first
mod first. The game groups them so, but how it orders the groups is not known.

**Mods.** A mod is named by its key in `mods`, alone or with the values it
rolled, one per roll on the scale of mod-extractor's `rolls`. The rolled mods
of a group are summed by stat and written through the game's stat descriptions,
as the game writes an item's mods: two mods of maximum life make one line, and
the lines come in the order the description file lists them. A mod given no
values shows its whole range, mod-extractor's `statsMarkup`, each line in its
place among them by its own stat (a range the descriptions do not know comes
last); one with nothing to roll counts at its value; one with no rolls at all
(a line of text) shows its own line, last. A mod with a stat the
descriptions do not know (descriptions of another set, or older than the mod
data) shows its own line too, its range, rather than losing that stat. Values without `descriptions` throw, and so does a mod
the item raises (below): nothing could write them.

**Descriptions.** `descriptions` is mod-extractor's `descriptions`, or several
sets: `[mods, runes]` with rune-extractor's for the socketed augments, a third
of whose stats no mod rolls. The sets make one index (`statIndexOf` from
`@poe2-toolkit/stat-descriptions`), the lines in the file's order across
them; the index of each set is kept, so a tooltip built again costs no parse.

**A Catalyst's quality.** `qualityType` is item-extractor's `qualityTypes` entry of
the item's kind of quality. Each percent of `quality` raises the values of the
mods with one of its `tags` (mod-extractor's `tagIds`) by one percent, implicits
and explicits alike: an amulet of 4% shows a mod rolled at 162 as "+168 to
maximum Mana". The value is rounded towards zero, as the game rounds it; a value the game never scales (`scalable: false`) stays, and so
does the range of a mod given no values. The advanced view shows the values as
rolled, "+162(150-164)". So give the values without the bonus. A mod without
`tagIds` (mod data from before them) throws.

**A mod that raises other mods.** "29% increased Explicit Resistance Modifier
magnitudes" raises the item's explicit resistances by its value (mod-extractor's
`raises` of its roll), so the tooltip needs nothing but the mods. The percents add up,
a Catalyst's quality among them: +36% to Fire Resistance at 20% of quality and 21% of
such a mod shows +50%. The rest is as for the quality: rounded towards zero, the
advanced view as rolled, the values given without the bonus. One given no value raises
nothing. Nothing raises an enchantment.

`itemModIncreases(input)` gives the percent each mod is raised by, for an app that
reads the shown values off an item and stores the rolled ones:

```ts
import { itemModIncreases } from '@poe2-toolkit/tooltip-core';
import type { ItemModsInput } from '@poe2-toolkit/tooltip-core';

declare const input: ItemModsInput; // itemInstanceInput's, or your own: item, mods, explicits, ...

const { implicits, explicits } = itemModIncreases(input); // [41, 21, 0]: one per entry of the input
```

**Store the roll, never the shown value.** A shown value given as a roll is raised a
second time. The rule, for a reader in another language:

- the percents of all that raises a mod are added up, never applied one after another;
- the shown value is `trunc(rolled x (100 + percent) / 100)`, rounded towards zero;
- a roll with `scalable: false` stays as rolled.

The rule works on raw values, on the scale of the roll's `min` and `max`, before the line
writes them in their `unit` (mod-extractor's): a leech rolled at 7.11 is raw 711, raised by
20% it is 853, and the line shows 8.53. `rolledValues(roll, shown, percent)` goes the
other way, from the number the line shows: every raw value of the range that shows so,
none where no roll does, several where the line rounds. A unique whose range is not the mod's own gives its own `min` and
`max`.

**A range that crosses zero needs the sign.** A unique's roll of -30 to 30 reads "20%
reduced" at -20 and "20% increased" at 20, and the number alone does not say which. Give it
with the sign of the wording the high end has, "increased" here: -20 for the "reduced" line. A bare 20
gives the roll 20. Mod-extractor's `rawModValues` reads the wording itself, given the line, for values nothing raises.

```ts
import { rolledValues } from '@poe2-toolkit/tooltip-core';

rolledValues({ min: 36, max: 40 }, 50, 41); // [36]
rolledValues({ min: 31, max: 45 }, 44, 29); // []: 34 shows 43, 35 shows 45
rolledValues({ min: 700, max: 790, unit: { divisor: 100 } }, 8.53, 20); // [711]
rolledValues({ min: -30, max: 30 }, -24, 20); // [-20]: the line says "24% reduced"
```

`examples/raised-values.json` in the package (`@poe2-toolkit/tooltip-core/examples/raised-values.json`)
has the rule as cases for the tests of a reader in any language: the `roll`, the
`percent`, the `shown` value and the `rolled` ones it may come from. `proof` is `game`
where the shown value was seen in the game, `rule` where the rule gives it: a raised
regeneration, whose line rounds too, was not seen.

**Properties.** `itemProperties(input)` gives the numbers of those rows alone,
for a planner that shows them its own way. They apply the item's `local_*`
stats:

- defences: `round((base + flat) x (1 + increased / 100) x (1 + quality / 100))`,
  the hybrid increases ("Armour and Evasion") added to each defence they name;
- block: `floor((base + added) x (1 + increased / 100))`, no quality;
- physical damage: each end `round((base + added) x (1 + increased / 100) x
  (1 + quality / 100))`; a weapon's hidden implicit gives part of its base
  damage to an element (a quarterstaff's lightning) or adds to it, as the
  base's own;
- elemental and chaos damage: the added damage and the base's hidden share;
- critical hit chance in percent, attacks per second and reload time, each to
  two decimals (a chance's exact half to the even digit: 8.125 is 8.12; `bifurcatesCrits` where hits roll it twice), the attacks
  from the attack's time in whole milliseconds, `1000 / trunc(ms x 100 / (100 + increased))`; attack speed speeds reloading too;
- spirit: `round(base x (1 + increased / 100))`;
- a flask's recovery: `round(base x (1 + quality / 100) x (1 + increased
  amount / 100) x (1 + less / 100))` ("90% less Life Recovered"), less the part a mod recovers at once (a flask that
  recovers all at once shows no recovery row; one that works all the time,
  Lavianga's Spirits, has `constant` and reads "every 2 Seconds"); rounded as the game
  shows it (an Ultimate Life Flask with 20% quality and 96% increased Life
  Recovered: 920 x 1.2 x 1.96 = 2163.84, the game's 2164), where Path of
  Building floors; its duration: `round(base x (1 + increased duration / 100) /
  (1 + increased recovery speed / 100) x (1 + more duration / 100), 1)` seconds, quality
  aside; a charm's duration: `round(base x (1 + (increased duration + quality) / 100) x
  (1 + more duration / 100), 1)`, its quality added to its mods (3 seconds with 38% and
  20% quality are 4.7); charges used and held: `floor(base x (1 + increased / 100))`;
- the level requirement: the base's drop level, raised by each mod to four
  fifths of its level, rounded down, and by each socketed augment to its own; the attributes
  changed by the local requirement mods.

Checked against the game: a rare Siege Crossbow with 23% quality, a rune's 40%
and its mods' 116% increased physical damage and 41 to 67 added gives the
game's 205-570. The defences, the levels, a flask and the charms are compared with
items of the game in tooltip-extractor's `test/gameItems.test.ts`.

A value differs from the base's (`modified`) when the explicits, the
enchantments, the socketed augments or the quality change it; the implicits are the base's own. A mod given no values counts
by what it does not roll alone: a Molten Shortsword's 30% of its damage as fire.

A socketed augment's stats (rune-extractor's `effectStats`, and `bondedStats`
with `bonded`) for the item's slots apply as the item's own: a rune's 40%
increased physical damage is in the weapon's damage row, as in the game, raised by
what raises the effect of the item's augments. An
augment raises the level requirement to the level it requires, every mod to four
fifths of its level, an implicit and a unique's too: a normal Visceral Quiver (61)
requires 64 by its implicit, Defiance of Destiny on a Jade Amulet (8) 56.

Give the item's slots (`augmentSlots`, as the augments' lines name them: the
keys of rune-extractor's `slotClasses`): item-core's `socketedAugments` gives them
with the augments, `augmentSlots(base, augment)` those of one augment. The tooltip
does not work them out itself. Without them, each augment's lines
show with their slot ("Martial Weapon: Adds 7 to 11 Fire Damage"), and only a
line that names no slot applies to the properties.

Not shown, as the game shows none of them in this view: the item level, the
weapon range, a belt's charm slots as a row (they are its implicit "Has 2
Charm Slots"), a skill granted only in the off hand (`offHandOnly`, a one hand
sword's Parry) unless `grantedSkills` of the input names it.

### What is wrong with the input

Everything a tooltip is of or shows is named by the game's ids: an item with its mods, augments
and granted skills, a gem, an augment, a passive and its pick, a quest reward, a keyword. All of it is
held to the data given with it. What the tooltip is of has to be there; a part that fails never
stops the tooltip: it is left out, the rest is drawn, and `problems` of the tooltip says why. `checkTooltip(input, data)` gives
the same without a tooltip to draw, `{ canBuild, problems }`:

```ts
import { readFileSync } from 'node:fs';
import { buildTooltip, checkTooltip } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const items = read('./public/items/items.json');
const mods = read('./public/mods/mods.json');
const tooltipData = read('./public/tooltips/tooltips.json');

const input = {
  kind: 'item' as const,
  base: 'Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre6a', // the Shrine Sceptre of Purity of Fire
  items,
  mods,
  explicits: ['Strength1', 'Nonsense'],
  grantedSkills: [{ gem: 'Metadata/Items/Gems/SkillGemPurityOfFire', level: 66 }],
};

console.log(checkTooltip(input, tooltipData));
// {
//   canBuild: true,
//   problems: [
//     { severity: 'error', code: 'unknown-id', path: 'explicits[1]', id: 'Nonsense' },
//     { severity: 'error', code: 'out-of-range', path: 'grantedSkills[0].level', id: 'Metadata/Items/Gems/SkillGemPurityOfFire', value: 66, min: 1, max: 20 }
//   ]
// }

// The game shows no such lines: for an app in development.
const tooltip = buildTooltip({ ...input, showProblems: true }, tooltipData);
```

| `code` | What it is | In the tooltip | With `showProblems` |
|---|---|---|---|
| `unknown-id` | a mod or a skill the data does not have | left out | `Unknown mod: <id>`, `Invalid skill: <id>` |
| `unknown-id` at `path` `enchants[0].values[0]` | a passive a mod names (an instilled notable, From Nothing's keystone) that the `passives` given lack | the mod is left out | `Invalid mod: <id>` |
| `missing-id` | a skill given without its id, a mod with neither an id nor a text | left out | `Invalid skill: missing id`, `Invalid mod: missing id` |
| `wrong-values` | a mod with another number of `values` or `ranges` than it has rolls | left out | `Invalid mod: <id>` |
| `out-of-range` | a `level` or `maxLevel` of a skill that its gem does not have | left out; a skill the base or a mod of the item grants shows over its gem's levels | `Invalid skill: <id>`; `(!)` after the line |
| `out-of-range` | a value of a mod past its roll, or no number | left out; on a unique and a corrupted item a warning, and shown | `Invalid mod: <id>`; `(!)` after the line |
| `out-of-range` | a `quality` over what the item takes, below 0 or no whole number | its row left out, the values worked out without it. An augment whose slots the input does not say counts with its stats of every slot | `Invalid quality` |
| `unverified-skill` | a warning: a skill neither the base nor a mod of the item grants, as far as the data says | shown | `(!)` after the line |
| `unverified-mod` | a warning: a `{ text }` line, no known modifier of the game | shown, its spans `unrecognised` | the same |
| `out-of-range` | the `tier` of a `{ text }` line that is no whole number from 1 | the line without its tier | the same |
| `unknown-id`, `missing-id` | an augment in an item the data does not have, or without its id | left out | `Unknown augment: <id>`, `Invalid augment: missing id` |
| `out-of-range` | a gem's `level` its data does not have; `levelFromCorruption` or `levelFromGlobalModifiers` past what corruption gives or the skill has data for | the gem over its levels; at its own level | `Invalid level` |
| `out-of-range` | a gem's `quality` over what it takes, corrupted or not | without one | `Invalid quality` |
| `unknown-id` | a build's pick (`allocation`) the passive or the quest reward does not offer | as without the pick | `Invalid choice: <id>` |
| `locked-choice` | a pick of an attribute passive that no allocated passive opens (Traveller's Wisdom) | as without the pick | `Invalid choice: <id>` |
| `unknown-id`, `missing-id` at `path` `id` | the tooltip's own passive, quest reward, gem, augment or keyword; a choice of a quest reward is none by itself | none: `buildTooltip` throws | the same |
| `unknown-id` at `path` `base` or `unique` | the item's own base or unique; a unique's id given for a base, or the other way round | none: `buildTooltip` throws | the same |
| `missing-id` at `path` `base` | an item with neither a `base` nor a `unique` | none: `buildTooltip` throws | the same |
| `missing-data` | data without a frame, a text or the descriptions the tooltip reads | none: `buildTooltip` throws | the same |

Where no
tooltip can be built, `canBuild` is `false` and `buildTooltip` throws a
`TooltipInputError` with the same `problems`. The functions that give numbers
(`itemProperties`, `itemModIncreases`) and `modLines` check nothing of this, and throw
for a mod or an augment they cannot read.

A mod's values are held to its rolls, or to the `ranges` given with them. On a
sanctified item they may be 78% to 122% of the roll, as the game says (item-core's
`sanctifiedRange`). So may those of a corrupted unique: no text of the game says it,
but every such value seen on players' items fits (see
[item-core](../poe2-item-core/README.md#an-item-from-its-parts)). Further out, a value of a unique or a
corrupted item may still be real, from before the game changed the roll, so it is only
a warning. A passive's skill id is no amount and is not held to a roll; a value that stands for another
name (`named`) may be any the descriptions have a name of, and is never multiplied. The quality is
held to item-core's `qualityLimitOf`, by the base's `maxQuality` and `qualityCap`
(item-extractor's), the item's mods and its augments; without the two on the item, to
no limit. How far a gem goes is gem-core's `gemLimits`. Whether an augment goes in the item's
socket is item-core's to say (`socketProblem`): it is not checked here.

#### Fractured, crafted and desecrated mods

No data says that a mod on an item is one of these: the item does, by a mark on the
entry (`TooltipModMarks`; item-core's `ExplicitMod` has the same); an implicit and an enchantment
have none:

```ts
import type { ItemTooltipInput } from '@poe2-toolkit/tooltip-core';

const explicits: ItemTooltipInput['explicits'] = [
  { id: 'IncreasedManaTwoHandWeapon4', values: [91] },
  { id: 'SpellDamageGainedAsColdTwoHand4', values: [46], desecrated: true },
  { id: 'LifeGainedFromEnemyDeath1', values: [4], fractured: true },
  { id: 'SpellCriticalStrikeChanceTwoHand3', values: [68], crafted: true },
];
```

- **Order**, whatever the input's: fractured, the others, desecrated, crafted, each kind
  summed and sorted on its own; in the advanced view the same in each group. Checked in
  the game on a staff with one of each (1.0.1.2.2); the game's market, a layout of its own, orders them otherwise.
  A mod of the desecrated pool is desecrated without the mark.
- **Colour**: `fractured` and `crafted` of the game's markup, a desecrated one's the
  other mods'. One both fractured and crafted has `FracturedCraftedModBase`, by its
  name: not seen in the game.
- **Level requirement**: a fractured mod counts two fifths of its level, not four
  (`GameConstants.FracturedModLevelRequirementMultiplier`). Checked on two items.

- **Marks of a desecrated mod**, as the game draws them on Eagle Spire: a green gem at both ends
  of the header (`Tooltip.symbol`), a green band behind the mod's lines, in both views (a
  span with `band`, its `text` empty), and its tier in green in the advanced view. The band's
  image is its right end; the left one is the same image turned by half a turn. The usual view has a
  band for each line, the advanced one a band for each mod. A desecrated mod of two lines was seen in
  the game's advanced view (Armageddon Fang); in the usual one in the game's market alone, which has a layout of its own. The art is
  `art.item` of the tooltip data and the green `colours.VeiledModAbyssHighlighted`: data from before
  them gives none of the marks. A desecrated mod of the Genesis Tree, one with a spawn weight on
  `breach_desecration`, has its band and tier in purple (`art.item.breachBand`,
  `colours.VeiledModBreachHighlighted`) under the same green gem, as on Blight Strap. An item with a fractured mod too has the green gem.
  No mod is desecrated and also fractured or crafted: the game says a desecrated one cannot be fractured, and
  a crafting and a desecration each add a mod of their own. One marked as both is drawn as the fractured or
  crafted one, without the green marks.

**A Vaal unique modifier**, one a Vaal Cultivation Orb put on a corrupted Vaal unique, is told by its tag
(mod-core's `isVaalUnique`, from `tagIds`). Its line is white, the lines of such modifiers together: before the unique's own where
the item has a Vaal one first, else after them, so keep the item's modifiers in the order it has them. In the advanced
view each stays where the item has it, in the place of the one it replaced, with a red "V" for the "U". Seen on two Soul Tethers, with one and with two of them
(1.0.1.2.2); the game's market draws it otherwise, red and first. Not seen: one on Fists of Stone, drawn as white with its tier.

The red marks of a mod of the Conquerors of Wraeclast (the gem, the band, "CoW" for the tier) are not
drawn: no data says which mods they are.

#### The advanced view (Alt)

`advanced: true` lays the item out as the game does while Alt is held:

- the class line with the item level, `itemLevel` of the input: "Wand: Item
  Level 78", "Item Level 78" in white;
- each mod on its own, not summed, at its values with each roll's range
  beside them (`renderRolled` of `@poe2-toolkit/ggpk`): "50(45-54)% increased
  Spell Damage", a fixed roll as its number. A range is in the order of the
  roll's ends in the data: "12(15-10)% reduced Charm Charges used" is a roll of -15 to -10;
- the implicits, then the prefixes, the suffixes, a unique's own mods and any
  other explicit; the first line of each group with the game's "Implicit",
  "Prefix", "Suffix" or "Unique" at its left edge;
- at the right edge of each mod, level with the middle of its lines, "E" for an enchantment (a
  corruption's and an instilled notable alike), "I" for an implicit, "U" for a
  unique's mod ("V" for a Vaal unique modifier), and a prefix's or a suffix's tier, "T1"
  the best, as the game counts it (`gameTier` of
  `@poe2-toolkit/mod-core`): among the tiers of its group that roll
  on this base, so "+11(10-14) to maximum Mana" is T11 on a wand, a desecrated
  mod's in its own ladder (one only a bone's tag lets on, a `GenesisTree*` mod on
  a ring, needs mod-extractor's `bones` in `bones` and the item's `itemClass`). It needs the item's `tags` (item-extractor's) and
  the ladders: mod-extractor's `ladders` in `modLadders` (`mod-ladders.json`,
  81 KB gzipped), or its whole data in `mods`; without them no tier shows. "T", "E", "I", "U" and "V" are the
  game's own: no text of its data holds them.

The labels are spans with `edge: 'left'` or `edge: 'right'`: a renderer draws
them at the line's edges in small type, apart from its centred text. Behind them
is the game's dark band (`art.item.modBand`), a span with `band` and an `edge`:
at the left one behind all the lines of a group (the enchantments are a group
without a label), at the right one behind each mod's. A band or a mark for
several lines is a span of the first of them, with their number in `lines`. A
desecrated mod's own band is at both ends, at the left under the group's. A value
the file words apart keeps its words: "Has 1(1-3) Charm Slot". Everything
else reads as in the normal view.

The inputs are spelled out in this package's own types (`TooltipItem`,
`TooltipMod`); item-extractor's `Item`, mod-extractor's `Mod` and its
`descriptions` fit them (a test keeps it so).

#### An item as item-core holds it

`itemInstanceInput(data, item)` gives the item input of an item as
[`@poe2-toolkit/item-core`](../poe2-item-core) holds it (`ItemInstance`): its
`base` and `unique` by their ids, with `items` that have them, its
rarity, quality (its kind from `data.qualityTypes`, item-extractor's; one the data
lacks throws) and corruption, the base's implicits at the values the item
rolled (`implicits`; one without a value at its whole range), its explicits, its
enchantments (a notable's name from `data.passives`),
and the augments in its sockets with the slots of theirs that apply to it
(item-core's `socketedAugments`). `null` for a base or a unique
the data does not have. The item level goes with it where the item has one. Spread it
to add what the item does not hold: the advanced view, the character.

A unique from a definition an app supplies (item-core's `data.uniques`, given
here as `data.uniques` too) has its own implicits in place of its base's, each
mod with its line's `ranges` where they are not the mod's own (the advanced
view shows them: `+18(15-20)%`), and the definition's `text` lines after its
mods, at the options it was made with (item-core's `uniqueLines` at its
`picks`). Its `skill` lines are the skills it grants, named from `data.gems`
(gem-extractor's `gems`): a skill no mod of the game's data gives, as Grasp of
Undeath's Mana Drain. They take the place of its base's skills where it has
implicits of its own (Path of Building's "Base Implicits: false"), and come
beside them where it keeps its base's. Its properties come from its mods as a rare's do: Atziri's
Splendour's "300% increased Armour" on its base's armour. A unique whose
`picks` its definition no longer offers gives `null`, as one the data lacks.

```ts
import { readFileSync } from 'node:fs';
import { newItem, socket } from '@poe2-toolkit/item-core';
import { buildTooltip, itemInstanceInput } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

// The extractors' data, as their CLIs write it.
const data = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
  descriptions: [read('./public/mods/stat-descriptions.json'), read('./public/runes/stat-descriptions.json')],
};

const boots = socket(data, newItem(data, 'Metadata/Items/Armours/Boots/FourBootsDex1', 'magic'), 0, 'Metadata/Items/SoulCores/RuneEnhance');
const input = itemInstanceInput(data, { ...boots, quality: 20 })!;
const tooltip = buildTooltip({ ...input, itemLevel: 40 }, read('./public/tooltips/tooltips.json'));

console.log(tooltip.sections.flat().map((line) => line.map((span) => span.text).join('')));
// [ 'Boots', 'Quality: +20%', 'Evasion Rating: 21', 'Requires: Level 15',
//   '16% increased Armour, Evasion and Energy Shield' ]
```

#### A jewel for the passive tree

`jewelInfo(data, tooltipData, item)` gives an item as a socket of the passive tree
holds it, tree-core's `JewelInfo` (`BuildAllocation.jewels`): its name, base and
rarity, its lines as plain text (enchantments, implicits, explicits, as its tooltip
shows them) and the size of its circle, which its mods give. tree-core's
`jewelRadius` reads the circle off it. `null` for an item that is not a jewel or not
in the data. The icon is the app's to add.

```ts
import { readFileSync } from 'node:fs';
import { jewelInfo } from '@poe2-toolkit/tooltip-core';
import { jewelRadius } from '@poe2-toolkit/tree-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const tree = read('./public/tree/data.json');
const data = {
  items: read('./public/items/items.json'),
  augments: {},
  mods: read('./public/mods/mods.json'),
  descriptions: read('./public/mods/stat-descriptions.json'),
  passives: { ...tree.nodes, ...tree.jewelPassives }, // what names From Nothing's keystone, Undying Hate's notable
};

const jewel = jewelInfo(data, read('./public/tooltips/tooltips.json'), {
  base: 'Metadata/Items/Jewels/JewelDiamond', // a Diamond
  unique: 'From Nothing',
  rarity: 'unique',
  sockets: [],
  // Its keystone by skill id, then its radius.
  explicits: [{ id: 'JewelUniqueAllocateDisconnectedPassivesAroundKeystone', values: [57513, 1000] }],
})!;

console.log(jewel.radius, jewel.mods);
// Small [ 'Passives in Radius of Eldritch Battery can be Allocated', 'without being connected to your tree' ]
console.log(jewelRadius(tree, jewel)!.keystone); // 57513
```

#### An item's "Grants Skill" lines

`itemSkillLines(input, data)` gives the "Grants Skill" lines of an item input on
their own, the lines its tooltip draws above the implicits: for an app that writes an item's lines outside its tooltip, an editor or a
text preview. The rules are the tooltip's: the skills the input's
`grantedSkills` gives, else its base's (those of its implicits, not one granted
only in the off hand, and its one inherent skill over its level range); then the
skills of its mods (mod-extractor's `grantedSkills`), each once, but those
`grantedSkills` names. A Conqueror's mod writes a line of its own too ("Grants
Skill: Unleash"), which is one of the mods' lines, not of these. A unique's mod that writes no line of its own (Herald
of Ash on a unique) has this line as its only trace. A skill neither the base nor
a mod knows is named from `gems`. Each line starts with the skill's icon (a span
with `image`) where it has one; the text is the rest.

```ts
import { readFileSync } from 'node:fs';
import { newItem } from '@poe2-toolkit/item-core';
import { itemInstanceInput, itemSkillLines } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const data = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
};

const input = itemInstanceInput(data, newItem(data, 'Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre6a', 'normal'))!;
const lines = itemSkillLines(input, read('./public/tooltips/tooltips.json'));

console.log(lines.map((line) => line.filter((span) => !span.image).map((span) => span.text).join('').trim()));
// [ 'Grants Skill: Level (1-20) Purity of Fire' ]
```

#### One mod's lines

`modLines({ id, values, mods, descriptions, passives }, data)` gives the lines an
item with that mod alone shows for it in its usual view, for an app that lists mods
to pick from or matches an item's text to them. mod-extractor's `stats` are the lines
of the stats alone; on an item the game says more, and `modLines` writes it:

- a mod for the passives in a jewel's radius (`radiusPassives`) says so: "Small
  Passive Skills in Radius also grant 1% increased Accuracy Rating";
- a value that picks words shows its own: each size of a ring, each conqueror's name;
- a value that is a passive's skill id (`passive: true`) shows its name, from
  `passives` (tree-core's `nodes` and `jewelPassives`): "Allocates Doomsayer".

`values` has one value per roll and needs `descriptions`. Without it the lines are
over the mod's whole range, "(1-2)%": words a value picks are then those of the top
of the range, and a passive has no line. Call it at each value to list them all. A mod
with a stat the descriptions do not know shows its range, values or not.

Pass `descriptions` for a range too: they put a mod's lines in the game's order.
Without them the lines are in the order of the mod's `stats`, for some mods another one.

The lines are in the mods' colour, without what the item adds: no quality raises them,
and a fractured, crafted or desecrated mod has no colour or band of its own. The skill
a mod grants is [`itemSkillLines`](#an-items-grants-skill-lines)'s to write.

```ts
import { readFileSync } from 'node:fs';
import { modLines } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const tooltipData = read('./public/tooltips/tooltips.json');
const mods = read('./public/mods/mods.json');
const descriptions = read('./public/mods/stat-descriptions.json');
const text = (id: string, values?: number[]) =>
  modLines({ id, mods, descriptions, ...(values && { values }) }, tooltipData)
    .map((line) => line.map((span) => span.text).join(''));

console.log(text('JewelRadiusAccuracy'));
// [ 'Small Passive Skills in Radius also grant (1-2)% increased Accuracy Rating' ]
console.log(text('JewelRadiusAccuracy', [1]));
// [ 'Small Passive Skills in Radius also grant 1% increased Accuracy Rating' ]

// Every ring the mod can have.
const { min, max } = mods.JewelRingRadiusValuesUnique__1.rolls[0];

for (let size = min; size <= max; size++) {
  console.log(text('JewelRingRadiusValuesUnique__1', [size])[0]); // Only affects Passives in Very Small Ring, ...
}
```

#### The augments from an item's copied text

The text the game copies of an item (Ctrl+C, Ctrl+Alt+C) names no augment in its
sockets: it shows them (`Sockets: S S`) and the lines they add, each marked
`(rune)`, summed. `augmentsFromLines(data, item, lines)` reads them back, as
Path of Building's `findRuneCombination` does: every way to fill the item's
sockets whose augments' lines, summed as the tooltip sums them (through
rune-extractor's `effectStats` and descriptions, the item's slots only), are
those lines. Each answer is the item's `sockets`, the augments in socket order
by id and the rest empty: the text keeps no order of the sockets. Fewest
augments first; one answer where one combination fits, every one where several
do (two Lesser Runes sum as one), none where none does. Each augment is one the
item can hold by item-core's `heldProblem` (its slots, a unique, its limit; one
that goes in no corrupted item may have gone in before). The marker may be kept or taken off; the bonded lines, which the
game shows for a character who has them, are not to be given. It throws
without `data.descriptions`, and as `buildTooltip` does for a mod of the item the data does not have.

A candidate is an augment whose own lines, alone in the item, are all of the
kinds the lines have (their numbers aside), and a combination stops once one of
its lines adds up past the line given: one where an augment lowers what another
raises is not found.

```ts
import { readFileSync } from 'node:fs';
import { augmentsFromLines } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const data = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
  descriptions: [read('./public/mods/stat-descriptions.json'), read('./public/runes/stat-descriptions.json')],
};

// "Sockets: S S" and its one rune line, from the copied text of a body armour.
const found = augmentsFromLines(data, { base: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase', rarity: 'rare', sockets: [null, null] }, [
  '36% increased Armour, Evasion and Energy Shield (rune)',
]);

console.log(found);
// an Iron Rune and a Perfect one, or two Greater ones:
// [ [ 'Metadata/Items/SoulCores/RuneEnhance', 'Metadata/Items/SoulCores/RuneEnhancePerfect' ],
//   [ 'Metadata/Items/SoulCores/RuneEnhanceGreater', 'Metadata/Items/SoulCores/RuneEnhanceGreater' ] ]
```

#### The data some items need

`instanceData(data, items, tattooedRunes?)` picks out of the extractors' data what the items'
tooltips read, and what a paper doll of them reads (paperdoll-scene's
`buildScene`, beside its panel): for a page that gets only the records of the
items it shows. Their tooltips come out the same as from the whole data (a
test keeps it so). The runes on the character's body (`buildScene`'s `tattooedRunes`) are in
no item's sockets, so they are given apart. It picks:

| Record | Keys | Fields read |
|---|---|---|
| `items` (item-extractor) | each item's `base` and its `unique` | `TooltipItem`: `rarity`, `classLabel`, `classLabelMarkup`, `req`, `armour`, `weapon`, `spirit`, `dropLevel`, `flavourText`, `implicits`, `tags`, `flask`, `grantedSkills`, `limit`, `origin`, `unmodifiable`; item-core's `CoreBase`: `itemClass`, `classFlags`, `maxSockets`, `maxQuality`, `jewelSockets`, `socketCap`, `socketsAs`, `qualityCap`, `width`, `height`, `baseVariants` (each with these fields too); the paper doll's `DollItem`: `inventoryType`, `icon`, `twoHanded`, `variants` |
| `augments` (rune-extractor) | the augments in their sockets, and the `tattooedRunes` | `TooltipAugment` (all its fields); item-core's `CoreAugment`: `slotClasses`, `slotFlags`, `limit`, `socketBound`, `canSocketIn...`; the paper doll's `socketArtShown` |
| `mods` (mod-extractor) | the base's `implicits`, the item's `implicits`, `explicits` and `enchants` | `TooltipMod`: `name`, `generationType`, `level`, `stats`, `statsMarkup`, `rolls`, `domain`, `group`, `tier`, `spawnWeights`, `grantedSkills`, `tagIds`, `radiusPassives`, `transformedFrom` |
| `modLadders` (mod-extractor's `ladders`, else its `mods`) | every mod of those mods' `group`s | `domain`, `generationType`, `group`, `level`, `tier`, `spawnWeights`, `essenceItemClasses`: the advanced view's tier |
| `bones` (mod-extractor's) | all of them | `itemClasses`, `tag`: the tier of a desecrated mod only a bone's tag lets on |
| `descriptions` (mod-extractor's and rune-extractor's) | the blocks of the mods' roll stats and the augments' `effectStats` and `bondedStats` | one description set, as `pickStatDescriptions` gives it |
| `uniques` (an app's, item-core's `UniqueDefinition`) | each item's `unique` | the whole definition: its lines' `rolls` and `text`, its choices |
| `gems` (gem-extractor) | the gems the `skill` lines of those definitions name | `TooltipSkillGem`: `name`, `skillName`, `icon`, `maxLevel`, `minLevel` |
| `passives` (tree-core's nodes) | those the items' mods name: an instilled notable, From Nothing's keystone | `TooltipPassive`: `name` |
| `qualityTypes` (item-extractor) | each item's `qualityType` | `TooltipQualityType`: `name`, `tags`, `implicits`, `explicits`; item-core's `itemClasses` |

A key the data lacks is left out. An app that picks the records itself (on a
server in another language) picks these, and can test its pick against
`instanceData` on the same items.

```ts
import { readFileSync } from 'node:fs';
import { newItem, socket } from '@poe2-toolkit/item-core';
import { instanceData } from '@poe2-toolkit/tooltip-core';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const data = {
  items: read('./public/items/items.json'),
  augments: read('./public/runes/runes.json'),
  mods: read('./public/mods/mods.json'),
  descriptions: [read('./public/mods/stat-descriptions.json'), read('./public/runes/stat-descriptions.json')],
  modLadders: read('./public/mods/mod-ladders.json'),
};

const boots = socket(data, newItem(data, 'Metadata/Items/Armours/Boots/FourBootsDex1', 'magic'), 0, 'Metadata/Items/SoulCores/RuneEnhance');
const part = instanceData(data, [boots]);

console.log(Object.keys(part.items), Object.keys(part.augments));
// [ 'Metadata/Items/Armours/Boots/FourBootsDex1' ] [ 'Metadata/Items/SoulCores/RuneEnhance' ]
```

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

Which part of a tooltip is in which colour is the game client's decision, not its
data's: the package sets it, in `TOOLTIP_COLOURS`. Which header a node draws the data
does say, by its frame (`PassiveSkillTreeNodeFrameArt.Header`), but for masteries,
attributes and class starts, which draw the normal one: `NODE_FRAMES` holds it. The colours:

| Part | Colour |
| --- | --- |
| a passive node's name | `skillpopuptitle` |
| its stat lines | `magic` |
| its flavour text, in italics | `unique` |
| a keyword popup's title | `skillpopuptitle` |
| its text | `#baad86`, not a markup colour of the game's: measured from GGG's own web tree |
| a gem's name | `#74cabf`, measured from the game (`gem` and `ItemFrameType` give a darker teal) |
| a gem row's label, its subtitle, a tab | `#6f9a98`, measured from the game |
| a gem's further tags, "Requires: " | `#a19e9d`, measured from the game |
| a gem row's value | `valuedefault` |
| a gem's description, in italics | `#baad86`, as a keyword popup's text |
| a gem's stat lines and quality bonus, their numbers too | `magic` |
| a gem's flavour text, in italics | `unique` |
| a range's dash, the line on how a gem is used | `default` |
| an augment's name | the frame's colour, `ItemFrameType.Color` of `Currency` (`#aa9e82`) |
| an augment row's label, its type, its description in italics | `default` |
| an augment row's value | `valuedefault` |
| "Socket-bound" | `enchanted` (`#b8daf2`), measured from the game |
| an augment's effects | `magic` |
| an augment's flavour text, in italics | `unique` |
| an item's class line and its rows' labels, a jewel's or a flask's line on its use | `default` |
| an item row's value; one its mods or quality change | `valuedefault`; `augmented` |
| a requirement the character does not meet | `unmet` |
| an item's mods; a fractured, a crafted one | `magic`; `fractured`, `crafted` |
| a Vaal unique modifier; its mark | `#ffffff`, measured from the game; `vaalmutated` (`#ad3340`) |
| the advanced view's labels and marks | `#aaaaaa`, measured from the game |
| a desecrated mod's mark; one of the Genesis Tree | `VeiledModAbyssHighlighted` (`#a7d856`); `VeiledModBreachHighlighted` (`#d073cb`) |
| its enchantments and its socketed augments' lines | `enchanted` |
| "Corrupted"; "Mirrored" and "Unmodifiable"; "Sanctified" | `corrupted`; `magic`; `fractured` |
| its fire, cold, lightning and chaos damage | `fire`, `cold`, `lightning`, `chaos` |
| the title of a support's skill box; a skill in it | `#6f9a98`, measured; `bracketvalues` |

| Node kind | Header |
| --- | --- |
| normal, mastery, attribute, class start, ascendancy start and normal | `normal` |
| notable, ascendancy notable | `notable` |
| keystone | `keystone` |
| jewel socket | `jewel` |

### The game's markup

`markupLines(text, colour, data, style?)` reads the game's markup into lines of
spans; `buildTooltip` uses it for every text it shows. `markupInline(text,
colour, data)` gives the same as one line, its lines joined.

- `[Key|Shown]` and `[Key]` link the popup `Key`, showing the text after the pipe
  (or the key).
- `<tag>{...}` colours the text inside with the tag's colour; `underline`,
  `italic` (`i`, `I`) and `bold` (`b`) style it; tags nest. A tag that is neither
  reads as plain text.
- `<rgb(r,g,b)>{...}` spells the colour out; `<font:'fontin'>{...}` leaves the
  font to the renderer.
- An inline image (`<<support_context_spell>>`) becomes a run with the image's
  sprite (`Span.image`, its `text` empty), from `tooltipData.images`; one the
  data has no image for is left out.

`pickNumbers(line, { value, dash })` picks the numbers out of a line's plain
runs, as the rows of a gem's tooltip have them ("Level: 5"; not its stat lines): each number (`+2`, `0.75`) in `value`, a
range `(8-81)` with its dash an em dash in `dash`; a linked word, an image, a
band and a label at the line's edge ("T1") stay as they are. An app picks out the numbers of other lines the same way, a
list of mods read at a glance:

```ts
import { markupLines, pickNumbers, TOOLTIP_COLOURS } from '@poe2-toolkit/tooltip-core';

const lines = markupLines(mod.statsMarkup[0]!, TOOLTIP_COLOURS.itemMods, tooltipData).map((line) =>
  pickNumbers(line, { value: TOOLTIP_COLOURS.itemValue, dash: TOOLTIP_COLOURS.gemMuted }),
);
```

### The game's own words

`clientString(name, data, ...values)` is a text of the game's UI by its name in
`TOOLTIP_STRINGS`, its slots filled: `clientString('corrupted', tooltipData)`. It
throws where the data lacks the text; `hasClientString(name, data)` asks first.

## What a node tooltip shows

The node's name, its stat lines, its flavour text, and the items that anoint it
(the node's `recipe`, each with its name and icon, as the game shows them by
the title). The name and stat lines are `nameMarkup` and `statsMarkup` from
`tree-core` when the node has them (with links), `name` and `stats` otherwise. With the build (`allocation`), they are what tree-core's
`shownNode` gives: the class override, or the attribute or variant pick. A notable a
jewel puts in place of one of the tree's (`tree.jewelPassives`, Undying Hate's) has a
tooltip by its own skill id.

What else a planner shows in a node's tooltip (a socketed jewel, a picker) is the
app's, drawn below the tooltip.

## License

MIT - see [LICENSE](./LICENSE).
