# Changelog

All notable changes to `@poe2-toolkit/tree-core` are documented here. Format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions
follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Added

- The Atlas passive tree (#188). `normalizeGggTree` keeps `atlasTrees`, `TreeNode.atlasTree` and `TreeNode.requirement`
  of tree-extractor's data. `toggleAtlasNode`, `atlasOutcome`, `chooseAtlasOption` and `pruneAtlasAllocation` change one
  of its seven trees and leave the others, `atlasPoints` counts the points of each. The roots of its trees count as
  allocated in `passiveNodes`. `searchNodes` finds a node of the Atlas by its own text and by that of all its options.

## [6.1.0] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** `JewelInfo.base`, the game's id of the jewel's base, in place of `baseType`, its name (#182).
- **Breaking:** `grantedSkill` of a node names the gem by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).

### Added

- `JewelInfo.baseName`: the name of the jewel's base (#182).

## [5.10.0] - 2026-12-30

### Added

- The options Traveller's Wisdom adds to the attribute nodes: Damage, Defences and Cost Efficiency (#131).
  `TreeNode.conditionalOptions` holds them with the passive that opens them (`ConditionalOption`), apart from
  `options`, which stays Str/Dex/Int. It needs tree-extractor's data of the same release.
- `attributeOptions(node, allocated)`: the options a build may pick for an attribute node.
- `chooseAttribute(data, allocation, node, option)`: picks one. An option a passive opens is stored in
  `variantChoices`; Str/Dex/Int stays in `attributeChoices`, so saved builds work as they are.
- `treeStats(data, allocation, options)`: what the allocated tree gives with one weapon set held, stat by stat, each value
  with the passive, the quest reward or the jewel it comes from (#93).
- `statValues` beside `statIds` on `TreeNode`, `NodeOption`, `QuestReward` and `JewelPassive` (#93): what each stat is
  worth, raw. The Str/Dex/Int options of an attribute node have both now. It needs tree-extractor's data of the same release.

### Changed

- `chosenAttributeOption`, and with it `shownNode`, reads such a pick from `variantChoices` while its passive is
  allocated. The pick goes when the passive does.

## [5.9.0] - 2026-12-30

### Added

- `equipmentOptions` has `tattoos`: whether a passive gives the sockets of the runes on the body (#169).

## [5.8.0] - 2026-12-29

### Added

- `questPassives(data, allocation)` (#133, `QuestPassive`): every quest reward as a build has it,
  taken or not, with its choices and the picked one.
- `toggleQuestReward(data, allocation, skill)`: takes a reward or gives it back, or picks a choice.
- `searchQuestRewards(data, matches)`: finds rewards by name or line.
- `QuestReward.x`, `y`, `icon`, `unlockText` and `description`, optional: from tree-extractor.

### Fixed

- A click in the editor (`toggleAllocation`, `pruneAllocation` and the rest) no longer drops the
  quest rewards a build lists among its allocated ids.

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Added

- `ClassDef.integerId` and `CatalogClass.integerId`, optional: the game's number of the class (Witch
  1, Warrior 6), which Path of Building uses too, from tree-extractor's data of the same release.

### Fixed

- The docs of `ClassDef.id` and `CatalogClass.id` gave the game's number as the example. It is the
  index in the tree file: Witch is 0 in tree-extractor's.

## [5.5.0] - 2026-12-27

### Added

- `jewelSocketProblem(data, skill, jewel)` (#125): why a jewel does not go in a socket of the
  tree: no unique in a Sinister one, a Basic Jewel alone in the Lich's Crystalline Phylactery.
- `TreeData.jewelPassives` (`JewelPassive`), optional (#125): the notables Undying Hate puts in
  place of the tree's, by skill id, from tree-extractor's data of the same release.

### Fixed

- `equipmentOptions` counts a keystone a jewel in an allocated socket gives (#123): Giant's Blood
  of Flesh Crucible lets an off hand beside a two-handed weapon.

## [5.4.0] - 2026-12-27

### Added

- `equipmentOptions` gives `charmSlots` (#112), the charm slots the passives add, a quest's
  reward too (Kabala Clan Relic).

## [5.3.0] - 2026-12-26

### Added

- `TreeData.questRewards` (`QuestReward`), optional: the passives quests grant,
  from tree-extractor's data of the same release.
- `instillableNodes(data)`: the passives an amulet can be instilled with, by name.

### Fixed

- `markedName` trims a name the game's data ends in a space ("Shuriken ").

## [5.2.0] - 2026-12-25

### Added

- `jewelRadius` (#95): the circle a socketed jewel draws, in tree coordinates:
  its `radius`, a ring's `innerRadius`, the `keystone` it is around (From
  Nothing) and its art. Read off the jewel's base, mods and "Radius:" line.
- `TreeData.jewelRadii` (`JewelRadii`): the sizes, the bases that have one and
  the art, from tree-extractor's data of the same release.
- `JewelInfo.radius`, optional: what the item's "Radius:" line says. A unique's
  size is nowhere else.

## [5.1.0] - 2026-12-23

### Added

- `TreeNode.grantedSkill` and `NodeOption.grantedSkill`: the skill a node or a
  variant pick grants, by its gem's key in gem-extractor's data. `shownNode` gives
  the one of the override or the pick a build shows. Needs tree-extractor's data of
  the same release; absent without it.
- `ascendancySkills`: the nodes of every ascendancy that grant a skill, a few KB of
  JSON (`AscendancySkill`), which tree-extractor writes as `ascendancy-skills.json`.
- `buildAscendancySkills`: the skills a build's ascendancy grants, from that list
  alone, without the tree.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [4.0.0] - 2026-12-22

### Changed

- **Breaking:** the geometry is in the new `@poe2-toolkit/tree-scene` (#71):
  `buildScene`, `project`, `nodeAt`, the bounds, `nodeTargetSize`,
  `spriteManifest` and their types, unchanged. The README lists them all under
  "Upgrading from 3.x". The rules stay here: allocation, points, weapon sets,
  variants, `classifyNode`, `searchNodes`, `hubArt`, `classCatalog`.

### Added

- `passiveNode` and `passiveNodes` (`PassiveNode`): a node as a build has it,
  what it shows, its kind, whether it is allocated and visible, its weapon set
  and its jewel.

## [3.8.1] - 2026-12-21

### Changed

- README: links to the Tree sheet in the Explorer (poe2-toolkit.rajtik.com).

## [3.8.0] - 2026-12-17

### Added

- `TreeNode.hideConnection`: the game draws no line to the node (the Smith
  of Kitava notables, the Duelist's weapon masteries), read from GGG's export
  (`hideConnection`) and from tree-extractor's data (`hideConnection`, or
  `applyToArmour` in data from before it). The scene draws no connection to
  such a node, as the game draws none: 19 lines it drew before.
- `TreeNode.statIds` and `NodeOption.statIds` (#64): the stats behind the lines
  by id, from tree-extractor; a node shown with a pick or an override takes
  theirs.
- `equipmentOptions(data, allocation)` and `EQUIPMENT_RULES` (#64): what the
  allocated passives let the character equip, by their stats: the third weapon
  set, the third ring, the passives that let an off hand beside a two-handed
  weapon. The shape of paperdoll-core's `SceneOptions`.

### Deprecated

- `TreeNode.applyToArmour`: the same nodes under a wrong name, which says
  nothing of armour. Read `hideConnection`.

## [3.7.0] - 2026-12-17

### Added

- `migrateVariantChoices`: a build saved with Pathfinder's path as Path
  Seeker's variant pick (`variantChoices: { 16433: 57253 }`) read as the path
  allocated. Patch 1.0.0.5 made the paths nodes of their own
  (`isMultipleChoiceOption`), linked to Path Seeker and into the main tree; the
  old pick no longer rooted the main-tree nodes beside the Warrior's or the
  Sorceress's start, nor granted the path's 4 points. A build that allocated Path
  Seeker without a pick took the first path then, the Sorceress's, and gets it
  the same way.

## [3.6.2] - 2026-12-16

### Fixed

- README: `TreeData` lists `points`, the passive-point budget the point
  checks below it compare against, and `TreeNode` the six flags it left out
  (`isMultipleChoice`, `isMultipleChoiceOption`, `isMultipleChoiceVariant`,
  `isFreeAllocate`, `containJewelSocket`, `applyToArmour`).

## [3.6.1] - 2026-12-15

### Changed

- README: the examples label the tree `1_0`, the 1.0 tree, instead of `0_5`,
  and say what that label is: the caller's own, kept on `TreeData.version`.

## [3.6.0] - 2026-12-14

### Added

- `TreeNode.statsMarkup` and `NodeOption.statsMarkup`: the stat lines with the
  game's keyword links kept (`[Spell] Damage`, `[Hit|Hits]`), present only when
  a line carries one, for a tooltip that underlines the word and opens its
  popup (#40). `stats` stays the shown text.
- `TreeNode.nameMarkup`: the name with its links (`[Jewel] Socket`), present
  only when it carries one. `shownNode` and `classOverrideNode` hand on the name
  and lines of the override or pick they show, and its anointment `recipe`: an
  override no longer shows the base node's recipe.

- `classifyNode` takes only the flags it reads (`NodeKindFlags`), so a node known
  outside the tree (a planner's reference to a notable) is classified too. A
  `TreeNode` still fits.

- `NodeOption.flavourText`: a variant pick's own flavour text.
- `plainText`, `markedName` and `markedStats`: the text a player reads from GGG's
  markup, and the shown and written forms of a name or stat lines.
- `normalizeGggTree` reads the marked-up name and stats either from `name` and
  `stats` themselves (GGG's export) or from `nameMarkup` and `statsMarkup` given
  apart (tree-extractor 2.4.0).

### Fixed

- `shownNode` gives the flavour text of the override or pick it shows, or none;
  it used to keep the base node's.
- A name with GGG markup (`[Jewel] Socket`, as GGG's own export writes it) is
  read as the text it shows; it used to come through with its brackets. Option
  names likewise.

## [3.5.1] - 2026-12-13

### Changed

- Documents the arc's angles (`atan2`, growing toward +y, which is down on
  screen) and what `clockwise` means there: counter-clockwise on screen, the
  `anticlockwise` flag of a canvas or Pixi `arc()` call as it stands. In the
  `PlacedConnection` type and the README's Connections section; no code changes.

## [3.5.0] - 2026-12-13

### Added

- `NodeConnection.arcOrbit`: the orbit an arc follows (GGG's `orbit` in the
  `edges` table), next to `arcCentre`.

### Fixed

- `PlacedConnection.arc.orbit` was always 0; it now carries the orbit the arc
  follows.

## [3.4.0] - 2026-12-13

### Added

- `centre.rim` on the hub layout: the ornate frame as it shows (its band and
  the socket at each class start), for drawing the hub without its art. The
  ring radii are the sprites' half extent, transparent margin included, so no
  edge on screen sits there. Measured on GGG's art; the data does not carry it.
- `hubArt(data, classId, ascendancy?)`: the names of the hub images a build
  shows (its ascendancy's portrait, else its class's, and both rings), as
  tree-extractor writes them in `centre/`. `classPortraitArt`,
  `ascendancyPortraitArt` and `HUB_RING_ART` are that naming rule; the
  extractor now names its files with them.
- `classCatalog(data)`: the playable classes with their ascendancies (display
  id, name, internal id, what an ascendancy replaces, portrait names), for
  pickers, labels and galleries. `isPlayableClass` drops the PoE1 placeholder
  classes. tree-extractor writes the same list as `classes.json`.
- `hubBounds(scene)`: the world bounds of the hub, split out of
  `allocatedBoundsWithCentre`, which behaves as before.
- README: node kinds, and how the hub, the class anchors and the ascendancy
  discs fit together.

## [3.3.0] - 2026-12-13

### Added

- `spriteManifest` builds a `SpriteManifest` from tree-extractor's atlas frame
  maps, so a consumer no longer flattens them by hand.
- `nodeBounds(scene, skills, options)` frames any set of nodes, with optional
  padding. Ascendancy nodes count only on the active disc, at its hub position.
- `ascendancyDiscOwner` and `ascendancyOffset`, moved here from tree-react's
  internals: where the active ascendancy disc is drawn is geometry.
- `TreeData.points` (`{ basic, weaponSet }`): the passive-point budget. The
  GGG adapter fills it when the export carries `maxBasicPoints` and
  `maxWeaponSetPoints`, as tree-extractor's does.
- `shownNode(data, skill, allocation)`: the node a build shows, with the class
  or ascendancy override and the attribute or variant pick applied.
  `overrideTargetIds(data)`: the nodes that only appear as an override.
- `searchNodes(data, matches, allocation)`: nodes whose shown name or stat text
  passes a predicate. Only nodes on screen can match.
- `PointUsage.basic`: the basic points spent, as PoB shows them (only the most
  used weapon set is paid from the basic budget).
- `pointUsage` takes an optional `ascendId` and then counts only that
  ascendancy's points.
- `ASCENDANCY_POINT_LIMIT` (8), the cap PoB hardcodes too.

Point counts match PoB except for free nodes in a weapon set (Master at Arms'
Weapon Mastery): PoB counts them towards the set, tree-core doesn't, as the
game doesn't.

## [3.2.0] - 2026-12-12

### Changed

- Requires Node 22 or newer; `engines.node` said `>=18`. Node 18 and 20 are
  past end of life, and the toolkit is built and tested on Node 22.

## [3.1.1] - 2026-12-11

3.1.0 never reached npm: Sigstore's transparency log refused its provenance.
This release ships its additions with the fixes below.

### Fixed

- `pointUsage` counts a weapon-set tag only on a node that costs a point, so a
  free node or one no longer on the tree no longer lowers the basic points
  spent.
- `passivePointBonus`, `weaponSetPointBonus` and `weaponSetCount` count an id
  listed twice once, as `pointUsage` does.
- `effectiveStatLines` takes `variantChoices` as optional, as documented.

## [3.1.0] - 2026-12-11

### Added

- `pointUsage(data, allocation)` counts the points an allocation spends as Path
  of Building's `CountAllocNodes` does: main-tree nodes without the class start
  and free nodes, ascendancy nodes without the ascendancy start and
  multiple-choice options, and the nodes of each weapon set.
- `passivePointBonus(data, allocated, variantChoices?)` sums the "Grants N
  Passive Skill Points" lines of the allocated nodes, PoB's `ExtraPoints`
  (Pathfinder's paths, an ascendancy's "Passive Points"). The main tree may hold
  `maxBasicPoints` plus that many.
- `pruneAllocation(data, startNode, current, graph?)` cuts an allocation down
  to what stays connected under PoB's rules, rooting main-tree paths at the
  class start a picked Pathfinder path opens. For checking a build outside the
  editor, such as one carried over to a new patch.
- `effectiveStatLines(data, allocated, variantChoices?)`: the allocated nodes'
  stat lines, each variant node's from its pick, one line each.

## [3.0.0] - 2026-12-11

Path of Exile 2 1.0.

### Changed

- **Breaking:** `WeaponSet` is `1 | 2 | 3` and `AllocMode` is `0 | 1 | 2 | 3`:
  1.0's Master at Arms ("Manifold Master") grants a third weapon set. A
  `Record<WeaponSet, ...>` needs a key for set III.
- **Breaking:** a weapon-set path never steps on an unallocated keystone, jewel
  socket or socket holder, nor ends on one, as Path of Building does since its
  #2624. It detours around them, and a click on one in set mode allocates
  nothing. Basic mode is unchanged.
- The Path of Building parity suite is re-measured on the 1.0 tree.

### Added

- Weapon set III: `WEAPON_SETS`; `weaponSetCount(data, allocated,
  variantChoices?)`, 3 while a node granting an additional set is allocated;
  `weaponSetPointBonus(data, allocated, variantChoices?)`, the passive points
  the allocated nodes turn into weapon-set points. As in PoB, each set may hold
  `maxWeaponSetPoints` plus that many nodes.
- 1.0 variant nodes (Pathfinder's "Path Seeker", Infernal Covenant, Lessons in
  War, ...): `TreeNode.isMultipleChoiceVariant` with the picks in `options`,
  and `variantChoices` on `BuildAllocation` and `WeaponSetAllocation` (node id
  to the picked effect's skill id). An allocated variant node without a pick
  takes its first option, as in PoB. `chooseVariant` picks one and prunes what
  the old pick held; `chosenVariantOption`, `allocatedVariantOption`,
  `effectivePick`, `effectiveStats` and `withVariantPicks` resolve picks.
  `normalizeGggTree` reads them from `variantEffects` and `skillOverrides`, and
  `buildScene` draws the picked icon.
- A pick that opens another class's start ("Can Allocate Passive Skills from
  the Warrior's starting point") roots main-tree paths there, as PoB's
  `AlternateClassStart`; `alternateClassStarts` lists those starts.
- Nodes that unlock on a variant pick (Lessons in War's conduits) open on it and
  go when the pick changes or the variant node goes.
- `toggleAllocation`, `removalSet` and `weaponSetRemovalSet` take the build's
  variant picks as an optional last argument.

### Fixed

- `normalizeGggTree` strips GGG's `<tag>{text}` markup from stat lines.

## [2.0.0] - 2026-11-30

### Changed

- **Breaking:** allocation follows Path of Building's `PassiveSpec` rule for
  rule, checked against PoB's own specs on the real tree
  (`test/pob-parity.test.ts`):
  - After every change, every allocated node left unconnected is pruned. A basic
    node connects through basic nodes alone, a weapon-set node through basic
    nodes and its own set.
  - A basic path may root on a weapon-set branch, which is promoted to basic.
  - A keystone or jewel socket at the end of a weapon-set branch has no basic
    connection, so it is pruned at once.
  - Conditional nodes open once all their unlock nodes are allocated, on the
    main tree and in an ascendancy alike, and go with any unlock node.
  - An allocated ascendancy node linked into the main tree (Pathfinder's paths)
    roots main-tree paths. Free nodes always stay.
- **Breaking:** `removalSet` and `weaponSetRemovalSet` take `data` as a required
  last argument, and their `graph` and `startNode` are always the main tree's
  and the class start. An ascendancy node or a start is never removed through
  them.
- **Breaking:** `toggleAllocation` and `toggleAllocationInMode` edit the main
  tree only; an ascendancy node goes through `toggleAscendancyAllocation`. A
  click on a start (the class start or an ascendancy's) changes nothing.
- **Breaking:** `toggleAscendancyAllocation(data, ascendancy, current, target,
  mainStart, graph?)` and `clearAscendancyAllocation(data, current, ascendancy,
  mainStart)` take and return the whole `{ allocated, weaponSets }` state, since
  removing an ascendancy node can take main-tree nodes with it. Their `graph` is
  the main-tree graph.
- `buildTreeGraph` takes the allocation as an optional third argument, which
  adds the conditional nodes it unlocks.

### Added

- `allocationOutcome`: everything an allocation click changes (the nodes it
  adds, drops and turns basic), for a hover preview, and `allocationPath`, just
  the added nodes.
- `ascendancyOutcome`: the same for a click on an ascendancy node, an
  allocation or a removal, with the main-tree nodes that go along.
- `isUnlocked`: whether a conditional node's unlock nodes are all allocated.

### Fixed

- Removing a main-tree node no longer drops every allocated ascendancy node.

## [1.2.0] - 2026-10-14

### Added

- `TreeNode` carries `isMultipleChoice`, `isMultipleChoiceOption`,
  `isFreeAllocate`, `containJewelSocket` and `applyToArmour` from the export.

### Changed

- `toggleAscendancyAllocation` keeps one option per multiple-choice node:
  picking an option drops the other and the nodes only it connects, as in PoB.
- A node holding a jewel socket is always basic, like a socket.

## [1.1.0] - 2026-10-14

### Added

- An ascendancy that replaces another (the Abyssal Lich plays on the Lich's
  disc) is kept, anchored on the replaced disc. `AscendancyDef` carries
  `replaces` and its own `overridePairs`.
- `ascendancyNodeOwner` and `findAscendancy`: the ascendancy whose nodes an
  ascendancy plays on, and an ascendancy by id.
- `classOverrideNode` takes the active ascendancy and applies its overrides.

### Changed

- Allocation helpers (`ascendancyStartNode`, `buildAscendancyGraph`,
  `clearAscendancyAllocation`, `toggleAscendancyAllocation`) path a replacing
  ascendancy on the nodes it plays on.
- `buildScene` shows the active ascendancy's overrides. Nodes and edges keep
  the tag of the ascendancy that owns them; the renderer maps a replacing
  disc onto it.
- An ascendancy override wins over the class's on the same node, and only an
  ascendancy of the active class lends its overrides.

## [1.0.1] - 2026-10-14

### Fixed

- `noRadius` is read from the tree export.

## [1.0.0] - 2026-07-30

### Changed

- First stable release. The public API is unchanged from 0.4.3 - the 1.0.0
  bump marks it as settled, so from here on breaking changes require a major
  version.
- Test-only: the tree fixture helper now defaults to the `data.json` that
  `scripts/golden-fixtures/setup.mjs --bless` writes, instead of a path that
  never exists. No runtime changes.

## [0.4.3] - 2026-07-17

### Changed

- Shared CLI and icon-decode logic with the extractor packages; tightened
  row and type safety.

## [0.4.2] - 2026-07-16

### Fixed

- Do not allow pathing across another class's starting node. A class's start
  node was also a walkable rim node linking its flanking gateways, letting a
  path bridge them by stepping through a foreign class's start.

## [0.4.1] - 2026-07-02

### Changed

- Documented output contracts and added field-level JSDoc.

## [0.4.0] - 2026-06-26

### Added

- Weapon-set allocation and GGPK-derived point budgets.

### Removed

- Path of Building import support.

## [0.3.0] - 2026-06-24

### Added

- Gate and reveal unlock-constrained passive nodes (e.g. the Druid/Oracle
  "The Unseen Path" cluster), hiding a conditional node and its edges until
  all its unlock nodes are allocated.

## [0.2.0] - 2026-06-24

No functional change; version bump alongside the monorepo-wide 0.2.0 release.

## [0.1.0] - 2026-06-23

### Added

- Initial public package, scoped under `@poe2-toolkit`.
