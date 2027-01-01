# poe2-toolkit EXPLORER

A reference viewer for what the toolkit produces, raw: each object at every stage
it passes through, with the code that gets it. It reads like technical
documentation, not a game portal. Private, never published to npm.

Live at **[poe2-toolkit.rajtik.com](https://poe2-toolkit.rajtik.com)**.

<p align="center">
  <a href="https://poe2-toolkit.rajtik.com">
    <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tree-react-v6.0.0/explorer-demo.gif" alt="poe2-toolkit Explorer: the overview, the passive tree, an item rolled rare, the paper doll and the skills window, with the data behind each" width="720">
  </a>
</p>

The plan and the decisions behind it are in
[issue #13](https://github.com/rajtik76/poe2-toolkit/issues/13).

The one rule: the app does no transformation of game data of its own. Filtering,
sorting, search and rendering are fine; anything else it needs is a gap in the
toolkit and goes there as an issue, if a real app (exile2exile) works around the
same gap in its own code.

## Run it

```sh
npm run build                            # once, for the extractors
npm run data -w @poe2-toolkit/explorer   # writes public/data/tree/, gems/, tooltips/, runes/, items/, mods/, paperdoll/ and skillpanel/ (gitignored)
npm run dev -w @poe2-toolkit/explorer
```

`npm run data` reuses the decoded tables and the bundle cache in `.ggpk-extract/`
(`POE2_GGPK_EXTRACT` overrides the path). On a fresh machine run
`node scripts/golden-fixtures/setup.mjs` from the repo root first.

The toolkit packages resolve from their `src/`, so a library change shows here
at once, without a build or a release.

Other scripts, all with `-w @poe2-toolkit/explorer`:

| Script | What it does |
| --- | --- |
| `npm run build` | Typecheck, then a static build into `dist/` (the data in `public/` is copied along). |
| `npm run preview` | Serve that build locally. |
| `npm test` | Unit and component tests (Vitest, jsdom). They need no game data. |
| `npm run typecheck` | `tsc --noEmit`. |

The site is static: no backend, no database. It is served from
`https://poe2-toolkit.rajtik.com/`.

## Deploy

`Dockerfile` builds the whole thing from the repo root: it installs the
workspace, builds the packages, extracts what the sheets show (the passive tree,
gems, tooltips, augments, items, mods, the paper doll and the skills window) for the patch that is live at that moment from
GGG's CDN, builds the site and serves it with
nginx (`nginx.conf`). Nothing from the game is in the repo or the image source.

```sh
docker build -f apps/explorer/Dockerfile .
```

The image copies the app's own files in after the extract, so a push that
changes only the app reuses the extracted data from the layer cache and builds
in seconds. A change to the packages or the extract scripts extracts again, from game
files kept in a build cache. The extract runs the tree and the gems side by
side, in two processes.

It runs on a self-hosted Coolify server. A push to `main` rebuilds it. A new
game patch does too: a cron job on that server compares the live patch with the
deployed `data/tree/meta.json` every 15 minutes and, when they differ, has Coolify
deploy once without the build cache. `.github/workflows/explorer-patch.yml` does the
same as a fallback, a few times a day, as often as GitHub runs its schedule. A failed build
leaves the last good site up and is not retried until the next push or patch.

## What the site measures

The live site counts its use with [Umami](https://umami.is), self-hosted and without cookies
(`src/shell/usage.ts`, the script in `index.html`):

- which sheet was opened, each under an address of its own (`/overview`, `/tree`, `/items`);
- an event `time` on leaving a sheet: how long it was on screen, in a band (`0-10 s`, `10-30 s`, `30 s-2 min`,
  `over 2 min`). A phone that ends the browser in the background sends none;
- an event `tab` for a tab opened in the detail panel: `code`, `docs`, or the stage the Data tab shows.

With them goes what Umami reads of every visit: the browser, the language, the size of the screen, the country and the
site the visitor came from. What was searched or picked is never sent: the query of the address is left out. The script
runs on `poe2-toolkit.rajtik.com` alone (`data-domains`), so a local run or a copy of the site elsewhere sends nothing.

## Screens

The menu on the left has the search box, which opens the search sheet, the
sheets in three groups (Character, Database, Display), a card that leads to
exile2exile, and the patch. It hides to a narrow strip. In a window too tight for it beside
the panels it opens over the sheet, and on a narrow screen it is a bar on top; both start closed on every page. There the bar has the sheet's name, which opens the choice of
another, and the overview starts with a tile for every sheet. A narrow screen shows one part of a sheet at a time,
the whole height of it: List, View and Detail are switched at the foot, and a pick in the list
opens the view. A database opens on its list, where its search is. Nothing there scrolls inside something else that scrolls.

A sheet has its address: `?sheet=classes`. The tree has `?sheet=tree`, and a
link with a passive alone (`?node=52`) opens it too. Every sheet shares one layout
(`SheetScreen`): the bar on top with the sheet's controls, then a list, the
drawing and the detail panel, and under the drawing a strip that says what players
do with it in exile2exile, with a link there (`src/shell/exile.ts`), where that app uses it. A list's filters open from one button, the ones on kept under the search,
each with a cross. The list and
the detail resize by the grip on their edge (drag, or the arrow keys) and hide; the bar
then has a button that shows them. The browser remembers the menu, the panels and their
widths (`useStored`), as every sheet loads the page anew.

The detail panel has three tabs on every sheet: Data, with the picked object at
each stage under tabs of its own; Code, the calls that produce it; and Docs, a few
sentences on how the toolkit gets it, linked to the section of the package's
README (and DATA.md) and to the source file. The open tab stays as you pick
another object. Each sheet loads only its own data: the tree sheets
`data/tree/`, the gems sheet `data/gems/`, the items and the mods sheets
`data/items/` and `data/mods/`, the augments sheet `data/runes/` (with the
items, for where they go), the paper doll `data/paperdoll/` with the items and
the augments, the skills `data/skillpanel/` with the gems; the search sheet the tree, the gems,
the items, the mods, the augments and the tooltips. The overview reads the patch alone.

1. **Overview.** The page the site opens on (`src/shell/OverviewScreen.tsx`):
   [exile2exile](https://poe2.rajtik.com), the app the toolkit runs in, then every
   sheet of data with its packages and what that app uses it for. The app's picture
   is its own `og-image.png`, loaded from its site, so it changes with it.
2. **Passive tree.** One node at its three stages: the extractor's
   `ExportNode`, the `TreeNode` after `normalizeGggTree` (both with the skill the
   node grants, `grantedSkill`), and the `PlacedNode`
   from `buildScene`, plus a Code tab with the calls that produce each.
   - Left, the parts list: search by name, stat text or id, filter by node
     kind, every node in a virtualised list with a sticky Name / Id header. The quests' passives are in it too, a kind of their own.
   - Middle, `TreeView`: search hits and the picked node get a ring (a mastery, which
     takes none, its lit pattern); picking
     from the list pans to the node.
   - Right, the detail panel: the node's kind and id, its tooltip as
     `tooltip-react` draws it (with a link to the Tooltips sheet; its plain
     stat lines until the tooltip data loads), the stage tabs, the code and the
     docs.
   - A picked jewel socket takes a sample jewel (`src/tree/sampleJewels.ts`), of those
     `jewelSocketProblem` lets in (the Lich's Crystalline Phylactery a Ruby alone): its
     circle shows on the tree, with rings around the nodes inside while the socket
     is picked (`activeJewel`) or hovered, its `PlacedJewelRadius` on the Scene tab and `jewelRadius` in the
     code.
   - A picked attribute node takes one of its options (`attributeOptions`, `chooseAttribute`): Strength,
     Dexterity or Intelligence, and with the Pathfinder picked also Damage, Defences and Cost Efficiency, which
     Traveller's Wisdom opens. The tree and the tooltip then show it.
   - Over the tree, the hovered node's tooltip beside the pointer, as an app
     shows it. Holding Alt (Option) keeps it still so the pointer can reach its
     keyword popups and its pin; pinned, it stays until its cross or Escape
     closes it. A touch screen gets none, since a tap never reports leaving the
     node: the panel shows the tapped node's tooltip.
   - The top bar switches class, ascendancy (both from tree-extractor's
     `classes.json`), art or vector render, and node ids. The picked node is in
     the URL (`?sheet=tree&node=52`), so it can be linked.
   - The passives quests grant are on the ring around the ascendancy, hovered and
     picked as nodes are. The panel of one says whether the build has it and with
     which choice (`toggleQuestReward`), which the tree then draws, and shows the
     reward at each stage: `QuestReward`, `QuestPassive`, `PlacedQuestReward`.
   - With nothing picked, and on a node's Core tab with that node taken, what the build gives by stat id (`treeStats`), each total
     opened to the passives and the quest rewards it is made of, and the attributes of its class with
     them, with the stats that change those and are not counted (paperdoll-core's `characterAttributes`, `notApplied`), and the resistances it gives (`characterResistances`).
   - With nothing picked, the detail panel lists all of them (`questRewards`), with
     the code that takes what a Path of Building export lists, and the notables Undying Hate puts
     in place of the tree's (`jewelPassives`).
3. **Atlas tree.** The passive tree of the Atlas, one of its seven trees at a time (`buildAtlasScene`), switched by
   the game's own buttons at the drawing's edge, on a narrow screen in a row under it. Its address is
   `?sheet=atlas&tree=Abyss&node=35469`.
   - A click allocates the path to a node or gives it back (`toggleAtlasNode`), as in the game; under the pointer the
     tree shows what the click would do (`atlasOutcome`), beside the node's tooltip. The bar counts the points of the
     tree shown (`atlasPoints`) and clears all seven.
   - Left, the same parts list as the passive tree's, of the tree shown.
   - An allocated node with a choice has the number of its option, and the lines are the game's art.
   - Right, the picked node at its stages (`AtlasNode`, `TreeNode`, `PlacedNode`), its tooltip with all its options, a
     switch that allocates it and, once allocated, its option (`chooseAtlasOption`), and what the game's data says it
     requires. With nothing picked, the tree itself: its entry in `atlasTrees`, the points of every tree, its background
     and counter (`scene.atlas`) and their art. What all the trees give by stat id is on the Core tab.
   - exile2exile has no Atlas tree yet, so no strip leads there.
4. **Classes and the hub.** How the centre of the tree is put together and
   where each class starts.
   - Left, the hub, then every class with its ascendancies, from
     `classes.json`.
   - Middle, the hub alone as a still picture: the class portrait in its frame,
     the gold ring turned onto the picked class, and the picked ascendancy's
     disc moved into the hub, its nodes as plain placeholders. Vector render
     shows the frame the scene describes (`centre.rim`).
   - Right, the hub (`classes.json`, `CentreArt`, `scene.centre`), a class
     (`ExportClass` with the game's number of it, `integerId`, `ClassDef`, its
     `ClassAnchor`) or an ascendancy (its
     export, `AscendancyDef`, its nodes that grant a skill by `ascendancySkills`,
     where its disc lands), each with the images
     `hubArt` names. The pick is in the URL (`?sheet=classes&class=0&ascendancy=Lich`).
5. **Paper doll.** The equipment panel with an example character's items, as
   the game draws it: `paperdoll-extractor`'s panel, `item-core`'s items placed
   by `paperdoll-scene`'s `buildScene`, drawn by `paperdoll-react`'s
   `PaperdollView`.
   - Left, under Options, what the character has of what only some have (a third weapon
     set, a third ring, one more charm slot, the runes on the body, whose button on
     the doll opens their panel over it) and the passives that let an off hand beside a
     two-handed weapon (Giant's Blood, Lord of the Wilds, Instruments of Power,
     Arcane Archery): `buildScene`'s options. Six charm slots and four limb slots
     shown on request, as a planner does, the closed ones locked (`options.slots`
     beside `shownSlots`). A button rolls the example's mods
     again. Every slot with what it holds, empty or locked (a charm slot past
     those the character has), and the example's items the scene does not draw
     (`unshown`: a slot the character has not, or none the panel has).
   - Middle, the doll, filling the stage: the wheel zooms it about the
     pointer (the tooltip with it, as in the game), a held pointer drags it, a
     double click fills the stage again. Each item's art in its slot, its runes
     in their sockets (each its socket art, `socketArtShown`: what the game
     shows, its kind's where no table names its own), its jewels in its jewel
     sockets (`jewelSockets`: the example's Tabula Rasa with a Ruby, an
     Emerald, a Sapphire and a Diamond in its six, made by `newUnique` from the
     sheet's own definition of it, as an app supplies one, since the game's
     data has no unique's base or sockets; a jewel's tooltip on it, alone,
     as an augment's; its gloves with the jewel socket
     Cadigan's Epiphany made), the other weapon sets'
     items in the small slots, the charm slots past the belt's roll locked; the
     panel's tabs pick the weapon set. A two-handed weapon's ghost, dimmed, in
     its empty off hand (`ghost`); why a slot draws no item given for it, over
     the slot (`problem`, drawn through `slotOverlay`); the slot picked
     outlined (`highlighted`). An item's tooltip shows beside it
     (tooltip-core's `itemInstanceInput`; a skill icon from the bundle that packs
     it, the gems loaded once a unique of the example names a skill in its
     definition), a socketed rune's beside its
     socket, shown as socketed in that item; while Alt is held, an item's and a
     jewel's turn to the advanced view; a click picks either, or an empty
     slot. The
     example's items are of the highest rarity their bases take, their mods
     rolled by mod-core's `rollMods`, with the runes where the game's rules
     let them in (`withAugments`), a belt that rolled two charm slots, one Transcendent arm.
   - Right, before a pick, a tour of the tabs and the panel's images; then the
     slot's tabs: Extractor (the slot in `paperdoll.json`, the item's entry in
     `items.json`, a rune's in `runes.json`, each with its images), Core (the
     scene's slot or socket, the `ItemInstance` and the tooltip), React (what
     `PaperdollView` is handed), the code and the docs. The pick is in the URL (`?sheet=paperdoll&slot=BodyArmour1&socket=1&set=3&sets=3&ring3=1&charm=1&tattoos=1&rules=giantsBlood&show=charms,limbs`).
   - What everything worn gives by stat id (paperdoll-core's `equipmentStats`), each total opened to the slot and
     what of its item gives it: with no slot picked the whole doll's, of the weapon set shown, else the slot's on its Core tab. With
     no slot picked, the resistances of it too (`characterResistances`), without an area's penalty.
6. **Skills window.** The skills window with an example character's skills, as the game
   draws it: `skillpanel-extractor`'s window, `gem-core`'s skills placed by
   `skillpanel-scene`'s `buildScene`, drawn by `skillpanel-react`'s
   `SkillPanelView`.
   - Left, the slots, each with its skill, what gives it and how many of its sockets
     hold a support. While a support socket is picked, every support that goes in it
     (`characterSupportProblem`), and for a meta gem's the skill gems it takes: a click puts it there (`socketSupport`), another
     empties the socket (`unsocketSupport`).
   - Middle, the window, filling the stage, its rows scrolled by the wheel: skills
     of an ascendancy (one with three levels from global modifiers, its number in blue), of a sceptre and gems of the character's own, a minion skill
     with a command, a meta gem with a skill in it, a row collapsed, two free slots. The rows' buttons expand and
     collapse them, the plus and the minus change the minions. A support is dragged
     to another socket (`moveProblem`, `moveSupport`), a skill by its own socket to
     another slot with its supports (`skillMoveProblem`, `moveSkill`), or into a meta
     gem's socket and out of it (`socketedSkillProblem`, `swapSocketedSkill`): what
     takes it is marked, what does not says why. A skill's and a support's tooltip shows
     beside it. The stat boxes are empty: the game shows its damage numbers there,
     which the toolkit does not compute.
   - Right, before a pick, a tour of the tabs, the support gem capacity and
     the window's images; then the slot's tabs: Extractor (the gem in
     `gems.json`, then the row in `skillpanel.json`, each with its images),
     Core (the `SkillInstance`, for a granted skill its level and sockets by
     `grantedSkillLevel` and `grantedSocketCount`, the capacity), Scene (the row, or the socket
     picked), React, Code and Docs. The pick is in the URL
     (`?sheet=skills&skill=3&socket=0`).
7. **Items.** An item database: every base and unique of `item-extractor`,
   with the mods of `mod-extractor` and the tooltip of `tooltip-core`.
   - Left, the list with its icons: search by name, id (a unique's is its name in
     the game's data: Kingsguard finds The Biting Gale)
     or class, gear only (what
     item-extractor gives a `gearCategory`; on at first), a slot (Helmet, Body
     Armour, Ring, ..., in the uniques' stash vocabulary, so a base and a
     unique of a slot meet) and the rarity (normal for a base, unique).
   - Middle, every listed item by its icon; a pick shows its art beside its
     tooltip as `TooltipView` draws it, with what the item is made of above it: a base of
     gear can be made magic or rare as item-extractor's `rarities` allow (a
     flask or a charm magic only), its item level set, the advanced view (Alt,
     and while Alt is held) and the most quality it takes (`maxQuality`: 20%,
     a ring's and an amulet's too; no chip on a belt), and where the tooltip has `problems`, a chip that shows
     them in it (`showProblems`, `problems=1`): Grasp of Undeath's Mana Drain gets its "(!)",
     as no data links the skill to the wand; on a ring, an amulet or a
     jewel with quality, the Catalyst it is from (item-extractor's
     `quality-types.json`), which raises the mods of its kind; a mod a corruption
     puts on the base (`enchantmentKind` and `canCorrupt`), a second corruption where
     its `canBeTwiceCorrupted` lets it, each mod marked fractured, crafted or desecrated
     where item-core's `assembleItem` lets it be (`mod=IncreasedMana1:11:fractured`; a second crafted one with
     Astrid's Creativity in a socket; a desecrated one gives the tooltip the game's green gem, band and tier, one of the Genesis Tree a purple band and tier), an instilled
     notable where `canBeInstilled` lets it (named from the tree, loaded for such an item), a mirrored copy, one
     under Hinekora's Lock (`lock=1`), a foil unique, and on a Vaal unique the explorer defines (Soul Tether, Atziri's Splendour) up to two of its own
     modifiers replaced by Vaal ones (`vaal=UniqueIntelligence11:UniqueMutatedVaalEnergyShieldRecoveryRate`), where `assembleItem` lets them be:
     every such modifier is offered, once on an item, as the data does not say which goes on which unique; an augment only the replaced
     modifier let in goes with it. Its sockets, as many as the base
     rolls (`item-core`'s `newItem`), each take an augment from the ones
     `socketProblem` lets in (the augment's slots against the base's class and
     flags, a unique, jewellery, its limit; one in an item then corrupted stays); the tooltip shows them as
     `socketedAugments` gives them. Cadigan's Epiphany in gloves destroys
     their sockets to make a jewel socket, as `socket` does it
     (`socketsDestroyedBy`, a chip takes it out again); a Bejewelled base
     (Twilight Longsword) comes with a jewel socket beside its one augment
     socket (item-extractor's `jewelSockets`); each jewel socket
     takes a rare jewel of a base `jewelProblem` lets in. A jewel's Item tab has it as a
     socket of the passive tree holds it too (tooltip-core's `jewelInfo`). Under the tooltip of an item with sockets, the
     "(rune)" lines of its copied text (Ctrl+C), which names no augment, are read back by tooltip-core's
     `augmentsFromLines`: every way to fill its sockets that makes them, each a chip that puts those
     augments in. On a magic or rare item, a prefix or a suffix is picked from
     those `addableMods` offers by the game's rules (a slot left, as many as
     `item-core`'s `affixLimits` gives: a Dusk Amulet's one prefix more, Serle's Triumph's one suffix more, a rare jewel's 2 + 2, rolling on
     the base, no family taken, the item level; a mod only an essence puts on
     the base too, marked "essence", from the essences' sources,
     `essenceSources`, and one the Genesis Tree grows a ring, an amulet or a belt
     with, marked "genesis tree", `genesisTreeSources`, and one a Liquid Emotion puts
     on a jewel, marked "liquid emotion", `liquidEmotionSources`, and on Fists of Stone those
     a Martial Artist's gloves turn into, marked "way of the stonefist", `stonefistSources`; on a rare item, a desecrated mod its spawn weights let
     on, one at a time, marked "desecrated", by the bones of `mods/bones.json`
     (`canDesecrate`: an Altered Collarbone's Genesis tree mods on jewellery); the tags it rolls on are `item-core`'s
     `itemTags`, a warping rune in its sockets adding one: Medved's Tending
     lets a body armour's Soul mods on), and a mod a Bloodmark becomes, marked "bloodforged"
     (`canBloodforge`), one at a time and put on fractured, each with the tier
     `gameTier` gives, starting at the top of its range; each roll's value is
     set by hand, a mod taken off, or the slots left rolled at random by
     `rollWeight`, as the game rolls (a full item rolled again from no mods).
     A rare made magic, or an item level lowered (once set: Enter, or the
     field left), keeps only the mods that still go on, each in turn. The item
     is put together by `item-core`'s `assembleItem` from the pick's parts,
     each checked by the game's rules; a link that makes no item the game can
     have (a mod or a rune that does not go there, typed in by hand) shows the
     base as it drops and every problem `ItemPartsError` lists.
     Of several bases of one name (`baseVariants`: Two-Stone Ring's pairs of
     resistances, Shrine Sceptre's Purities) the Base select picks one, each told
     by its skills and implicits, and by the end of its id where two have the same. The link has the item's id.
     A skill the item grants opens its gem's tooltip on hover, from
     gem-extractor's data, which loads for such an item only. A unique shows what the game's data has:
     its mods are the server's. A unique the explorer defines (`src/data/sampleUniques.ts`: Tabula
     Rasa, Safrin's Resolve, Atziri's Splendour, Grand Spectrum, Guiding Palm, Palm of the Dreamer, The Coming Calamity,
     Grasp of Undeath, Greymake, taken from Path of Building, as an app
     supplies definitions to `item-core`; those `checkUniqueDefinitions` finds a problem in are left
     out) is made by `newUnique` on its base, its mods at the top of their ranges, its sockets and
     jewel sockets: its choices pick its options (Grand Spectrum's jewel, Atziri's Splendour's slot
     and defence; its art the variant an option picks, `uniqueVariant`; its base, Guiding Palm's
     Purity), its tooltip shows its properties computed from its mods, its own ranges and text
     lines (Greymake's "Has 4 Augment Sockets", no modifier of the data, with a "(?)"), a "Grants Skill" line for each skill its mods grant (mod-extractor's `grantedSkills`: The Coming
     Calamity's three Heralds, Grasp of Undeath's Raise Husk, their icons from mod-extractor's) and for each skill
     its definition names that no mod gives (a `skill` line: Grasp of Undeath's Mana Drain, in place of its base's
     Galvanic Field, named and drawn from gem-extractor's gems once they load); its Code tab takes
     those lines on their own too (`itemSkillLines`), for a text of the item outside the tooltip. Under it, whether the unique stash tab shows
     its empty slot, in Standard and the league (`showIfEmpty`), and the art of
     each of its variants where it has more than one (`variants`: Grand
     Spectrum's Ruby, Emerald and Sapphire).
   - Right, before a pick, a tour of the tabs; then the item's slot, sockets,
     size and quality (`inventoryType`, `maxSockets`, `width` and `height`,
     `maxQuality`), and the most sockets and quality it can have by every route
     the game has (`socketCap`, `qualityCap`: "1 socket, 3 at most") under its
     name, how many of a unique jewel count on the passive tree (`limit`), its id, and its tabs: Item (its entry in `items.json`, its icons and
     `item-core`'s `ItemInstance` for the pick), Mods
     (the mods it names and has), Tooltip (`buildTooltip`'s output and its
     input, the ladders counted), Stats (what the item gives by stat id, `item-core`'s `itemStats` and `statTotals`,
     each total opened to the mods, the augments and the jewels it is made of), the code and the docs. The pick is in the URL
     (`?sheet=items&item=Withered%20Wand&rarity=rare&mod=IncreasedMana1:11&ilvl=78&alt=1`,
     the jewels as `&jewel=Ruby`, a unique's options as `&pick=jewel:emerald`). A defined unique's
     Item tab shows its definition, its Code tab the definition and the calls.
8. **Mods.** Every mod mod-extractor reads, with its lines, the way back from
   them to its raw values, and its weight and tier on a base.
   - Left, the search (a name, a key or a line its row shows), the domains (Item,
     Flask, Monster, ...), the generation types (Prefix, Suffix, Unique,
     Corrupted, ...) and the tags (Life, Fire, Attack, ...), each in a
     dropdown of checkboxes, then every mod they
     keep, by name with its key, the picked one marked.
   - Middle, every mod the filters keep: its name (its key where it has
     none), its generation type and key, its tags as the game names them
     (mod-extractor's `tags`), whom in a jewel's radius it gives its stats to
     (`radiusPassives`), its lines as an item shows them over their
     range (tooltip-core's `modLines`), in the game's text (tooltip-react's `TooltipText`: the font, the
     mods' colour, a keyword underlined with its popup; plain until the
     tooltip data loads), its numbers in the light colour of a tooltip's
     values (`TooltipText`'s `numbers`, coloured by the sheet's CSS through
     `--poe2-tooltip-number-colour`: a reading aid, as poe2db has, not the
     game's look), and its level and its tier in its ladder. A pick
     shows whether it is desecrated (`desecrated`) or Bloodforged (`bloodforged`), and the item classes an
     essence puts it on (`essenceItemClasses`), the jewels a Liquid Emotion does
     (`liquidEmotionBases`), the skills it grants (`grantedSkills`), which other mods of its
     item a roll raises (`raises`), whether a roll's value stands for a name (`named`), its lines over its range
     (`renderRange` over mod-extractor's `descriptions`), each roll's range as
     its line shows it (`displayMin`, `displayMax`) and the unit it writes it in (`unit`), a value for each roll (the
     top of its range until set)
     and its lines there (`renderBlock`; a value that stands for a name by it, 7 as "Legacy of Jade"), then as an item shows them (`modLines`: "Small
     Passive Skills in Radius also grant ..."), all in the game's text, the numbers those
     lines show (`shownValues`) and the raw values `rawModValues` reads back
     from them; then a base it rolls on (`canRoll`, the domain matched by its
     number, mod-extractor's `domainId` to item-extractor's `modDomainId`: a
     waystone's mods, domain `6`, on a waystone), the weight it rolls with
     there (`spawnWeight`) and the tier the game's advanced tooltip shows
     (`gameTier` over the ladders).
   - Right, before a pick, a tour of the tabs; then its domain and generation
     type, and its tabs: Mod (its entry in `mods.json`), Core (its lines, the
     numbers shown and the raw values back, its lines as an item shows them, the mod on the base), the code
     and the docs. The pick is in the URL
     (`?sheet=mods&mod=IncreasedLife5&base=Absent%20Amulet&roll=72`).
9. **Gems and skills.** Everything gem-extractor returns: the three maps it
   files each gem in under one key, the tooltip art, and the icons.
   - Left, the bundle, then every gem by name with its picture and key: search
     by name, name template, key or tag, filter by type (active, support, meta) and by colour (the
     colour chips and badges in the gem's own colour).
   - Middle, the bundle as every listed gem's picture; a picked gem as one card
     drawn with the game's tooltip art (title bar, lineage title bar, hover art
     or its fallback, icon frame, separator, stat line bands): its tags, a
     support's families, the weapons its skill needs, how a player gets it
     (`origins`, "none" for a gem the game no longer gives) and which ascendancy
     grants it (`ascendancies`), a default
     attack's weapon pairs (`weaponPairs`), max level, support sockets and tier, what
     the picked level requires, what a support takes of the character's
     support gem capacity (`supportRequirement`), a skill's types or a support's rule over them
     (each further skill's too), a support's supportable skill gems (by
     `canSupport`, as the game's "Supportable Skills" lists them: a gem taken
     only through a skill it grants names that skill), the level's numbers (an attack's speed, time and
     damage and a cooldown's stored uses among them) and stat lines (each
     further stat set under its label and attack damage), the further skills the
     gem grants, each with its own numbers and lines, all in the order the game
     lists them, the quality bonus at that level, the numbers and stat lines
     over its whole level range, the description and a support's flavour text,
     each value as the data has it. The picture is the icon, or the item art for
     a gem with none. A close button goes back to the bundle, filters kept.
   - Right, the bundle (the tooltip art, the icon report, which the CLI only
     prints, and the calls behind it all) or a gem: `Gem` with the whole id of its
     item (`itemId`) and its PNGs
     (a lineage support's socket art too),
     `GemRequirement`, `GemLevelScaling` at the picked level with the quality
     bonus, the level range, the granted skills and their display order, the
     gem's tooltip as `tooltip-react` draws it (at the picked level and over the
     gem's levels, with `buildTooltip`'s output; it loads the tooltip data under
     `tooltips/`), the code and the notes. The bar picks the gem
     level; gem and level are in the URL
     (`?sheet=gems&gem=Metadata/Items/Gems/SkillGemIceNova&level=20`).
10. **Augments.** Every rune, soul core and idol rune-extractor reads, with
   its icon, where it goes and its tooltips.
   - Left, the search (a name or an effect), the kinds as chips (Rune, Soul
     Core, Idol, ...) and the slots its effects name in a dropdown, each
     checked on and off (Martial Weapon, Armour, Helmets, ...), then every
     augment the filters keep.
   - Middle, every listed augment by its icon; a pick shows its icon and the
     art a socket holding it shows (`socketArtShown`: `CustomSocketArt`'s,
     else its kind's), and its tooltip as `TooltipView` draws it, alone as in
     the stash and socketed as in an item.
   - Right, before a pick, a tour of the tabs; then its limit under its name,
     and its tabs: Augment (its entry in `runes.json` and its images), Core
     (`item-core`'s `augmentSlots` for one base of each class that has
     sockets, jewellery by the class it takes augments as, and what
     `socketProblem` reads of it past its slots: its limit, socket-bound,
     where it does not go; for a warping rune, the tags it gives each kind of
     base, `augmentTags`), Tooltip (`buildTooltip`'s output, alone and
     socketed), the code and the docs. The pick is in the URL
     (`?sheet=augments&augment=Metadata/Items/SoulCores/RuneFire`).
11. **Tooltips.** The game's tooltips and the three packages that draw them:
   `tooltip-extractor`, `tooltip-core` and `tooltip-react`.
   - The top bar switches the list: Tree, the passive nodes (every class and
     ascendancy), Gems (they load the first time the list opens), Augments (the
     runes, soul cores and idols of rune-extractor; they load the first time
     the list opens), Items (every base and unique of item-extractor, with the
     mods they name from mod-extractor; they load the first time the list
     opens) or Keywords, the popups.
   - Left, the list with its own search and filters: nodes by name, stat text
     or id, filtered by node kind (each drawing its own header or none); gems
     by name or key, filtered by kind and to lineage gems; augments by name,
     filtered by type; items by name or class, filtered by rarity (normal for a
     base, unique); keywords by title or key. The picked tooltip stays
     shown, whatever list is open, until another is picked.
   - Middle, the picked tooltip as `TooltipView` draws it: keyword popups on
     hover, the pin, a gem's tabs (its skills and their stat sets, one at a
     time, as the game shows them), and under a support gem its boxes of the
     skills it does and does not support, for a fixed sample character
     (`src/data/sampleBuild.ts`: the skills of the in-game screenshot they were
     checked against, and a few other kinds), since the explorer has no
     player; a support's requirement row counts its brackets from the same
     character's socketed supports (`supportBrackets`). Above it, what changes it: a gem's level, its
     quality and corruption (as far as gem-core's `gemLimits` lets it), a second one too, the levels global
     modifiers add (as far as the data goes) and the advanced view,
     or Range for its whole level range; an augment's options, socketed (as in
     an item's socket, and with a slot picked only that slot's lines, as the
     game shows a socketed augment) and bonded (its bonded effects added, as a
     planner's list shows them); an item's options, advanced (the game's Alt
     view: each mod on its own with its range, Implicit, Prefix, Suffix or
     Unique at the left edge, the mark or the tier at the right, on the game's dark bands) and 20%
     quality (the properties it raises); any tooltip's size, 100 to 200%, popups and all
     (tooltip-react's `--poe2-tooltip-scale`, in the bar over the sheet), and, where the input has something wrong
     (a link's 99% quality), what: `showProblems` with the number of `problems`. Holding Alt turns an item's or a gem's tooltip to
     the advanced view while held, as in the game, and holds it. A base shows
     its implicits at their range; a unique shows what the game's data has, as
     its mods are not in it. A skill an item grants opens its gem's tooltip on
     hover (tooltip-react's `gemTooltip`, from gem-extractor's data, which loads
     once such an item is shown). The tooltip moves by dragging or with the
     wheel, so a popup taller than the stage can be read whole; it is never
     zoomed, since its text is drawn at the game's size. A double click on the
     empty stage centres it again, and another pick starts centred.
   - Right, its tabs: Extractor (the parts of `tooltips.json` it draws with: the
     colours as swatches, the keyword popups, the header art and the oils as
     PNGs), Core (`buildTooltip`'s output and the input it was given), React
     (what `TooltipView` is handed and the CSS variables that restyle it), the
     code and the docs of all three packages. The pick is in the URL
     (`?sheet=tooltips&node=53294`, `?sheet=tooltips&keyword=Ignite`,
     `?sheet=tooltips&gem=Metadata/Items/Gems/SkillGemFreezingTrap&level=2`,
     `?sheet=tooltips&gem=Metadata/Items/Gems/SkillGemArc&level=13&global=3`,
     `?sheet=tooltips&augment=Metadata/Items/SoulCores/RuneFire&bonded=1`,
     `?sheet=tooltips&item=Metadata/Items/Belts/FourBelt9&alt=1&quality=20`,
     `?sheet=tooltips&item=Metadata/Items/Armours/Shields/FourShieldStrInt3&quality=99&problems=1`).
12. **Search.** Every sheet's data in one text search, each searched as it
   loads: the passives the tree shows (tree-core's `searchNodes`, by name or a
   stat line), gems (name, key), items (name), mods (name, key, a
   line as an item shows it), augments (name, an effect) and tooltip keywords (term, key), two letters or
   more, case-insensitive. A key that is a path (`Metadata/Items/Rings/FourRing1`) is
   searched by its last part, on every sheet, and whole once the query has a `/`.
   - Left, the query and the kinds to keep, each with its count of hits.
   - Middle, the hits by kind and name, each with the line that matched where
     its name did not. A hit is a link that opens it picked on its own sheet:
     a passive on the tree, a gem, an item, a mod, an augment, a keyword on
     the tooltips sheet; the way back finds the search as it was.
   - Right, what the search covers. The query is in the URL
     (`?sheet=search&q=life&kinds=node,mod`).

## Code layout

| Path | What |
| --- | --- |
| `src/data/` | Loading the extractors' output (the tree's `meta.json`, `data.json`, `classes.json` and atlases, normalised with tree-core; the gems' three maps and icon report) and where their images are served. `classes.ts` is the one way the screens read the classes. |
| `src/atlas/` | The Atlas screen: the switch of its trees, the preview of a click, the pick and its URL state, the detail panel, the code sample. The list and the tooltip are the tree screen's. |
| `src/tree/` | The tree screen: search and filter helpers, the URL state, the code sample, the hover tooltip, its components. |
| `src/gems/` | The gems screen: search and filters, the pick and its URL state, the card, the icon grid, the detail panel, the code sample. |
| `src/items/` | The items screen: search and filters, the item made of its base (rarity, mods, item level, quality, sockets) and its URL state, the icon grid, the detail panel, the code sample. |
| `src/augments/` | The augments screen: search and filters, the kinds of base asked for their slots, the pick and its URL state, the icon grid, the detail panel, the code sample. |
| `src/mods/` | The mods screen: search and filters, the mod's lines, roll and base and their URL state, the list, the detail panel, the code sample. |
| `src/tooltips/` | The tooltips screen: the node, gem, augment, item and keyword lists, the pick and its URL state, the stage the tooltip is moved around in, the stages of a tooltip, the detail panel, the code sample. |
| `src/paperdoll/` | The paper doll screen: the example's items, the pick and its URL state, the slot list, the detail panel, the code sample. |
| `src/skillpanel/` | The skills screen: the example's skills, the pick and its URL state, the skill list with the supports a socket takes, the detail panel, the code sample. |
| `src/search/` | The search screen: the text search across every sheet's data, where each hit opens, the query and its URL state. |
| `src/classes/` | The classes screen: the pick and its URL state, the class list, the detail panel, the code sample. |
| `src/inspector/` | The JSON and code views, the tokenizer that colours them, the stage panel both screens use, and the lines every code sample opens with (the tables decoded with `exportTables`, then the source). |
| `src/docs/` | The Docs tab: the notes per kind of object and their links into each package's README, DATA.md and source, and the tours shown before a pick. |
| `src/shell/` | The sheets, their shared layout and bar, the overview, the menu, the links to exile2exile (`exile.ts`: where it uses each sheet) and the other outbound links, and what the site measures (`usage.ts`). |
| `src/ui/` | Shared controls and their styles, used by every screen. |
| `scripts/extract-data.mjs` | Writes `public/data/tree/`, `gems/`, `tooltips/`, `runes/` (with the augments' socket art), `items/`, `mods/`, `paperdoll/` and `skillpanel/` from the GGPK extract. |
| `Dockerfile`, `nginx.conf` | The production image: extraction at build time, static nginx. |

## UI

Plain CSS, no styling framework. The controls' behaviour (the keys, the focus,
the ARIA roles) is [Headless UI](https://headlessui.com)'s: `Combobox`,
`Select`, `RadioGroup`, `Switch`, `TabGroup`, `Popover`, `Field`, `Input` and `Button`
under the explorer's own components and styles. `src/ui/tokens.css` holds the colours and
fonts as CSS variables. `src/ui/` holds the shared controls: `Field`, `Label`,
`Select`, `SegmentedControl`, `Switch`, `ToggleChip` and `ChipButton`, `Badge`, `IconButton`,
`SearchInput`, `NumberInput`, `ExternalLink`, `Tabs`, `CopyButton`, `VirtualList`,
`Sidebar`, the side panels and the icons, and the filters every sidebar
builds from, so each sheet's look the same: `Filters` (the block, its
spacing), `SearchField`, `FilterMenu` (filters behind one button, the ones on kept in sight), `Chips` (a few values, any of them pressed) and
`FilterSelect` (many values, a dropdown of checkboxes), with their styles in `src/ui/ui.css` under a
`ui-` prefix. A screen builds from those and adds only its layout to
`src/styles.css`.

Three colour rules worth keeping:

- The orange (`--ember`) is exile2exile's alone: its card, its button, its strip. On
  anything else it would stop pointing there. What is picked is light or blue.
- A gem's colour (`r`, `g`, `b`, `w`) shows in that colour, on its badge and
  its filter chip, deepened so paper text stays readable.
- JSON and code use a classic editor colour scheme on an opaque ground, apart
  from the site's colours, so data reads as code.

## Legal

The hosted site shows Grinding Gear Games' data and art and says so at the foot of its
menu. This project is not affiliated with or endorsed by Grinding Gear Games.
The menu links the legal page (`?sheet=legal`, `src/shell/LegalScreen.tsx`):
the game's content, the fonts and their licence, the toolkit's MIT licence.

The tooltips are set in Fontin and Fontin SmallCaps by Jos Buivenga (exljbris),
under the exljbris Free Font License Agreement. Its notice sits beside the
`@font-face` rule in `styles.css`, and the legal page links the licence and its
author. The font files are not in the repo: `scripts/fetch-fonts.mjs` downloads
the official archive before
`npm run build` and `npm run dev` (or alone: `npm run fonts`), checks its pinned
hash and unpacks the TTF cuts into `public/fonts/fontin/`, ignored by git, as
exile2exile does. The toolkit's packages ship no font.
The Rajtmajer mark and exile2exile's logo in `public/brand/` and the favicon are the author's own.
