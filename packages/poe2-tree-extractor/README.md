# @poe2-toolkit/tree-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/tree-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/tree-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/)**: the Tree sheet shows what this package produces, with the code that gets it.

Builds the **Path of Exile 2 passive tree**, both the node data and the sprite
atlases, from the official GGPK / patch server, in the shape
[`@poe2-toolkit/tree-core`](../poe2-tree-core) consumes.

It is source-agnostic: it never downloads anything itself. You hand it a
[`@poe2-toolkit/ggpk`](../poe2-ggpk) source and it returns the data, ready to use or to
write wherever you publish it.

**Code only.** This package contains no game data or art.

## Install

```sh
npm install @poe2-toolkit/tree-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

The library **returns formatted data**. It performs no I/O of its own beyond
what the source serves, and it never writes to disk. You decide what to do with
the result.

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractTree } from '@poe2-toolkit/tree-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables this extractor reads. Once per patch.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data, graphics, centre, classes } = await extractTree(source);
```

> `currentPatch()` asks the patch server which version is live. The CDN serves
> only that one, so a pinned version 404s as soon as GGG ships an update.

`exportTables` decodes the tables into `tablesDir`. `GGPK_COLUMNS` lists the
columns this extractor reads per table, so nothing else is decoded, and
`GGPK_TABLES` the tables alone: see
[Decoding the tables](../poe2-ggpk#decoding-the-tables).

`extractTree(source)` resolves to a `TreeBundle` - the tree `data`, the sprite
`graphics`, the decoded `centre` art, the class catalog, the ascendancies' skills and the Atlas tree with its art:

```ts
interface TreeBundle {
  data: TreeExport;               // the data.json payload (tree-core's normalize input)
  graphics: GraphicsResult;       // five packed sprite atlases + a pack/skip report
  centre: Record<string, Buffer>; // centre art PNGs keyed by output name
  classes: CatalogClass[];        // playable classes + their ascendancies (tree-core's classCatalog)
  ascendancySkills: AscendancySkill[]; // the ascendancies' nodes that grant a skill (tree-core's ascendancySkills)
  atlasTree: AtlasTreeExport;     // the Atlas passive tree, apart from the character's
  atlasTreeGraphics: AtlasTreeGraphics; // its atlases and backgrounds
}
```

The steps are exported separately too, if you only need one:
`buildTree(source)` for the data (its `jewelRadii` alone: `buildJewelRadii(source)`), `buildGraphics(source, data)` for the atlases,
`buildCentre(source)` for the centre art, `buildAtlasTree(source)` for the Atlas tree,
`buildAtlasTreeGraphics(source, atlasTree)` for its art. The lower-level pieces are exported as
well: `parsePsg` (the `.psg` graph parser) and `packAtlas` (the atlas packer).

Field-level docs live on the exported types themselves - `TreeExport`,
`ExportNode`, `ExportEdge`, `GraphicsResult`, `PackedAtlas`, the `Psg*` types and
the rest - so your editor shows each field's meaning on hover and they ship in
the `.d.ts`. The rest of this section is the shape and the rules the types alone
don't tell you.

### `data`: the tree (`TreeExport`)

`data` is the `data.json` payload `@poe2-toolkit/tree-core` normalizes: `nodes`
and `groups` keyed by numeric id, plus `classes`, arc `edges`, `roots`,
`jewelSlots`, `jewelRadii`, `questRewards`, `jewelPassives`, the `skillOverrides` a node's pick is found in, `extraAttributeOptions`, the extent of the nodes on
the tree (`min_x`/`min_y`/`max_x`/`max_y`) and the passive-point budget. The shape a
consumer touches most is a node in `nodes`. A notable, keyed by its skill id:

```json
"7344": {
  "skill": 7344,
  "name": "Life from Death",
  "icon": "Art/2DArt/SkillIcons/passives/HiredKiller2.dds",
  "stats": ["Recover 3% of maximum Life on Kill"],
  "statIds": ["recover_%_maximum_life_on_kill"],
  "statValues": [3],
  "group": 1305,
  "orbit": 3,
  "orbitIndex": 4,
  "x": 3224.817,
  "y": -1861.845,
  "out": [58182, 26931],
  "in": [],
  "stringId": "life_on_kill14",
  "isNotable": true
}
```

That is a representative example, shape-accurate to `ExportNode` - the ids,
coordinates and stat text vary per extract. The rules the types don't spell out:

- **`nodes` and `groups` are keyed by numeric id.** A node's key is its `skill`
  (the PassiveSkillGraphId); `group`, `out`/`in`, `edges` and `jewelSlots` all
  reference those same ids. `classStartIndex` instead indexes into `classes`.
- **Kind flags are present-only `true` literals.** `isNotable`, `isKeystone`,
  `isJewelSocket`, `containJewelSocket`, `sinister`, `noRadius`, `isMastery`,
  `isGenericAttribute`, `isAscendancyStart`, `isMultipleChoice`,
  `isMultipleChoiceOption`, `isFreeAllocate`, `hideConnection` (the game draws
  no line to the node) and `applyToArmour` (the same nodes under a wrong name,
  kept for its readers) appear only when true - a plain node carries none of them, they are never serialized as `false`.
- **`statIds` are the stats behind the lines**, `Stats.Id` of the node's
  `PassiveSkills.Stats` in order (`["keystone_giants_blood"]`), on a node, a
  class override and a variant pick (`variantEffects`, `skillOverrides`), only
  when it has some. A rule reads them, not the words: tree-core's
  `equipmentOptions` finds the keystones that let an off hand beside a
  two-handed weapon, the third weapon set and the third ring by them.
- **`statValues` is what each of those stats is worth**, raw, in the order of
  `statIds` and as many (`Stat1Value` to `Stat7Value`), wherever `statIds` is.
  Where a stat comes twice, the two add up. Raw is the game's unit,
  not always the line's: a stat id that ends in `per_minute` is written per second.
- **`grantedSkill` is the skill the node grants**, by its gem's key in
  gem-extractor's data (`Metadata/Items/Gems/SkillGemExsanguinate` on Blood Barbs), on a node, an
  override's node and a variant pick (`variantEffects`, `skillOverrides`), only when
  it grants one. A passive grants at most one. Read it, not the "Grants Skill" line:
  that has the name alone, which several gems share.
- **Names and stat lines come twice when they carry keyword links.** `name` and
  `stats` are the text the player reads (`"Jewel Socket"`); `nameMarkup` and
  `statsMarkup` keep the game's links (`"[Jewel] Socket"`,
  `"20% increased [Armour]"`), for a tooltip that underlines the word and opens
  its popup. Each is there only when it carries a link, on a node, a
  `skillOverrides` entry and a `variantEffects` pick. GGG's own export writes
  the links straight into `name` and `stats`; `tree-core` reads both forms.
- **Released content only.** Unnamed nodes, a mastery aside, and `[DNT ...]` ones and every node of a
  disabled or `[DNT ...]` ascendancy are left out, together with their edges and
  any group they leave empty.
- **Geometry is optional.** Graph nodes carry `group`/`orbit`/`orbitIndex`/`x`/`y`
  and `out`; data-only override nodes (swapped in per class, or per ascendancy
  that replaces another, like Abyssal Lich for Lich) carry only what they show
  (`skill`, `name`, `icon`, `stats`, their marked-up forms, `statIds`,
  `statValues`, `grantedSkill`), no coordinates, edges or kind flags. An override whose base
  node GGG has taken off the tree is left out.
- **Variant nodes (1.0).** A node whose effect the player picks (Infernal
  Covenant, Lessons in War, ...) carries `isMultipleChoiceVariant` and
  `variantEffects: [{ effect, stats }]` in game order, and each pick's name,
  icon and stats sit in `skillOverrides` under its skill id, the same shape as
  GGG's own export. The picks come from `PassiveSkillVariants`, joined through
  the `VariantType` column of `PassiveSkills`; generic +attribute nodes carry a
  `VariantType` too but keep their Str/Dex/Int choice. Both tables are in
  `GGPK_COLUMNS`.
- **Attribute nodes have options a passive adds.** Every `isGenericAttribute` node
  grants Str, Dex or Int, three entries of `skillOverrides`. `extraAttributeOptions:
  [{ effect, unlockNodes }]` lists what it may grant instead while all of
  `unlockNodes` are allocated: Damage, Defences and Cost Efficiency with the
  Pathfinder's Traveller's Wisdom. `effect` is a `skillOverrides` key too. GGG's
  own export has the three entries, but nothing that says what opens them.
- **The passive-point budget is split.** `maxWeaponSetPoints` is every campaign
  weapon-set passive point; `maxBasicPoints` is the level-based budget **plus**
  `maxWeaponSetPoints` folded in, so it already covers spending those points on
  the shared tree too. Both are computed from GGPK, never hardcoded.

- **`jewelRadii` is what the jewels' circles are drawn from**: the eight `sizes`
  (`id`, the `name` an item shows, `radius`, `ringInner` and `ringOuter`,
  already in the tree's coordinates), the `bases` with a size of their own, by id
  (a Time-Lost Ruby's `"Metadata/Items/Jewels/JewelRadiusStr": "Small"`) and the `art` sets by id, each naming the sprites
  packed in the `jewel-radius` atlas. tree-core's `jewelRadius` reads it.

- **`jewelPassives` are the notables a jewel puts in place of the tree's**, by skill
  id: Undying Hate's "One Conquered Notable Passive Skill becomes Ephemeral Contact"
  names one (`AlternateTreeExtraPassiveOverridesFromJewelStats`, 25). They are not in
  `nodes`: give tooltip-core both, `passives: { ...nodes, ...jewelPassives }`. Their
  icons are in the `skills` atlas under a notable's key, `notableActive:<icon>`.

#### Quest rewards

`questRewards` lists the passives quests grant, which the game draws on the ring
around the ascendancy:

```json
[
  {
    "skill": 52660,
    "name": "Venom Draught",
    "stats": [],
    "x": 1029.725,
    "y": 1257.455,
    "icon": "Art/2DArt/UIImages/InGame/PassiveTree/BonusIcons/A3Potion",
    "unlockText": "Unlocked in Act 3",
    "description": "Find the source of the Orok poison in the Venom Crypts"
  },
  {
    "skill": 51539,
    "name": "Venom Draught of Stone",
    "stats": ["25% increased Stun Threshold"],
    "statsMarkup": ["25% increased [StunThreshold|Stun Threshold]"],
    "statIds": ["stun_threshold_+%"],
    "statValues": [25],
    "choiceOf": 52660,
    "icon": "Art/2DArt/UIImages/InGame/PassiveTree/BonusIcons/A3PotionRed",
    "unlockText": "Unlocked in Act 3",
    "description": "Find the source of the Orok poison in the Venom Crypts"
  }
]
```

- **They are not in `nodes`.** Nothing connects to them and they cost no
  point, and `min_x` ... `max_y` leave them out. Path of Building still lists the ones a character has in its `<Spec nodes>`,
  so an importer that checks ids against `nodes` has to know these too.
- **`choiceOf` marks a choice** and names the reward it belongs to, which has no
  lines of its own. Path of Building lists the reward as the node and the choice
  as its `<VariantOverride effectId>`. The choices are in the order the game
  numbers them in, 1 first.
- **`x` and `y`** are the reward's place in tree coordinates. A choice has none:
  it takes its reward's.
- **`icon`** is a UI sprite name, not a DDS path as a node's. The `quest-rewards`
  atlas has it packed. A choice may have the icon of its reward, and the game then
  draws its number over it.
- **`unlockText` and `description`** are the game's words on where a reward unlocks
  and how to get it. Where the game shows them is not known.
- `nameMarkup` and `statsMarkup` are there as on a node.

### `atlasTree`: the Atlas tree (`AtlasTreeExport`)

The passive tree of the Atlas ("Atlas Skills" in the game), apart from `data`, which it leaves as it is. It has the
same shape, without classes and jewel sockets, so tree-core reads it the same way and
[allocates on it](../poe2-tree-core#the-atlas-tree):

```ts
import type { AtlasTreeExport } from '@poe2-toolkit/tree-extractor';
import { toggleAtlasNode } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';

/** The Atlas after a click on `target`. */
export function clickAtlasNode(atlasTree: AtlasTreeExport, allocation: AtlasAllocation, target: number): AtlasAllocation {
  return toggleAtlasNode(normalizeGggTree(atlasTree as unknown as GggTreeJson, atlasTree.tree), allocation, target);
}
```

- **It is seven trees.** `atlasTrees` lists them in the order of the game's panel: `Atlas`, the general one, then those
  of the mechanics by the game's id (`Breach`, `Incursion`, which the game shows as "Temple"). No edge leads from one
  to another. Each has its `root`, the node its paths start at, and its `maxPoints`. A node names its own in `atlasTree`.
- **`maxPoints`** is the count of a tree's nodes less its root and the free ones (`isFreeAllocate`), as the game
  shows it: 75 for the general tree, 32 for Breach.
- **`art`** is what a tree is drawn with: UI sprite names of its root and background, the size the background is drawn
  at, and where it and the points counter are centred, from the root, all in the units of the nodes. The sizes, and the
  places on the general tree, are in no table: they were measured on the game's screen.
- **Nodes with a choice** have `isMultipleChoiceVariant` and `variantEffects`, as on the character's tree. An option's
  lines are the short ones of its tooltip ("Strength"). The game lets the pick be changed at any time.
- **`requirement`** is what the game's data says a node requires ("Requires defeating Atziri in the Temple"). It is for
  information: whether the game refuses the node without it is not known.
- The line "Applies to Level 75+ Areas" of some nodes is not in the data yet.

### `atlasTreeGraphics`: the art of the Atlas tree (`AtlasTreeGraphics`)

`atlases` has four, each a `PackedAtlas` as those of `graphics`:

| Atlas | Key | Sprite |
|---|---|---|
| `skills` | `<variant>Active:<icon>` | the icon of a node, and of an option as its node's kind: `keystone`, `notable`, `normal` |
| `frame` | `KeystoneFrameUnallocated`, `PSSkillFrameActive`, ... | the frames, under the keys the character's `frame` atlas has |
| `frame` | `atlasRoot:<tree id>` | the root of a tree |
| `ui` | `atlasCounter` | the points counter |
| `ui` | `atlasAreaLevel` | the strip behind "Applies to Level 75+ Areas" |
| `ui` | `atlasOption:1`, ... | the number of a picked option, drawn over the node's icon |
| `ui` | `atlasPanel:<tree id>` | a tree's button in the panel that switches them |
| `ui` | `atlasPanelTop`, `atlasPanelMiddle`, `atlasPanelBottom` | the panel behind the buttons |
| `lines` | `LineConnectorNormal`, `Orbit3Active`, ... | a cut across a straight line, or across an arc of that orbit, unlit and lit |

`backgrounds` are PNGs by the tree's id, and `tile`, the stone behind them all. They are apart from the atlases, as the
general tree's alone is 3800 pixels wide: load the one of the tree shown.

An icon the source cannot serve is counted in `report`. All the rest is a fixed set, so a missing part throws, as in `centre`.

A line between nodes is the same all along, so a cut four pixels long is stretched along it: 49 units across at a unit to a
pixel, the outer side of an arc on top. `edges` say how the lines bend. The game runs a shine along the lit ones
(`PassiveSkillTreeConnectionArt.Mask` says where); the cut has its mean, measured on a screenshot of the game.

### `graphics`: the sprite atlases (`GraphicsResult`)

`graphics.atlases` holds the five packed atlases - `skills`, `frame`,
`mastery-effect-active`, `jewel-radius` (the circles jewels draw, keyed
`jewelRadius:<sprite name>`) and `quest-rewards` - each a `PackedAtlas` (PNG bytes plus a frame-map keyed
by the renderer's sprite key). `graphics.report` counts what happened per atlas:
`packed` decoded successfully, `missing` could not be served (skipped, never
substituted from a vendored asset). Note the `frames` report has no `missing`
count - the frame set is a fixed known list, so there is nothing to miss; the
asymmetry with the other four is intentional.

`quest-rewards` has all the quests' passives are drawn with:

| Key | Sprite |
|---|---|
| `questRewardActive:<icon>` | the icon in colour, of every reward and choice |
| `questRewardInactive:<icon>` | a reward's icon in grey, for one not taken; the "?" of the three Boons has no grey twin, so it is the same sprite |
| `questRewardNumber:<n>` | the golden number of a choice |
| `QuestRewardFrameAllocated`, `QuestRewardFrameUnallocated` | the frame of a reward without choices, drawn under the icon |
| `QuestRewardChoiceFrameAllocated`, `QuestRewardChoiceFrameUnallocated` | the frame of one with choices |

### `centre`: the centre art (`Record<string, Buffer>`)

`centre` is PNG bytes keyed by output name (`portrait-ranger`,
`ascendancy-deadeye`, `ring-static`, ...), which the CLI writes as files under
`centre/`. The names come from `@poe2-toolkit/tree-core` (`classPortraitArt`,
`ascendancyPortraitArt`, `HUB_RING_ART`), whose `hubArt` picks the ones a build
shows.

Unlike `graphics`, this is all-or-nothing: a class/ascendancy row or hub ring
sprite the source cannot serve throws rather than being skipped. Centre art has
no in-game "skip and dim" fallback the way an unallocated node icon does, so a
silently incomplete set is worse than a hard failure - callers should retry
rather than treat a caught error as "no centre art this patch".

## CLI: write the bundle to disk

When you do want files, the bundled CLI writes the whole bundle to a
**configurable output directory**; nothing is written inside the package:

```sh
poe2-tree-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/tree
```

All four flags are required. `--patch latest` asks the patch server for the
version it serves now, the only one the CDN still has; `--tables` must be
decoded from that same patch, with `poe2-export-tables` from
`@poe2-toolkit/ggpk`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/tree-extractor \
  --tables ./tables/English \
  --cache ./.cache
```

It writes `data.json`, the five atlases as
`assets/<name>.png` + `<name>.json`, the centre art as `centre/<name>.png`, and
`classes.json`: the playable classes with their ascendancies and portrait names,
with the game's number of each class (`integerId`), a few KB, for class pickers,
labels and galleries that should not load the tree (and for servers in other
languages), and `ascendancy-skills.json`: the ascendancies'
nodes that grant a skill, by its gem, which tree-core's `buildAscendancySkills` reads.
`quest-rewards.json` is `data.json`'s `questRewards` alone.
The Atlas tree goes into `atlas-tree/`: `data.json`, its four atlases and `backgrounds/<tree id>.png`.
Output is PNG + JSON; converting the PNGs to WebP for the web is a separate
publish step left to you.

## How it works

Where each piece of data lives in the game files, what the columns mean and how
they join is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-tree-extractor/DATA.md).

- **Data** comes from GGPK tables (`PassiveSkills`, `PassiveSkillMasteryGroups`,
  `Characters`, `Ascendancy`, `AscendancyPassiveSkillOverrides`, the
  `BlightCrafting*` anointment tables, `SkillGems`, `BaseItemTypes`, ...) joined
  to the `.psg` passive-graph geometry, with stat lines rendered through
  `@poe2-toolkit/ggpk`'s stat-description engine and listed in description-file
  order. Nodes that describe themselves through a granted skill or passive points
  instead of a stat line (resolved `SkillGems` -> `BaseItemTypes` for the name)
  read as "Grants Skill: ...", "Grants Item: ...", "Grants N Passive Skill Points" or "N Passive Skill
  Points become Weapon Set Skill Points", matching Path of Building's export. Each node
  also carries an `unlockConstraint` when GGG gates it behind another allocated
  passive, and each directed `.psg` edge becomes an arc with its world centre
  resolved up front so the renderer just sweeps it.
- **The passive-point budget** is computed from GGPK too, never hardcoded.
  `maxWeaponSetPoints` is every campaign weapon-set passive point (the
  `WeaponPassives` column of `QuestStaticRewards`, summed; optional non-campaign
  grants like fishing and logbook runes are filtered out by their `QuestFlags`
  id, as Path of Building also excludes them). `maxBasicPoints` adds one point
  per level above the first (the level cap from `ExperienceLevels`) **plus**
  `maxWeaponSetPoints`, since those points can also be spent on the shared tree.
  `QuestStaticRewards`, `QuestFlags` and `ExperienceLevels` are in
  `GGPK_COLUMNS` for this.
- **Quest rewards** come from `PassiveSkillQuestStaticRewards`, one row per
  passive, joined to `PassiveSkills` for the name and stat lines, and to the `.psg`
  for a reward's place.
- **Sprites** are decoded from GGPK DDS art and packed into atlases keyed exactly
  as the renderer expects. Skill icons pack a single colour sprite per node; the
  unallocated/dimmed look is a render-time tint (a grey multiply, the game's own
  approach), not a baked desaturated copy. A sprite the source cannot serve is
  skipped and reported, never pulled from a vendored asset.

Released PoE2 classes and ascendancies only; the GGPK's leftover PoE1 placeholder
classes are filtered out from the data.

### Tables this needs

- the nodes, the classes and what they show: `PassiveSkills`, `Characters`,
  `Ascendancy`, `ClassPassiveSkillOverrides`, `AscendancyPassiveSkillOverrides`,
  `PassiveSkillVariants`, `PassiveSkillMasteryGroups`, `Stats`, `SkillGems`,
  `BaseItemTypes`, `ClientStrings`, `GameConstants`;
- the points and the quests' passives: `ExperienceLevels`, `QuestStaticRewards`,
  `QuestFlags`, `PassiveSkillQuestStaticRewards`;
- a node's anointment recipe: `BlightCraftingRecipes`, `BlightCraftingResults`,
  `BlightCraftingItems`, `Mods`;
- the jewels: `PassiveJewelSlots`, `PassiveJewelRadii`, `PassiveJewelRadiiArt`,
  `AlternateTreeArt`, `AlternateTreeExtraPassiveOverridesFromJewelStats`;
- the Atlas tree: `PassiveSkillTrees`, `AtlasPassiveSkillSubTrees`;
- the art: `PassiveSkillTreeUIArt`, `PassiveSkillTreeNodeFrameArt`,
  `PassiveSkillTreeMasteryArt`.

A source whose `tablesDir` lacks one throws. `GGPK_COLUMNS` lists the columns of
each, [DATA.md](./DATA.md) says what they mean.

## Attributions and legal

This is an unofficial, fan-made project, **not** affiliated with, endorsed by, or
sponsored by Grinding Gear Games. "Path of Exile 2" is a trademark of Grinding
Gear Games, and all game content, data, and art are their property. Thank you to
Grinding Gear Games for making Path of Exile 2.

GGPK access is provided by [`@poe2-toolkit/ggpk`](../poe2-ggpk), which builds on
[`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer) (MIT, © SnosMe).
Full attribution is in the repository [NOTICE](../../NOTICE.md).

## License

MIT, see [LICENSE](./LICENSE).
