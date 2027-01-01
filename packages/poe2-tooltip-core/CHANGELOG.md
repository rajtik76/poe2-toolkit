# Changelog

All notable changes to `@poe2-toolkit/tooltip-core` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.2.0] - 2027-01-01

### Added

- A passive of the Atlas tree with a choice (`kind: 'node'`, its `atlasTree` set) lists its options under its own lines, as
  the game shows it (#188). An allocated one is named by its option. Extract the tooltip data again for the texts and icons of
  these three.
- `Span.item` is the item a word of a text names, with the icon the game draws before it (`KeywordItem`, from the new
  `keywordItems` of the tooltip data), in every tooltip (#188).
- `Tooltip.foot` says "Unallocated" on a passive of the Atlas (#188).

## [6.1.0] - 2027-01-01

### Changed

- It depends on `@poe2-toolkit/mod-core` and `@poe2-toolkit/stat-descriptions` in place of `@poe2-toolkit/mod-extractor`,
  `@poe2-toolkit/gem-extractor` and `@poe2-toolkit/ggpk` (#189). Installing it brings no reader of the game's files.

### Fixed

- A gem of one fixed level (Pinnacle of Power) with `levelFromGlobalModifiers`, as Adonia's Ego gives it, was refused (#152). Its
  tooltip now has the rows "20 Levels from Gem (Max)" and "+3 Levels from Global Modifiers", no "Level" above them, and the
  values of its own level, as in the game.
- A time rounded to hundredths keeps a zero at its end, "-2.00 seconds to Cooldown", as the game writes it (#157).
- On a sanctified item and a corrupted unique a value that stands for a name was accepted past the names there are, "Legacy of
  15": it is `out-of-range`, with mods of mod-extractor 6.1.0 (`named`).

## [6.0.2] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.1] - 2027-01-01

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [6.0.0] - 2026-12-31

### Changed

- **Breaking:** `buildTooltip` takes a passive and a quest reward by skill id, with the tree that has them, not their objects (#182):
  `{ kind: 'node', id, tree, allocation }` in place of `node: shownNode(tree, id, allocation)`, and
  `{ kind: 'questReward', id, tree, allocation }` in place of `reward`, `choices` and `picked`. `tree` is tree-core's `TreeData`,
  or a part of it with the one passive: `{ nodes: { [id]: node } }`. An id it lacks throws `TooltipInputError`, and a keyword
  without an id has the code `missing-id`.
- **Breaking:** a build's pick the passive does not offer is left out and listed, `unknown-id`, or `locked-choice` where no allocated
  passive opens it (#182). `TooltipNode` needs its `skill`.
- **Breaking:** `buildTooltip` takes an item by the ids of its `base` and its `unique`, with `items` that have them (#182), not `name`,
  `item`, `origin` and `limit`: `{ kind: 'item', base: 'Metadata/Items/Rings/FourRing1', items, mods }`. The unique's name, flavour text,
  limit and origin are its data's; `title` is a rare's or a magic item's own name. An id the data lacks throws `TooltipInputError`.
  `itemProperties`, `itemSkillLines` and `itemModIncreases` take the same.
- **Breaking:** `TooltipItem` needs its `name`, and `jewelInfo` gives the jewel's `base` by id in place of `baseType` (#182).
- **Breaking:** `buildTooltip` takes a gem and an augment by id, with the data that has them, not their entries (#182):
  `{ kind: 'gem', id, gemData }` in place of `gem`, `scaling` and `requirement` (gem-extractor's `GemData` fits),
  `{ kind: 'augment', id, augmentData }` in place of `name` and `augment`. An item's `augments` are `{ id }`, with `augmentData`.
- **Breaking:** a gem's level, the levels that change it and its quality are held to gem-core's `gemLimits` and to its data
  (#182). A change to a level the skill has no data of no longer throws: it is left out and listed.
- **Breaking:** a gem is named by the game's whole id of its item
  (`Metadata/Items/Gems/SkillGemIceNova`), not by its last part (#182).
- **Breaking:** `TooltipAugment` has the augment's `name`, and `augmentsFromLines` gives the augments by the game's id (#182).
- **Breaking:** a skill of `grantedSkills` is named by its gem's id alone (#182): `gem` is required and `name` is gone. In place
  of `{ name: 'Purity of Fire', level: 18 }` give `{ gem: 'Metadata/Items/Gems/SkillGemPurityOfFire', level: 18 }`; `gems` of
  the input has the gems neither the base nor a mod of the item grants.
- **Breaking:** a `level` or `maxLevel` its gem does not have is refused (#182).
- **Breaking:** a value of a mod past its roll is left out, and so is a quality over the item's limit (#182). On a unique and
  a corrupted item such a value shows, with a warning; on a sanctified item and a corrupted unique 78% to 122% of the roll is
  no problem. `TooltipItem` has the optional `maxQuality`, `qualityCap` and `classFlags` the limit is read from.
- **Breaking:** a mod the data does not have, or given another number of values than it has rolls, no longer fails the tooltip and
  `itemSkillLines` (#182): it is left out, and `problems` of the tooltip lists it. So is a mod that names a passive the
  `passives` given lack; without `passives` it still throws.

### Added

- `checkTooltip(input, data)`: whether a tooltip can be built, and what is wrong or not certain about its input, each
  with a code, where it is and its id (`TooltipProblem`, #182). `Tooltip.problems` has the same.
- `PassiveTooltipInput` and `TooltipTree`. The tree's `jewelPassives` have a tooltip too, a notable's: Undying Hate's Deep Venom (#182).
- `showProblems` of an item's, a gem's, a passive's and a quest reward's input: a placeholder for what was left out, "(!)" after what is not certain (#182). Off by default.
- `TooltipInputError`, thrown where the data lacks what a tooltip reads, with the reasons in `problems` (#182).
- A `{ text }` line, one that is no known modifier of the game, may have a `type` (`Prefix`, `Suffix`, `Unique`), a `tier` and the
  marks of a mod (`TooltipTextMod`), which the advanced view shows; a text of a unique's definition is `Unique` (#182). It is
  allowed on every item, with a warning (`unverified-mod`), and its spans are marked `Span.unrecognised`.
- `jewelInfo` gives the name of the jewel's base, `baseName` (#182).
- `SectionStyle.before` may be `'line'`, an empty line of text: before "Additional Effects From Quality" of a gem, as in the game.
- `ItemProperties.bifurcatesCrits`: whether the weapon's hits roll the critical hit chance twice (#154).

### Fixed

- A value that stands for a name shows it, with mod-extractor's `descriptions` of the same release: "Legacy of Jade", "Grants
  Lesser Molten Affinity", a Flesh Crucible's keystone, the skill of a Prism of Belief (#161, #178). Any value with a name
  is within its roll.
- The "Grants Skill" lines and the implicits are one section, no separator between them (#155, #141).
- A modifier that writes a "Grants Skill" line itself (a Conqueror's "Grants Skill: Purity of Fire") shows both lines, the
  skill's with its icon and level above the implicits too, in the tooltip and in `itemSkillLines` (#141).
- The numbers of a gem's stat lines have the line's blue, as in the game, not the white of the rows' values (#151). A range
  in them keeps its hyphen, "(8-81)".
- The critical hit chance of a weapon that "Bifurcates Critical Hits" is written twice, "9.02%, 9.02%", as in the game (#154).
- The advanced view shows the lines of a mod without values in the game's order, as the usual view does (#146).
- The advanced view writes a range in the order of the roll's ends, as the game does (#138): "12(15-10)% reduced Charm
  Charges used" for a roll of -15 to -10, not "12(10-15)%".

## [5.10.0] - 2026-12-30

### Changed

- What raises an item's mods is read by item-core (`modRaises`, `modIncrease`, `raisedValue`), which the stats of an item
  need too (#93). Every tooltip is the same.

## [5.9.0] - 2026-12-30

### Added

- `instanceData` takes the runes on the body, `buildScene`'s `tattooedRunes`, as a third argument (#169).

### Fixed

- "Increased effect of Socketed Runes", "Soul Cores" and "Augment Items" raise the socketed augments (#153): their lines,
  the bonded ones too, the item's properties, and what `augmentsFromLines` looks for. For runes and soul cores it needs
  rune-extractor's data extracted again (`effectStat`), and so does a value the game never scales to stay (`scalable`).

### Changed

- `augmentsFromLines` reads the item's mods as its tooltip does, so it throws for a mod or a kind of quality the data does
  not have (#153).

## [5.8.0] - 2026-12-29

### Added

- `buildTooltip({ kind: 'questReward', ...questPassive })` (#133): the tooltip of a quest's passive,
  its choices as numbered options (`Tooltip.options`, `TooltipOptions`, `TooltipOption`), the picked
  one lit. A reward with choices needs the text `selectOption` and tooltip-extractor's data decoded
  again. The options' art is `TooltipArt.options` (`OptionArt`), optional.
- The marks of an item with a desecrated mod (#130), as the game draws them: the green gem in the
  header (`Tooltip.symbol`), the band behind the mod's lines (`Span.band`, a span of its own
  with no text) and its tier in green in the advanced view. Their art is
  `TooltipArt.item` (`ItemArt`), optional: they show with tooltip-extractor's data decoded again.
- The band and the tier of a desecrated mod of the Genesis Tree in purple (#140).
- The dark bands of the advanced view (#137): one at the left behind a group's lines, one at the
  right behind each mod's. `Span.lines` says how many lines a band or a mark is for: a mod of
  several has one band, and its mark level with their middle. A band with an `edge` is at that end alone.
- `TOOLTIP_COLOURS.itemEdge` and `itemBreachMark`.
- `modLines({ id, values, mods, descriptions, passives }, data)` (#128): one mod's lines as an item shows
  them, outside a whole tooltip: with "Small Passive Skills in Radius also grant ..." for a radius jewel's
  mod, the words its value picks and the passive it names.
- `levelFromGlobalModifiers` of a gem's tooltip (#121): the levels a character's modifiers add, on a row
  of their own, "+3 Levels from Global Modifiers". Needs tooltip-extractor's data extracted again.
- The mask in the header of a Vaal unique (#122, `Tooltip.symbol`), by the `id` of its `origin`.
- The Vaal unique modifiers (#122) in white, together before or after the unique's own, as the item has them;
  in the advanced view each in its place among them with a red "V". `TOOLTIP_COLOURS.itemVaalMods` and `itemVaalMark`.
- `hinekorasLock` of an item (#122): the eye and the text of Hinekora's Lock, the tooltip's last section.
  `Span.imageHeight` says how tall an image is against the text. Needs tooltip-extractor's data extracted again.

### Changed

- An item's class line and "Requires" are one section where nothing stands between them (#136), as
  the game draws no separator there: the sections after them are one place nearer.

### Fixed

- "Prefix", "Suffix" and the marks at the right edge of the advanced view are `#aaaaaa`, not the
  darker grey of a row's label (#134).
- "Item Level 53" of the advanced view's class line is all in white, not its number alone (#135).
- `pickNumbers` leaves a label at a line's edge whole: "T2" came out as two labels, one over the other.
- The lines of a mod given no values are each in the game's order, not by the mod's first stat (#128):
  "+(5-9) to Armour" before "(6-13)% increased Armour", as at its values.

## [5.7.0] - 2026-12-29

### Added

- A mod that raises other mods of its item (#132, mod-extractor's `raises`) does so on the tooltip
  and in `itemProperties`: "29% increased Explicit Resistance Modifier magnitudes" shows a
  resistance rolled at 21% as 27%. Its percent adds up with a Catalyst's quality. Extract the mods
  again for it.
- `itemModIncreases(input)` (#132): by how many percent each mod of an item is raised, to turn a
  value read off an item back into its roll.
- `rolledValues(roll, shown, percent)` (#132): the rolls that show as a number at a percent, read
  in the roll's `unit`, none where no roll does.
- `examples/raised-values.json` (#132): rolls, percents and shown values, for the tests of a
  reader in any language.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Added

- `fractured`, `crafted` and `desecrated` of an item's mod (#114, `TooltipModMarks`), as the
  game shows them: a fractured mod first, a crafted one last, each in its colour, and two
  fifths of a fractured one's level in the item's level requirement, not four. `itemInstanceInput` reads them from the item.
- `jewelInfo(data, tooltips, item)` (#125): an item as the jewel of a passive tree's socket
  (tree-core's `JewelInfo`), its lines and the size of its circle worked out from its mods.
- A jewel's "Limited to: 1" and "Radius: Large" under its class (#125). They need item-extractor's
  `limit` and tooltip-extractor's `jewelRadii`.
- A unique's class line names who made it (#125): "Ezomyte Wand" on Adonia's Ego. It needs
  item-extractor's `origin`.
- `Fists of Stone`, a Martial Artist's gloves while worn, as the game shows them (#129):
  "Unmodifiable", no requirement and no flavour text, their defences by the level of the
  `character`. It needs item-extractor's `unmodifiable` and the tooltip data extracted again.
- Undying Hate's "Can be Desecrated 4 Times." and "Item becomes Unstable when Desecrated" (#125).

### Fixed

- A desecrated mod's line comes after the other mods', as in the game, not among them.
- A mod with a stat the game writes no line for shows the values it rolled (#125): Heroic
  Tragedy had always its highest ones. It needs mods extracted again.
- From Nothing has its line, with the name of its keystone (#125). As an instilled notable, it
  needs `passives`: without them an item with one throws. So does Undying Hate's line of a
  notable off the tree: give tree-core's `jewelPassives` beside the nodes.
- A Time-Lost jewel's mods say whom they give their stats, "Small Passive Skills in Radius also
  grant 2% increased Warcry Speed" (#125).

## [5.4.0] - 2026-12-27

### Added

- A gem's tooltip as the player's gem has it (#106): `quality`, its row and its bonus added
  into the skill's lines, as the game shows it; `levelFromCorruption`, "18 Levels from Gem" and
  "-1 Level from Corruption" under the level, the gem's own level read for what it requires;
  a level the skill has no data of throws; `corrupted`; `advanced`, the game's advanced view, with the bonus on its own and its range.
  A `quality` needs gem data with `qualityBonuses`, and `levelFromCorruption` tooltip data with
  its texts: extract both again.
- "Added Attack Time" in a gem's tooltip (#107). It needs tooltip data with its text.
- `twiceCorrupted` of an item and a gem (#105): "Twice Corrupted" in place of "Corrupted".
  `itemInstanceInput` reads it from the item. It needs tooltip data with its text.

### Changed

- `@poe2-toolkit/gem-extractor` is a dependency: its `quality` module, which reads no game
  files.

### Fixed

- Every mod raises an item's level requirement (#109), an implicit and a unique's too, not only
  a prefix and a suffix: Defiance of Destiny requires 56, a normal Visceral Quiver 64.
- A charm's quality adds to its increased duration (#110) instead of multiplying it.
- A flask's "less Life Recovered" counts (#113): Blood of the Warrior recovers 87, not 873. One that
  "applies its Effect constantly" recovers "every 2 Seconds" (`ItemFlaskProperties.constant`), not
  "over". It needs tooltip data with the texts: extract it again.
- A mod given no values counts by what it does not roll (#115): a Molten Shortsword's base shows
  its 18-34 fire damage. A critical hit chance's exact half goes to the even digit, 8.12% for 8.125.
- Attacks per second come from the attack's time in whole milliseconds (#116), as in the game: a
  Fanatic Bow with 12% increased Attack Speed has 1.35, not 1.34.
- The advanced view shows the tier of a mod an essence gave (#117), with the ladders extracted again.
- A skill's time as the game shows it, by the skill's types (#119): a spell's "Cast Time", "Instant" for
  one that takes none, another skill's "Use Time" (Freezing Mark), no row for a persistent one (Wind
  Dancer). It needs gem data with `skillTypes` and tooltip data with the texts: extract it again.
- A time or a chance of a gem that is an exact half of its last decimal goes to the even digit, as
  in the game (#108): a cast time of 0.125 is "0.12s".
- A support's "Category" is the game's own text, linked to its popup (#108). It needs tooltip data
  with the text: extract it again.
- No "Tier" row in a gem's tooltip (#107): poe2db shows one, the game does not. `Gem.tier` stays
  in gem-extractor's data for an app to show.
- A gem's rows are in the game's order (#107): the critical hit chance before the attack damage,
  the first stat set's attack damage among the rows, with tabs too, and none under the tab of a
  later set that has the same.
- An item's "Grants Skill" line names a skill of one fixed level without it, as in the game:
  "Grants Skill: Pinnacle of Power" on Adonia's Ego, not "Level (1-1)" (`TooltipSkillGem.minLevel`).
- A gem of one fixed level (`TooltipGem.minLevel`) has no "Level" row, as in the game, and is shown
  at that level when none is given.
- A support's "Requires: Level 65" is read from its `requirement`, as the game has it: Zarokh's Revolt
  and Innocence's Ambition have it, Seraph's Heart and 12 more lineage supports do not. Give a support
  its `requirement`, with the gems extracted again. `TooltipGem.req` is no longer read.

## [5.3.0] - 2026-12-26

### Added

- `ItemTooltipInput.qualityType` (#100): a Catalyst's kind of quality names the
  quality's line ("Quality (Mana Modifiers): +4%") and raises the values of the
  mods it is for; the advanced view shows them as rolled. `itemInstanceInput`
  reads it from `data.qualityTypes`, `instanceData` picks it.
- `TooltipMod.tagIds` and the rolls' `scalable`, which it reads.
- `ItemTooltipInput.enchants` (#98): the item's enchantments in a section of their
  own under the requirements, in the game's colour, marked "E" in the advanced
  view. An instilled notable is named from `passives` (tree-core's nodes) and its
  words carry `Span.passive`.
- `TooltipItemAugment.slots`: an augment's own slots, where the item takes one as gear
  it does not take another as (Atziri's Splendour's soul cores).
- `mirrored` ("Mirrored" under the mods) and `foil` (the game's foil frame).
  "Mirrored" is one more text of tooltip-extractor's data: extract it again.

### Fixed

- `augmentsFromLines` finds an augment that goes in no corrupted item in one that was
  corrupted after it went in.

## [5.2.0] - 2026-12-25

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.1.0] - 2026-12-23

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.0.0] - 2026-12-23

### Changed

- Every package of the toolkit now shares one version, 5.0.0, and is released
  together with the others. No API changes in this package.

## [0.12.1] - 2026-12-22

### Changed

- Depends on `@poe2-toolkit/tree-core` 4.
- README: the paper doll scene is `@poe2-toolkit/paperdoll-scene`'s.

## [0.12.0] - 2026-12-21

### Added

- `bones` in the item input, `ItemInstanceData` and `instanceData` (#86),
  mod-extractor's: the advanced view shows the tier of a desecrated mod only a
  bone's tag lets on the item (a `GenesisTree*` mod on a ring).

### Changed

- Depends on `@poe2-toolkit/item-core` 0.7 and `@poe2-toolkit/mod-extractor` 1.11: bones, spawn levels, checks of corrupted and sanctified items.
- README (#90): the data does say which header a passive node draws; an augment's
  slots on an item are item-core's `augmentSlots`.

## [0.11.3] - 2026-12-21

### Changed

- README: links to the Tooltips sheet in the Explorer (poe2-toolkit.rajtik.com).

## [0.11.2] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.6: `affixLimits`, a Bejewelled base's jewel socket, jewellery quality (#84).

## [0.11.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/item-core` 0.5 and `@poe2-toolkit/mod-extractor` 1.10: a mod's domain matched by its number (`domainId`, `modDomainId`, #83).

## [0.11.0] - 2026-12-21

### Added

- `itemSkillLines(input, data)` (#81): an item's "Grants Skill" lines on their
  own, the lines its tooltip draws, by the tooltip's rules, for an app that
  writes an item's lines outside its tooltip. `ItemSkillLinesInput` is what it
  reads of the input. The tooltip builds its section from it.

### Changed

- Depends on `@poe2-toolkit/item-core` 0.4 and `@poe2-toolkit/mod-extractor` 1.9.

## [0.10.0] - 2026-12-21

### Added

- An item's tooltip shows a "Grants Skill" line for each skill its mods grant
  (#79, mod-extractor's `Mod.grantedSkills`, `TooltipMod.grantedSkills`): Herald
  of Ash, Cast on Block, over the skill's levels, after the base's skills, each
  once; one the input's `grantedSkills` names shows as given there, and none
  for a mod that writes the line itself (a Conqueror's "Grants Skill:
  Unleash").
- `ItemTooltipInput.gems` (gem-extractor's `gems`, `TooltipSkillGem`): the
  name (its `skillName`, the skill's, else the gem's), icon and levels of a
  skill `grantedSkills` names by `gem` that neither the base nor a mod grants.
  `itemInstanceInput` turns a definition's `skill` lines (item-core's
  `UniqueModLine.skill`) into `grantedSkills`: in place of the base's skills
  where the definition has implicits of its own ("Base Implicits: false"),
  beside them where it keeps the base's; it passes `ItemInstanceData.gems` on,
  and `instanceData` picks the gems those lines name.
- `TooltipGemSkill` and `TooltipSkillGem`; `TooltipGrantedItemSkill` extends
  `TooltipGemSkill`.
- `augmentsFromLines(data, item, lines)` (#78): the augments in an item's
  sockets read back from the "(rune)" lines of its copied text, which names
  none: every way to fill its sockets whose augments' lines, summed as the
  tooltip sums them, are those lines, each where item-core's `socketProblem`
  lets it in, fewest augments first.

## [0.9.0] - 2026-12-21

### Changed

- A sanctified item's and a jewel's tooltips read two game texts tooltip data
  from tooltip-extractor 0.8 does not have (`ItemPopupSanctified`,
  `ItemDescriptionPassiveJewel`): extract `tooltips.json` again with the
  tooltip-extractor of this release, else such a tooltip throws (no client
  string), as for any text the data lacks.
- `TooltipItem.tags` is `readonly string[]`: one base fits both it and
  item-core's `CoreBase`.

### Added

- "Sanctified" on a sanctified item's tooltip (`ItemTooltipInput.sanctified`,
  #77), under the mods as "Corrupted", its keyword linked
  (`ItemPopupSanctified`, a new entry of `TOOLTIP_STRINGS`), in the colour the
  game draws it in (`fractured`'s, measured on the game's tooltip).
- Tabula Rasa's own stat leaves it no energy shield and no requirement, as the
  game shows it (#77).
- `itemInstanceInput` gives an item's `sanctified` and `itemLevel` (#77).
- `itemInstanceInput` draws an item as the row of its base's name it names
  (item-core's `ItemInstance.baseVariant`, item-extractor's `baseVariants`):
  a Shrine Sceptre's Purity of Ice, a Two-Stone Ring's own resistances. `null`
  for a row the base does not have. `instanceData` picks that row's implicits.
- A jewel's tooltip ends in how it is used, as the game shows it
  (`ItemDescriptionPassiveJewel`, a new entry of `TOOLTIP_STRINGS`), by the
  item's `itemClass` (`TooltipItem.itemClass`, optional; item-extractor's).
  A jewel shows no requirement, as the game shows it.

- `TooltipItemMod` takes a mod's `ranges` with its `values` (one `[min, max]`
  per roll, a unique's own: the advanced view shows them) and a `{ text }` line no mod of
  the data has, shown after the mods and never summed (#76).
- `itemInstanceInput` reads the uniques' definitions an app supplies
  (`ItemInstanceData.uniques`, item-core's `UniqueDefinition`): a unique from
  one has its own implicits in place of its base's, its lines' ranges and its
  text lines at its `picks`; its properties come from its mods as a rare's do.
  A unique whose picks its definition no longer offers gives `null`.
  `instanceData` picks the items' definitions as `uniques`.

## [0.8.0] - 2026-12-17

### Added

- `pickNumbers(line, { value, dash })` exported (#68): the numbers of a line
  picked out as a gem's tooltip draws them, for an app's own lines (a list of
  mods read at a glance).

## [0.7.0] - 2026-12-17

### Added

- `instanceData(data, items)` (#64): the part of the extractors' data some
  items need, the bases, uniques, augments, mods, their description blocks and
  their tier ladders that their tooltips and a paper doll of them read. Their
  tooltips come out the same. The README lists each record and the fields read,
  for an app that picks them itself.

- A runeforged item's tooltip in the runic frame of its rarity (#63): a base
  tagged `runeforged` (item-extractor's `tags`) is drawn with `RunicNormal`,
  `RunicMagic`, `RunicRare` or `RunicUnique` of `ItemFrameType`, the blue
  header the game draws, where the tooltip data has them (`RUNIC_FRAMES`).
- `TooltipData.art.pin.pin4k` and `close4k` (#63): the pin's and the cross's
  4K sprites, which tooltip-extractor gives and tooltip-react draws.
- `itemInstanceInput(data, item)` (#63): the item input of an item as
  `@poe2-toolkit/item-core` holds it (`ItemInstance`): its base, a unique by
  its base, its rarity, quality, corruption, implicits at their rolls,
  explicits and the augments in its sockets with their slots. Depends on
  `@poe2-toolkit/item-core` ^0.1.0.

## [0.6.0] - 2026-12-16

### Added

- Item tooltips (#40): `buildTooltip({ kind: 'item', name, item, mods,
  descriptions?, rarity?, title?, flavourText?, quality?, corrupted?, character?,
  implicits?, explicits?, augments?, augmentSlots? })` lays out an item's
  tooltip as the game does (checked against its tooltips): the rarity's frame
  (`RARITY_FRAMES`), a rare's or a unique's name over its base in the two-line
  header (`Tooltip.subtitle`), a magic item named from its affixes; the class
  line, the quality and the properties; the requirements, a number above the
  character's in red; the socketed augments' lines; the implicits;
  the explicits; "Corrupted"; a unique's flavour text. Rolled mods are summed
  by stat and written through mod-extractor's stat descriptions, a mod without
  values shows its range. The inputs are `ItemTooltipInput`, `TooltipItem`
  (item-extractor's `Item` fits it), `TooltipMod` (mod-extractor's `Mod` fits
  it), `TooltipItemMod`, `TooltipItemAugment` and `TooltipRarity`.
- `itemProperties(input)`: an item's damage, critical hit chance, attack rate,
  reload time, block, defences, spirit and requirements, with its local mods,
  its socketed augments' stats and its quality applied as Path of Building
  applies them, each marked where they change it (`ItemProperties`, `ItemValue`,
  `ItemDamage`, `ItemElement`, `ItemPropertiesInput`).
- `TOOLTIP_STRINGS`: the game texts an item's tooltip reads (`itemQuality`,
  `physicalDamage`, `fireDamage`, `coldDamage`, `lightningDamage`,
  `chaosDamage`, `damageRange`, `weaponCritChance`, `attacksPerSecond`,
  `reloadTime`, `blockChance`, `armour`, `evasion`, `energyShield`, `ward`,
  `spiritValue`, `percentage`, `strength`, `dexterity`, `intelligence`,
  `corrupted`).
- `TooltipAugment.effectStats` and `bondedStats`: what an item applies of a
  socketed augment, as rune-extractor gives them.
- A flask's and a charm's rows (#54): "Recovers 2164 Life over 3 Seconds",
  "Lasts 4 Seconds", "Consumes 10 of 93 Charges on use", "Currently has 93
  Charges" (`charges`) and a charm's effect, the line on how it is used at the
  foot, checked against the game's tooltips,
  from `TooltipItem.flask` (`TooltipFlask`), with the local flask and charm
  mods and the quality applied as Path of Building applies them
  (`ItemProperties.flask`, `ItemFlaskProperties`). `TOOLTIP_STRINGS` adds
  their texts.
- An item's "Grants Skill" line (#50): the skill its base grants
  (`TooltipItem.grantedSkills`, `TooltipGrantedItemSkill`) with its icon, in a
  section of its own after the socketed augments, over the gem's levels, a
  shield's, a sword's, a spear's skill of its implicits without a level
  (`source: 'implicit'`; none for a one hand sword's off hand Parry, as in
  the game), or
  the skills the input's `grantedSkills` (`TooltipItemGrantedSkill`) gives in
  place of the base's: an item's level, "(Max Level 17)", one of a base's
  several, a unique's own by name. The skill's words link its gem
  (`Span.gem`, `GemLink`: its key and the level given), whose tooltip the
  game shows on them. `TOOLTIP_STRINGS.grantedSkill`,
  `grantedSkillNoLevel` and `grantedSkillMaxLevel`.
- `clientString` reads a doubled brace of the game's text as one
  (`<underline>{{Level {1} {0}}}`).
- An item's socketed augments are written as the game writes them: without
  their slot, the stats of all of them summed by stat through the stat
  descriptions, the bonded ones after "Bonded:". `descriptions` takes several
  sets (`[mods, runes]`).
- `TOOLTIP_COLOURS.item*`: the colours of an item's parts.
- Depends on `@poe2-toolkit/ggpk` for its browser-safe stat renderer
  (`@poe2-toolkit/ggpk/stat-descriptions`).
- A mod given no values shows its range in the game's order among the rolled
  lines (the description file's), not after them: a base's "Has (1-3) Charm
  Slots" before its "(20-30)% increased Stun Threshold", as the game lists
  them. A range the descriptions do not know comes last.
- Without `augmentSlots`, a socketed augment's lines show with their slot and
  only a line that names no slot applies to the properties: nothing says
  which of a rune's weapon and armour lines the item takes, and the game's
  data ties "Martial Weapon", "Armour" and "All Equipment" to no item class.
- The level requirement counts a prefix's and a suffix's level only, as Path
  of Building does: a base's implicit and a unique's mod do not raise it
  (Pearlescent Amulet requires level 8, not 30).
- A mod with a stat the descriptions do not know shows its own line, its
  range, rather than losing that stat without a word.
- The advanced item view (Alt, #52): `advanced: true` of the item input
  shows the class line with the item level (`itemLevel`), each mod on its own
  as `value(min-max)`, in groups (implicits; prefixes, suffixes, a unique's
  mods) with the game's "Implicit", "Prefix", "Suffix" or "Unique" at the left
  edge and each mod's mark at the right: "I", "U", or its tier as the game
  counts it ("T1", through mod-extractor's `gameTier`). `Span.edge` places a
  label at a line's edge. `TooltipItem.tags`, the input's `modLadders`
  (`TooltipModRung`, mod-extractor's `ladders`), and `TooltipMod.domain`,
  `group`, `tier` and `spawnWeights`, what the tier reads. `TOOLTIP_STRINGS.itemLevel`, `prefix`, `suffix`, `implicit` and
  `unique`. Depends on `@poe2-toolkit/mod-extractor` now, its browser-safe
  `rolls` subpath only.

### Changed

- Depends on `@poe2-toolkit/ggpk` ^1.11.0
  (`@poe2-toolkit/ggpk/stat-descriptions`: `renderRolled`, `statOrder`) and
  `@poe2-toolkit/mod-extractor` ^1.4.0 (`@poe2-toolkit/mod-extractor/rolls`).

## [0.5.2] - 2026-12-16

### Fixed

- README: `Tooltip` lists `border` and `panels`, `Span` lists `image`, as the
  types have them. React is named as one view among others.

## [0.5.1] - 2026-12-15

### Changed

- README: the node example takes the node's id from the caller instead of a
  fixed id that the 1.0 tree no longer has, and handles an id the tree lacks.

## [0.5.0] - 2026-12-15

### Added

- A support gem's "Support Requirements: +5 Int" row (#42), after the level it
  requires: `TooltipGem.supportRequirement` (gem-extractor's
  `supportRequirement`) and the label `TOOLTIP_STRINGS.supportRequirements`
  (`ClientStrings.SupportGemRequirementsLabel`). The gem input takes
  `supportBrackets`, the number the game prints in brackets after each
  attribute (the points every socketed support takes, this one included),
  which belongs to the character and is printed as given; gem-extractor's
  `supportBrackets` computes it. Gem or tooltip data from before it shows no
  row.
- A support gem's "Requires: Level 65" row (#45), from the gem's own level:
  `TooltipGem.req` (gem-extractor's `req.level`), shown on a support with no
  tier and a level above 1, as the game does. A support no longer reads its
  level curve, which holds 1 throughout.

## [0.4.0] - 2026-12-15

### Added

- A support gem's skill boxes, as the game's tooltip shows them since
  1.0.0.4.3 (#44): the gem input takes `supportPanel` (the player's skills split
  by gem-extractor's `supportPanel`), and the tooltip gets `panels`, one
  `TooltipPanel` per non-empty list ("Supportable Skills", "Unsupportable
  Skills"). New `TOOLTIP_STRINGS.supportable` and `unsupportable`
  (`ClientStrings`), `TOOLTIP_COLOURS.panelTitle` and `panelSkill`. Types
  `TooltipPanel`, `TooltipPanelRow`, `TooltipSupportPanel`, `TooltipSupportRow`.
  Both boxes are drawn, an empty one too, as the game does; each carries its art
  (`TooltipPanel.art`) from the new optional `GemArt.supportBox`
  (`SupportBoxArt`).
- `Tooltip.border`: the frame round a gem's tooltip, from the new optional
  `GemArt.border`. Tooltip data from before either has neither, and the
  tooltip is built without them.
- `hasClientString`: whether tooltip data has a game text. A support's boxes
  are left out, not thrown on, with tooltip data from before their titles.

## [0.3.0] - 2026-12-15

### Added

- `TooltipData.frames` and `ItemFrame`: the item tooltip frames from
  `ItemFrameType` (header art for a one-line and a two-line title, separator,
  colour), as tooltip-extractor gives them (#43).
- Augment tooltips (#43): `buildTooltip({ kind: 'augment', name, augment,
  socketed? })` lays out a rune's, soul core's or idol's tooltip as the game
  does, in the currency frame: stack size, type and limit, the level it
  requires, "Socket-bound", the effects, the flavour text and the description
  (the game's generic one for a currency augment without its own). `socketed`
  drops the stack size and the description, as the game does in a socket, and
  `socketed: { slots }` (`AugmentSocket`) keeps only the lines for the item's
  slots, as the game shows a socketed augment;
  `bonded` adds the bonded effects under the effects, each after the game's
  "Bonded:" label, for a planner's list to pick from. The input is
  `TooltipAugment`, which rune-extractor's `Rune` fits; an entry of an older
  rune-extractor throws saying so.
- `TOOLTIP_STRINGS.stackSize`, `limitedTo`, `augmentDescription`,
  `socketBound` and `bonded`: the game texts an augment's tooltip reads.
- `TOOLTIP_COLOURS.augment*`: the colours of an augment's parts, measured from
  the game and matched to its markup colours.
- `Tooltip.frame` can be `'item'`: an item's header art, from `frames`.
- `markupInline`: a text in one colour as one line, its lines joined.

## [0.2.0] - 2026-12-14

### Added

- A gem's tooltip (#40): `buildTooltip({ kind: 'gem', gem, scaling, requirement, level? })`,
  over the gem's level range or at one level, laid out as the game lays it out.
  The labels and value templates are the game's `ClientStrings`
  (`TOOLTIP_STRINGS`, `clientString`); the colours are in `TOOLTIP_COLOURS`.
- `Tooltip` gains optional fields a gem's tooltip fills: `banner`, `subtitle`,
  `icon`, `background`, `separator`, `sectionStyles` (alignment, the stat line
  band, the break before a section), and `tabs` with `tabsAt` for the skills
  and stat sets the game shows one at a time. A span's text may hold a line
  break. A node's and a keyword's tooltip are unchanged.
- `TooltipData.strings`, `TooltipData.images` and `TooltipArt.gem`, from
  tooltip-extractor; `Tooltip.tabArt`, the game's art of a gem's tabs.
- `markupLines` reads an inline image (`<<support_context_spell>>`) into a run
  with its sprite (`Span.image`) where it used to leave it out.
- Types for the gem input (`TooltipGem`, `TooltipGemScaling`,
  `TooltipGemRequirement`, ...) and `TooltipTab`, `SectionStyle`, `GemArt`.

## [0.1.2] - 2026-12-14

### Fixed

- A keyword, colour or tag named like a property of a plain object
  (`constructor`, `toString`) is no longer found on the object's prototype:
  `buildTooltip({ kind: 'keyword', id: 'constructor' })` throws "no keyword
  popup" instead of crashing, and `[toString]` in a text reads as plain text.

## [0.1.1] - 2026-12-14

### Changed

- No change to the code. The first release through the Release workflow, which
  validates the package's npm trusted publishing.

## [0.1.0] - 2026-12-14

### Added

- `buildTooltip(input, data)`: the tooltip of a passive tree node or a keyword
  popup, ready to draw (#40). The title and the stat lines with their keyword
  links, the flavour text, the items that anoint the node, each run of text in the game's colour, the header art of
  the node's kind. A linked word carries the
  key of its popup, which the same call builds. A node is a `TreeNode` or only
  the fields the tooltip reads (`TooltipNode`), for a node known outside the tree.
- `markupLines`: reads the game's text markup (`[Key|Shown]`, `<tag>{...}`,
  `<rgb(...)>{...}`) into lines of styled spans.
- `NODE_FRAMES` and `TOOLTIP_COLOURS`: the header each node kind draws and the
  colour of each part.
