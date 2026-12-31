# @poe2-toolkit/item-extractor

[![npm](https://img.shields.io/npm/v/@poe2-toolkit/item-extractor.svg)](https://www.npmjs.com/package/@poe2-toolkit/item-extractor)
[![types included](https://img.shields.io/badge/types-included-blue.svg)](#)
[![ESM only](https://img.shields.io/badge/module-ESM-f7df1e.svg)](#)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[See it live in the Explorer](https://poe2-toolkit.rajtik.com/?sheet=items)**: the Items sheet shows what this package produces, with the code that gets it.

Builds **Path of Exile 2 item** data - normal-rarity bases **and** uniques - plus
their icons, from the official GGPK / patch server, in a flat shape a
build front-end can consume.

It mirrors [`@poe2-toolkit/tree-extractor`](../poe2-tree-extractor): source-agnostic,
built on a [`@poe2-toolkit/ggpk`](../poe2-ggpk) source, returning formatted data
rather than writing into the package.

**Code only.** This package contains no game data or art.

## Install

```sh
npm install @poe2-toolkit/item-extractor @poe2-toolkit/ggpk @poe2-toolkit/patch-version
```

Node 22+. ESM only. TypeScript types are included.

## The contract

The library **returns formatted data**. It performs no I/O of its own beyond what
the source serves, and it never writes to disk.

```ts
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { GGPK_COLUMNS, extractItems } from '@poe2-toolkit/item-extractor';

const patch = await currentPatch();
const tablesDir = './tables/English';
const cacheDir = './.cache';

// Decode the game tables this extractor reads. Once per patch.
await exportTables({ patch, tables: GGPK_COLUMNS, tablesDir, cacheDir });

const source = await createCdnSource({ patch, tablesDir, cacheDir });

const { data, icons } = await extractItems(source);
```

> `currentPatch()` asks the patch server which version is live. The CDN serves
> only that one, so a pinned version 404s as soon as GGG ships an update.

`exportTables` decodes the tables into `tablesDir`. `GGPK_COLUMNS` lists the
columns this extractor reads per table, so nothing else is decoded, and
`GGPK_TABLES` the tables alone: see
[Decoding the tables](../poe2-ggpk#decoding-the-tables).

`extractItems(source)` resolves to an `ItemBundle` - the item `data`, decoded `icons` and
the kinds of quality:

```ts
interface ItemBundle {
  data: ItemData;         // items keyed by display name (bases + uniques)
  icons: ItemIconsResult; // decoded icon PNGs + a pack/skip report
  qualityTypes: QualityTypes; // the kinds of quality Catalysts give, and the mods each raises
}
```

The steps are exported separately too: `buildItems(source)` for the data,
`buildItemIcons(source, data)` for the PNGs, `buildQualityTypes(source)` for the
quality, and `buildFlasks` and `buildGrantedSkills`, which `buildItems` calls for the
flask values and the skills. `templatePath` is the path of an item template,
`ITEM_RARITIES` the rarities `rarities` names.

Field-level docs live on the exported types themselves - `Item`, `ItemReq`,
`ItemArmour`, `ItemWeapon`, `ItemIconsResult` - so your editor shows each field's meaning on hover and they
ship in the `.d.ts`. The rest of this section is the shape and the rules that the
types alone don't tell you.

### `data`: the items (`ItemData`)

`ItemData` is a plain object keyed by **display name** - the base type line for a
normal item (`Vaal Cuirass`), the unique's name as the game shows it for a unique
(`Kaom's Heart`, `Safrin's Resolve`: `Words.Text2`, the name Path of Building
uses too).
Each value is an `Item`. A normal base and a unique:

```json
"Vaal Cuirass": {
  "rarity": "normal",
  "hash": 2465163480,
  "internalName": null,
  "icon": "Art/2DItems/Armours/BodyArmours/Basetypes/BodyStr08.dds",
  "itemClass": "Body Armour",
  "classLabel": "Body Armour",
  "category": null,
  "gearCategory": "Body Armour",
  "twoHanded": false,
  "req": { "str": 60, "dex": 0, "int": 0 },
  "armour": { "armour": 298, "evasion": 0, "energyShield": 0, "ward": 0, "block": 0 },
  "weapon": null,
  "spirit": 0,
  "flask": null,
  "grantedSkills": [],
  "dropLevel": 37,
  "flavourText": null,
  "modDomain": "Item",
  "modDomainId": 1,
  "tags": ["armour", "body_armour", "default", "str_armour", "vaal_basetype"],
  "maxSockets": 2,
  "socketCap": 4,
  "socketsAs": null,
  "jewelSockets": 0,
  "inventoryType": "BodyArmour",
  "rarities": ["normal", "magic", "rare", "unique"],
  "maxQuality": 20,
  "qualityCap": 30,
  "classFlags": ["ARMOUR"],
  "canBeCorrupted": true,
  "canBeTwiceCorrupted": true,
  "canBeFractured": true,
  "unmodifiable": false,
  "limit": null,
  "origin": null,
  "width": 2,
  "height": 3,
  "implicits": [],
  "showIfEmpty": null,
  "variants": null,
  "baseVariants": null
}

"Kaom's Heart": {
  "rarity": "unique",
  "internalName": "Kaom's Heart",
  "icon": "Art/2DItems/Armours/BodyArmours/Uniques/KaomsHeart.dds",
  "itemClass": null,
  "classLabel": null,
  "category": "Body Armour",
  "gearCategory": "Body Armour",
  "twoHanded": false,
  "req": { "str": 0, "dex": 0, "int": 0 },
  "armour": null,
  "weapon": null,
  "spirit": 0,
  "flask": null,
  "grantedSkills": [],
  "dropLevel": 0,
  "flavourText": ["The warrior who fears will fall."],
  "modDomain": null,
  "modDomainId": null,
  "tags": [],
  "maxSockets": null,
  "socketCap": null,
  "socketsAs": null,
  "jewelSockets": null,
  "inventoryType": null,
  "rarities": null,
  "maxQuality": null,
  "qualityCap": null,
  "classFlags": null,
  "canBeCorrupted": null,
  "canBeTwiceCorrupted": null,
  "canBeFractured": null,
  "unmodifiable": null,
  "limit": null,
  "origin": null,
  "width": null,
  "height": null,
  "implicits": [],
  "showIfEmpty": { "standard": true, "league": true },
  "variants": [
    {
      "icon": "Art/2DItems/Armours/BodyArmours/Uniques/KaomsHeart.dds",
      "showIfEmpty": { "standard": true, "league": true }
    }
  ]
}
```

Every field is present on every entry (but `classLabelMarkup`, only there where it
differs from `classLabel`), but which ones carry a value follows from
`rarity`:

- **`itemClass` vs `category` are mutually exclusive.** A base has `itemClass`
  (`ItemClasses.Id`) and `category: null`; a unique has `category`
  (`UniqueStashTypes.Id`, the stash slot) and `itemClass: null`. .dat has no
  unique-to-base-type link (see [How it works](#how-it-works)), so a unique's
  closest-to-a-class is its stash category. The two vocabularies differ -
  `SwordTwoHand` vs `Two Hand Sword`, `Focii` vs `Focus`. **Unique flasks**
  are the one exception: the stash lumps them all under `Flask`, but each is refined
  to `Life Flask` or `Mana Flask`, read from the base flask model its
  `ItemVisualIdentity.AOFile` points at. A model is no link to a base: it
  names the right one for the unique charms, the wrong one for some flasks, and
  none for other gear (see
  [DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-item-extractor/DATA.md#uniques)).
- **`gearCategory` is the slot of a piece of gear, for bases and uniques
  alike**, in the uniques' vocabulary: "Body Armour", "Ring", "Focii",
  "Sword", "Life Flask", "Charm". A unique's is its `category`; a base's
  comes from its item class by a hand list (`CrestShield`, `Buckler` and the
  other shields are `Shield`, `UtilityFlask` is `Charm`), as no table links the
  two: PoE2's client has no `TradeMarketCategory`, and `UniqueStashTypes` names
  no class. The Transcendent limbs, which the stash has no category for, have their
  class's name: "Transcendent Arm", "Transcendent Leg". `null` for what is not gear: currency, gems, quest items, maps,
  heist items. A two-handed base is filed under its one-handed category
  (`Mace` for a Two Hand Mace), as the stash files the two-handed uniques
  (Brain Rattler is a `Mace`; no unique is a `MaceTwoHand`): `twoHanded` tells
  them apart. A unique the stash ever files under `SwordTwoHand`, `AxeTwoHand`
  or `MaceTwoHand` gets the one-handed category too. Filter gear by it, and group it by slot.
- **`classLabel` is the class as the game's item tooltip names it**, singular
  (`ItemClassCategories.Text` of the class): `Quarterstaff`, `One Hand Mace`,
  `Body Armour`. Where the game links it to a keyword popup, `classLabelMarkup`
  keeps the link (`[Quarterstaff]`, `[Mace|One Hand Mace]`); a plain one has no
  `classLabelMarkup`. `null` on a unique and where the class has no text.
- **`req` on a unique is always `{ str: 0, dex: 0, int: 0 }`** - the requirement
  lives on the unique's (unknown) base type, so treat it as *not populated*, not
  as "no requirement". A base's `req` is the real str/dex/int to equip.
- **`armour` is the base's defensive stats** (`armour`, `evasion`, `energyShield`,
  `ward` from `ArmourTypes`, `block` from `ShieldTypes`), or `null` when the base
  has no defensive row - weapons, jewels, flasks, every non-armour base. A shield
  merges both tables into one value; an ordinary armour has `block: 0`. A `null`
  object means "no defensive row", a `0` field means "has the stat, value 0". It
  is always `null` on a unique, the same not-populated caveat as `req`.
- **`weapon` is the base's offensive stats** from `WeaponTypes`, in raw GGPK
  units: `damageMin` / `damageMax` (physical - base weapons deal physical only,
  elemental and chaos come from mods), `critical` (crit chance x 100, `500` is
  5.00 %), `attackTime` (milliseconds, attacks per second is `1000 / attackTime`),
  `rangeMax` (melee strike range) and `reloadTime` (milliseconds, non-zero only
  on crossbows). `null` when the base has no weapon row - armour, jewellery,
  flasks, off-hands *and* caster weapons (sceptres, wands, staves carry no base
  attack stats). Always `null` on a unique, the same not-populated caveat as `req`.
- **`spirit` is the base spirit granted** (`ItemSpirit.SpiritGranted`), non-zero
  only on sceptre bases. `0` when the base has no spirit row, and always `0` on a
  unique (not populated).
- **`dropLevel` is the level the base starts dropping at**
  (`BaseItemTypes.DropLevel`). Real bases start at 1; a unique's `0` is not
  populated, like its `req`.
- **`twoHanded`** is the item class's `WieldableClasses.TwoWeaponSlots` for bases,
  and derived from the stash category for uniques. `buildItems` throws for tables
  decoded without the column (gem-extractor alone decodes the table so): decode
  them again. For `Sword`, `Axe` and `Mace` uniques, the drop model's
  `ItemVisualIdentity.AOFile` identifies two-handed weapons by its
  `TwoHandSwords`, `TwoHandAxes` or `TwoHandMaces` folder. A missing model path
  in one of these shared categories yields `false`.
- **`hash` is the game's number of the base**, `BaseItemTypes.HASH32`; a unique's is its
  look's, `ItemVisualIdentity.HASH16`. It is given for
  information only: the id is the identifier, and nothing is keyed or linked by the
  number.
- **`itemId` is the base's whole id**, `BaseItemTypes.Id`
  (`Metadata/Items/Armours/Shields/FourShieldStr9VerisiumUnique2`), on each of its
  `baseVariants` too: what Path of Building writes as "Base Type Id". `null` on a
  unique.
- **`flavourText` is the lore under the item**, as separate lines (GGG stores explicit
  line breaks), `null` without one. A unique has its own; of the equipment bases the
  Transcendent limbs and Breach's rings, amulets and belts (a Grasping Ring) have
  one, which a unique on such a base does not show.
- **`modDomain` is the base's mod domain** (`ModDomains` vocabulary: `Item` for
  ordinary equipment, `Flask` for flasks *and* charms, ...). A mod only rolls on an
  item of the mod's own domain, so the domain is the **first** filter when joining to
  [`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor) - match it by
  `modDomainId`, *then* the `tags`. `null` on uniques and on bases whose domain has no name: a
  waystone's (6), a relic's (8), the Incursion limbs' (39), Prospero's Coin's (40),
  and the domain no mod has (41: currency, gems, a Keyblade).
- **`modDomainId` is the number `modDomain` names** (`BaseItemTypes.ModDomain`),
  named or not: `1` on ordinary equipment, `6` on a waystone. Join by it, not by
  the name: a waystone's mods are `domainId` 6 in mod-extractor, whose `domain`
  is the string `"6"`, while the waystone's `modDomain` is `null`. `null` on
  uniques.
- **`tags` are the item's effective mod-matching tags** (`Tags.Id` vocabulary:
  `armour`, `body_armour`, `str_armour`, `weapon`, `default`, ...) - the base's own
  tags, the tags of its template chain (`armour`, `shield`, `weapon`, `twohand`,
  `currency`, `gem`, ... see [Item templates](DATA.md#item-templates)), the tags its
  implicit mods add (Grasping Mail's "Can roll Ring Modifiers" adds `ring`) and
  `default`. This is the set GGG matches a mod against *within a domain*, so
  together with `modDomain` it is how items join to
  [`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor) (see below). They match
  Path of Building's base tags for every base but two it adds by hand to belts and
  rings (`genesis_tree_caster`, `genesis_tree_minion`, which the game grants at
  runtime and no data holds). Empty on uniques, whose base type - and thus its tags
  - is not in .dat.
- **`maxSockets` is the most augment sockets the base rolls**, from its template's
  `Sockets { socket_info }`: 2 on body armour, two-hand weapons and staves, 1 on
  other armour (helmets, gloves, boots, shields, foci) and weapons, wands and
  sceptres, 0 on rings, amulets, belts, quivers, flasks and anything without
  sockets. Jewellery that "gains bonuses from Socketed Items as though it was"
  other gear (Corona Amulet, Grasping Ring, Stalking Belt: an implicit with a
  `local_item_benefit_socketable_as_if_*` stat) has its one hidden socket: 1.
  It is the Artificer's Orb's limit. A skill gem's are its support gem sockets.
  `null` on a unique.
- **`socketCap` is the most sockets an item of the base can have**, by every
  route the game has, never more than the cells it takes (`width` x `height`):
  on a weapon (wands, staves and sceptres too) or armour (shields, foci),
  `maxSockets`, one more for an Exceptional base, one more from corruption,
  which ignores the limit; on any other base, `maxSockets`. A unique's own mods
  can set more ("Has 3 Sockets"): `@poe2-toolkit/item-core` counts those. The
  Artificer's Orb's own text names martial weapons, wands, staves and armour, no
  sceptre: a sceptre's two more are the Exceptional and the corrupted one. No
  table holds the corruption outcomes. Seen in the game (1.0.1.2.2): helmets with 3
  sockets are corrupted, and only a unique has 4 (The Bringer of Rain); wands, staves and
  sceptres are the 0.2.0g patch notes'. `null` on a unique.
- **`socketsAs` is the item class jewellery takes augments as**, where it gains
  bonuses from socketed items as though it was other gear: `Gloves` (Grasping
  Ring), `Helmet` (Corona Amulet), `Boots` (Stalking Belt), named from its
  implicit's `local_item_benefit_socketable_as_if_*` stat. An augment's slots
  apply to its socket as to that class (item-core's `augmentSlots`). `null` on
  any other base and on a unique.
- **`jewelSockets` are the jewel sockets the base comes with**: 1 on a
  Bejewelled base (Twilight Longsword, Ornate Longsword, Primordial Blade, a row
  of Montante), whose implicit has `dummy_display_stat_bejewelled_base`. Such a
  base "has one or more Jewel Sockets and cannot gain Augment Sockets"
  (`KeywordPopups` "Bejewelled"): the jewel socket takes the place of an augment
  socket (`maxSockets` the template's, one fewer: 1 on these swords) and `socketCap` is
  `maxSockets`, no Exceptional, corrupted or Artificer's Orb socket. No table
  holds the count: 1 is what the game shows (items on trade, 1.0.0.5.3). `0` on
  any other base, `null` on a unique.
- **`inventoryType` is the slot the base goes in**, its template's
  `Mods { inventory_type }`: `Weapon`, `Offhand` (shields, foci, quivers), `Helm`,
  `BodyArmour`, `Gloves`, `Boots`, `Belt`, `Amulet`, `Ring`, `Flask` (life and
  mana flasks and charms alike), `passivejewels`, and a few league slots. The
  names are `Inventories.Id` without its number (`Helm1`, `Ring2`), so a slot of
  the equipment panel takes the items of its type. `null` for what goes in no
  slot (currency, gems) and on a unique.
- **`rarities` are the rarities the base can have**, its template's
  `enable_rarity` and `disable_rarity` applied down the chain, in the game's order:
  flasks and charms have no rare, jewels no normal; currency and gems none.
  `null` on a unique.
- **`maxQuality` is the most quality the base takes**, its template's
  `Quality { max_quality }`: 20 on weapons, armour, flasks and skill gems, 0 on supports. Rings,
  amulets and jewels have no `Quality` in their template, yet take quality by the
  Catalysts: `AlternateQualityTypes` names their classes, and they take the
  game's default maximum, 20 (`KeywordPopups` "MaximumQuality"). `0` on belts and
  quivers. `null` on a unique.
- **`qualityCap` is the most quality an item of the base can have**, by every
  route the game has: 30 on a weapon, an armour, a ring or an amulet (the Vaal
  Infusers, "exceeding maximum quality by up to 10%"), 23 on a flask or a charm
  (a Vaal Orb, ±10% up to 23%), else `maxQuality` (20 on a jewel). Mods that raise or
  set the maximum come on top ("+20% to Maximum Quality"): item-core counts
  those. The 30 is the game's text only (`CurrencyItems`, the infusers'
  descriptions); the 23 is in no table. `null` on a unique.
- **`classFlags` are what the base's item class is**, its
  `ItemClasses.ItemClassFlags` by the names of the schema's enum (`ggpk`'s
  `ITEM_CLASS_FLAGS`): `WEAPON` (a martial weapon: bows, swords, crossbows,
  spears; not a wand, a staff or a sceptre), `ONE_HAND`, `MELEE`, `OFF_HAND`,
  `FLASK`, `ARMOUR` (helmets, body armours, gloves, boots, shields, foci),
  `JEWELLERY`, `CURRENCY`. A rune's slot that names a flag (rune-extractor's
  `slotFlags`: "Martial Weapon", "Armour") applies to the classes that have it.
  Empty for a class without flags, `null` on a unique.
- **`canBeCorrupted` says whether an item of the base can be corrupted**: its
  class's `ItemClasses.CanBeCorrupted` (gear but the Transcendent limbs, jewels, flasks, waystones, skill
  gems; not a soul core, an omen, a support gem or currency). A tablet's class
  says no, yet the Ancient Infuser "Modifies a Tablet unpredictably and Corrupts
  it" (`CurrencyItems`; its classes in `Incursion2CorruptionCurrencies`), so a
  tablet has `true`. `null` for a base without a
  class and on a unique. `buildItems` throws for tables decoded without the
  column (by item-extractor 2.2 or older): decode them again.
- **`canBeTwiceCorrupted` says whether a corrupted item of the base can be
  corrupted again**, "Twice Corrupted" in the game: gear and jewels by an
  Architect's Orb, skill gems by a Crystallised Corruption, whose classes
  `Incursion2CorruptionCurrencies` lists; not a flask, a charm, a waystone or a
  tablet. `null` where `canBeCorrupted` is.
- **`canBeFractured` says whether a mod of an item of the base can be
  fractured**: its class's `ItemClasses.CanBeFractured` (gear but the limbs, jewels, flasks,
  charms, waystones; not a tablet or a skill gem). `null` for a base without a
  class and on a unique. `buildItems` throws for tables decoded without the column.
- **`unmodifiable` says whether an item of the base is "Unmodifiable"**, as its
  tooltip ends (`BaseItemTypes.Unmodifiable`): `Fists of Stone` and `Runeforged
  Fists of Stone`, which the gloves of a Martial Artist with Way of the Stonefist
  turn into while worn. `null` on a unique.
- **`limit` is how many of a unique jewel count** on the passive tree
  (`UniqueJewelLimits`), the "Limited to" of its tooltip: 3 for Grand Spectrum,
  its three bases together, 1 for the others (From Nothing). `null` on a base
  and on any other unique. **The timeless jewels have `null` too**: Heroic
  Tragedy and Undying Hate share one limit, "1 Historic", which only their mod
  tells (the stat `local_is_alternate_tree_jewel`).
- **`origin` is who made a unique** (`UniqueOrigins`): `{ "id": "Ezomyte", "format":
  "Ezomyte {0}" }`, the class at `{0}`, as its tooltip names it: Adonia's Ego is an
  "Ezomyte Wand". Some 140 uniques have one: Ezomyte, Vaal, Kalguuran, and Seven-League
  Step its own ("Socketless Boots"). `null` for the others and on a base.
- **`width` and `height` are the base's size in inventory cells**
  (`BaseItemTypes.Width`, `Height`): a body armour 2x3, a crossbow 2x4. `null` on a
  unique.
- **`implicits` are the base's implicit mods** (`BaseItemTypes.Implicit_Mods`),
  as `Mods.Id`, the key of [`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor)'s
  data, in the game's order: `"Iron Ring"` has `["RingImplicitPhysicalDamage1"]`,
  whose `stats` read `Adds 1 to 4 Physical Damage to Attacks`. Empty when
  the base has none, and on a unique, which has no base link. A belt is the
  one addition to the data: the game shows every belt's charm slots as an
  implicit ("Has 2 Charm Slots"), but most belts' data name no such mod (the
  count rolls on the item). A belt without a charm slot implicit
  (`ModType` `CharmSlots`) gets `BeltImplicitCharmSlots3`, the widest roll,
  "Has (1-3) Charm Slots", as Path of Building gives it
  (`Export/Scripts/bases.lua`): last, after the belt's own, as the game lists
  them.
- **`variants` are a unique's art variants**, one per `UniqueStashLayout` row
  of its name, in the table's order: each with its `icon` and its
  `showIfEmpty`. The first is the unique's `icon`. Most uniques have one; on
  1.0.0.5.3 Grand Spectrum has three (Ruby, Emerald, Sapphire), Guiding Palm
  three (Fire, Cold, Lightning) and Grip of Kulemak five. The icons of every
  variant are in the bundle's `icons`. `null` on a base.
- **`baseVariants` are the rows of a gear base's name**, where they are not all
  the same: the game gives one name to several `BaseItemTypes` rows of one
  item class, and the base itself is the first. Each variant is a base of its
  own (every field of an `Item`, `baseVariants` aside) with its `id`, the last
  segment of its `itemId` (`FourSceptre6b`), and `uniqueOnly`, the
  rows only a unique is on. On 1.0.1.2.2, 37 gear bases have them: Two-Stone
  Ring three (fire and cold, fire and lightning, cold and lightning
  resistances), Shrine Sceptre four (Purity of Fire, of Ice, of Lightning, and
  Impurity, a unique's), Shrouded Mail three of other implicits, the Runeforged
  and Runemastered bases two to six. An item names its row by `id` (item-core's
  `ItemInstance.baseVariant`). Their icons, and the icons of the skills they
  grant, are in the bundle's `icons`. `null` on a base with one row or rows all
  the same, on what is not gear, and on a unique.
- **`internalName` is a unique's name in the game's data** (`Words.Text`),
  where its key is the name the game shows (`Words.Text2`). The two are the
  same for all but 12 of the 509 uniques on 1.0.0.5.3: renamed ones keep their
  old name there (The Biting Gale is `Kingsguard`, Molten Tenet
  `Infernoclasp`), and the three Sekhema's Resolve rings are `Sekhema's Resolve
  Fire`, `Cold` and `Lightning` (Safrin's Resolve, Eshtera's Path, Zaida's
  Longevity). It stays when the game renames a unique, so data keyed by it
  still maps. `null` on a base.
- **`showIfEmpty` is whether the unique stash tab shows the unique's slot
  while it is empty**, in Standard and in the challenge league
  (`UniqueStashLayout.ShowIfEmptyStandard`, `ShowIfEmptyChallengeLeague`): the
  first variant's. On 1.0.1.2.2, 16 uniques are hidden in Standard and
  9 in the league (Molten Tenet, The Deepest Tower), and Guiding Palm's Cold
  and Lightning variants in both. The data names what the tab does, not why:
  read it as "the stash tab hides the empty slot", not as "no longer drops".
  `null` on a base.
- **`flask` is what a flask or a charm does**, in GGPK units: `kind`
  (`life`, `mana`, `charm`), `recovery` (the life or mana one use recovers),
  `duration` (the recovery time, or how long a charm lasts, in tenths of a
  second: `30` is 3 seconds), `chargesUsed` and `chargesMax`, and a charm's
  `buff`: its stats with their values and the lines the game writes for them
  (`"Grants Immunity to Freeze"`, `"+25% to Fire Resistance"`, through the
  charms' own `utility_flask_buff_stat_descriptions.csd` as the game writes
  them, `linesMarkup` with the keyword links). `null` on any other base and on a unique.
- **`grantedSkills` are the skills the base grants**, the "Grants Skill" line
  of its tooltip: a sceptre's minion, a staff's or a wand's spell
  (`ItemInherentSkills`, `source: 'inherent'`), and a shield's Raise Shield, a
  buckler's or a sword's Parry, a spear's Spear Throw, a trap's Shrapnel Trap
  (an implicit display mod linked to its skill by `CharacterSkillDisplayMods`,
  `source: 'implicit'`). Each has its `gem` (gem-extractor's key), the `name`
  the tooltip shows (the active skill's, "Skeletal Warrior Minion", where the
  gem is "Skeletal Warrior"), its `icon`, the gem's `maxLevel` (and `minLevel`, where that is not 1), and
  `offHandOnly` for a skill granted only in the off hand (a one hand sword's
  and the parrying dagger's Parry). The level an item grants an inherent skill
  at belongs to the item; no table holds it. The game names an implicit one
  without a level. Three amulets list many skills, one of which an item
  grants. Empty on any other base and on a unique.
- **Bases win name clashes, except skill gems.** Bases are added first (first
  displayable base for a name wins); uniques fold in after and never overwrite an
  equipment base of the same name. A skill gem base does give its name up to a
  unique, since gems are `@poe2-toolkit/gem-extractor`'s items: in 1.0 Requiem,
  Briarpatch and Idle Hands are both a unique and a gem.

### Joining items to mods

An item and a mod from [`@poe2-toolkit/mod-extractor`](../poe2-mod-extractor) share
two vocabularies - the mod domain's number (`item.modDomainId` / `mod.domainId`) and the spawn
tags (`item.tags` / `mod.spawnWeights[].tag`) - so the mods that can roll on an item
are a pure filter: no lookup tables, no shared code. A mod can roll when it is in the
item's **domain** *and* the **first** of its `spawnWeights` whose tag the item carries
has a positive weight. The domain filter is not optional - many mods carry a positive
`default` weight, so tag-matching alone leaks mods from unrelated domains (Monster,
Heist, Atlas, ...). Match the number: a domain without a name (a waystone's) has
none to match by:

```ts
import type { ModData } from '@poe2-toolkit/mod-extractor';

function compatibleMods(item: { modDomainId: number | null; tags: string[] }, mods: ModData): string[] {
  return Object.entries(mods)
    .filter(([, mod]) => {
      if (item.modDomainId === null || mod.domainId !== item.modDomainId) return false;
      const gate = mod.spawnWeights.find((sw) => sw.tag === 'default' || item.tags.includes(sw.tag));
      return gate != null && gate.weight > 0;
    })
    .map(([id]) => id);
}
```

So a **life flask** (`modDomain: "Flask"`, `tags: ["default", "flask", "life_flask"]`)
draws only `Flask`-domain mods whose spawn tags include `life_flask` (or `default`),
and a **body armour** (`modDomain: "Item"`) draws only `Item`-domain mods - never the
flask's pool, and never a Monster affix. A **waystone** (`modDomainId: 6`) draws
the waystone mods (`domainId: 6`), and a Chaos Orb (`41`) draws none.

mod-extractor's `canRoll` (`@poe2-toolkit/mod-extractor/rolls`) is this join, ready
made.

### The list of uniques (`uniqueList`)

The game's data has a unique's names, art and stash slot; its base, its mods
and its sockets are the server's. An app gets those elsewhere (Path of
Building, a trade site) and gives them to `@poe2-toolkit/item-core` as unique
definitions, each under the key of this list. `uniqueList(data)` gives every
unique of `data`, by name:

```ts
import { readFileSync } from 'node:fs';
import { uniqueList } from '@poe2-toolkit/item-extractor';

const items = JSON.parse(readFileSync('./out/items/items.json', 'utf8'));
const list = uniqueList(items);

console.log(list.find((unique) => unique.internalName === 'Kingsguard'));
// { name: 'The Biting Gale', internalName: 'Kingsguard', category: 'Body Armour', gearCategory: 'Body Armour', variants: [...] }
```

Each `ItemUnique` has its `name` (the key, the name the game shows),
`internalName` (its name in the game's data), `category`, `gearCategory` and
`variants`. Other data names uniques either way: Path of Building has Safrin's
Resolve by the name the game shows but Kingsguard by its internal one, so an
app looks a name up in both and sends its definitions under `name`. The CLI
writes the list as `uniques.json`.

### `qualityTypes`: the Catalysts' kinds of quality (`QualityTypes`)

A Catalyst's quality raises the mods of one kind on a ring, an amulet or a
jewel. `qualityTypes` has the 26 kinds by `AlternateQualityTypes.Id`, thirteen for
rings and amulets and the same for jewels:

```json
"JewelleryQualityMana": {
  "name": "Quality (Mana Modifiers)",
  "catalyst": "Neural Catalyst",
  "itemClasses": ["Ring", "Amulet"],
  "tags": ["mana"],
  "implicits": true,
  "explicits": true
}
```

- **`name`** is the item's quality line, **`catalyst`** the item that gives it.
- **`tags`**: it raises a mod with any of them, mod-extractor's `tagIds` (not its
  `tags`: `defences` has no shown name).
- **`implicits`** and **`explicits`** say which of the item's mods it raises; every
  kind raises both.

`@poe2-toolkit/item-core` keeps the key as an item's `qualityType` and raises the
values in its `itemStats`; `@poe2-toolkit/tooltip-core` shows them raised. `buildQualityTypes(source)` gives
them alone.

### `icons`: the decoded PNGs (`ItemIconsResult`)

`icons.icons` is PNG bytes keyed by output path - each item's `icon` DDS path with
its extension swapped to `.png` (e.g. `Art/.../KaomsHeart.png`), and each granted
skill's `icon`, which the tooltip draws by its "Grants Skill" line - which the CLI
writes as files under `icons/`. Icons are deduplicated, so it's one PNG per
distinct icon across all items. `icons.report` counts what happened:
`packed` decoded successfully, `missing` could not be served or decoded (skipped,
never substituted from a vendored asset), and `missingRefs` names them.

## CLI: write the bundle to disk

```sh
poe2-item-extract \
  --patch latest \
  --tables ./tables/English \
  --cache ./.cache \
  --out ./out/items
```

All four flags are required. It writes `items.json`, the list of uniques
`uniques.json` (`uniqueList`), the Catalysts' kinds of quality
`quality-types.json` and the icon PNG tree under `icons/`. Output is PNG + JSON; converting to WebP for the web is a separate
publish step left to you.

`--patch latest` asks the patch server for the version it serves now, the
only one the CDN still has; `--tables` must be decoded from that same patch,
with `poe2-export-tables` from `@poe2-toolkit/ggpk`:

```sh
poe2-export-tables \
  --patch latest \
  --tables-from @poe2-toolkit/item-extractor \
  --tables ./tables/English \
  --cache ./.cache
```


## How it works

Where each piece of data lives in the game files, what the columns mean and how
they join is mapped in
[DATA.md](https://github.com/rajtik76/poe2-toolkit/blob/main/packages/poe2-item-extractor/DATA.md).

> **Required tables.** `buildItems` reads these GGPK tables through the source:
> `BaseItemTypes`, `ItemClasses`, `ItemClassCategories`, `ItemVisualIdentity`,
> `AttributeRequirements`, `ArmourTypes`, `ShieldTypes`, `WeaponTypes`,
> `ItemSpirit`, `Tags`, `Mods`, `ModType`, `UniqueStashLayout`, `Words`,
> `UniqueStashTypes`, `UniqueJewelLimits`, `UniqueOrigins`, `Origin`, `FlavourText`, `Flasks`, `ComponentCharges`,
> `UtilityFlaskBuffs`, `BuffDefinitions`, `WieldableClasses`, `Stats`, `ItemInherentSkills`,
> `CharacterSkillDisplayMods`, `SkillGems`, `GemEffects`, `GrantedEffects`, `ActiveSkills`,
> `ItemExperiencePerLevel`, `AlternateQualityTypes`, `ModEffectStats`, `Incursion2CorruptionCurrencies`, the item templates (`Metadata/Items/**/*.it`, files
> of the source like the stat descriptions), and the stat descriptions
> (`data/statdescriptions/utility_flask_buff_stat_descriptions.csd` and the
> `stat_descriptions.csd` it includes) for a charm's effect. A
> `createCdnSource` reads each from `tablesDir` on demand, so all of them must
> be decoded - a missing table throws when the build reaches it.
> `GGPK_COLUMNS` lists them with the columns the extractor reads: give it to
> `@poe2-toolkit/ggpk`'s `exportTables`.

- **The class label** is `ItemClasses.ItemClassCategory` -> `ItemClassCategories.Text`,
  the singular name the item tooltip's first line shows, with the game's keyword
  link where it has one.
- **Implicit mods** are `BaseItemTypes.Implicit_Mods`, rows of `Mods`, kept as
  their `Mods.Id`: the item extractor names them, the mod extractor renders them.
- **Normal bases** join `BaseItemTypes` to its `ItemClasses`, `ItemVisualIdentity`
  (icon), `AttributeRequirements` and `ArmourTypes` / `ShieldTypes` (defences).
  Every base with a name and a visual identity is kept, so the output also holds
  gems, currency and quest items; filter on `itemClass` for equipment. Dev
  placeholders, named `[DNT]`, `[DNT-UNUSED]` and so on, are dropped.
- **Defensive stats** come from `ArmourTypes` (armour / evasion / energy shield /
  ward) and `ShieldTypes` (block), both keyed on the `BaseItemTypes` row index like
  `AttributeRequirements`. A shield is in both tables and its values are merged; a
  base in neither carries `armour: null`, so "no defensive row" stays distinct from
  "row present, stat 0".
- **Offensive stats** come from `WeaponTypes` (physical damage, crit, attack time,
  range, reload time) and **spirit** from `ItemSpirit`, both keyed on the
  `BaseItemTypes` row index like the defences. Values stay in raw GGPK units - crit
  chance x 100, attack/reload time in milliseconds - normalisation is left to the
  consumer. The schema ships two `WeaponTypes` variants (PoE1 and PoE2); the
  columns here (`BaseItemType`, `CritChance`, ...) are the PoE2 ones your dat
  extract must select.
- **Uniques** come from `UniqueStashLayout` (the authoritative unique list),
  joined with `Words` for the name (`Text2`, as the game shows it; `Text`,
  the name in the data, as `internalName`), `ItemVisualIdentity` for the icon and
  `UniqueStashTypes` for the category. .dat has no unique-to-base-type link (the
  base a unique rolls on is decided at drop generation, not stored), so a unique
  carries its stash `category` (the item slot) instead of a concrete base type.
  A unique flask reuses a base flask's model, whose path
  (`ItemVisualIdentity.AOFile`, `.../FlaskLife7Drop.ao`) refines the `Flask` stash
  slot to `Life Flask` / `Mana Flask`; the base itself it does not tell reliably.
- **Variants** are the rows of `UniqueStashLayout` that share a name: the
  first makes the unique, each later one adds its art and stash flags to
  `variants`.
- **Base variants** are the displayable `BaseItemTypes` rows of a gear base's
  name and item class, each built as a base. `uniqueOnly` is Path of
  Building's rule (`Export/Scripts/bases.lua` hides a base whose id names it
  `Unique`), as no table says which bases only a unique is on.
- **Flavour text** comes from `FlavourText`: a base names its row
  (`BaseItemTypes.FlavourText`), which nothing does for a
  unique: it lines up by the `ItemVisualIdentity` / `FlavourText` id with the
  `_`-suffixed art variant dropped (`FourUniqueRing33_a` -> `FourUniqueRing33`),
  the same join Path of Building uses.
- **Two-handedness** comes from the item class for bases
  (`WieldableClasses.TwoWeaponSlots`). Uniques use the stash
  category and, for shared weapon categories, the drop model folder.
- **`modDomain`** is `BaseItemTypes.ModDomain` mapped through the `ModDomains` enum -
  the same enum `@poe2-toolkit/mod-extractor` maps `Mods.Domain` through. Flasks and
  charms share the `Flask` domain; ordinary gear is `Item`. A value the enum does not
  name is `null` here and its number there, so the strings do not join an unnamed
  domain: `modDomainId` does.
- **`modDomainId`** is `BaseItemTypes.ModDomain` as it is, which mod-extractor's
  `domainId` (`Mods.Domain`) matches, named or not.
- **`tags`** union the base's own `BaseItemTypes.Tags`, its template chain's
  `Base { tag }` and its implicit mods' `Mods.Tags` with `default`. PoE2 stores
  only the specific tags on a base (`str_armour`) and leaves the kind's tags
  (`armour`, `weapon`, `bow`, ...) to its templates. An optional test checks them
  1:1 against Path of Building's base tags for every base.
- <a id="item-templates"></a>**Item templates** (`Metadata/Items/**/*.it`) hold
  what no table has: the tags, `maxSockets`, `inventoryType`, `rarities` and
  `maxQuality`. A base names its template in `BaseItemTypes.InheritsFrom`
  (`Metadata/Items/Armours/BodyArmours/AbstractBodyArmour`); a template
  `extends` another, up to `Metadata/Items/Item`. Each is a text file (UTF-16LE)
  of components, `Sockets { socket_info = "1:5:100 2:5:100" }`, merged down the
  chain: a field the child sets replaces the parent's, an empty component (a
  shield's `Sockets {}`) keeps the parent's. `socket_info` lists
  `sockets:item level:weight`, `9999` as the level for a count that never rolls.
  `loadItemTemplate(source, id)` reads one chain, `parseItemTemplate(text)` one
  file. A template the chain names that the bundles lack is an error
  (`item template not found: <path>.it, in the chain of <id>`): read without it,
  a base would lose its tags, sockets and slot with no word of it.
- **Icons** are kept as their raw GGPK DDS paths in the data and decoded to PNG by
  `buildItemIcons`. An icon the source cannot serve is skipped and reported, never
  pulled from a vendored asset.
- **Flask icons** ship in GGPK as a horizontal 3-frame layer sheet - the glass
  container with its cap (frame 0), a middle frame, and the coloured liquid fill
  (frame 2) - so the raw art is three bottles wide. `buildItemIcons` composites the
  fill over the container, the same as the in-game icon, so a flask icon is one full
  bottle with its cap, not three layers. Charms and all other items are single-frame
  and copied as-is.

## Attributions and legal

This is an unofficial, fan-made project, **not** affiliated with, endorsed by, or
sponsored by Grinding Gear Games. "Path of Exile 2" is a trademark of Grinding
Gear Games, and all game content, data, and art are their property. Thank you to
Grinding Gear Games for making Path of Exile 2.

GGPK access is provided by [`@poe2-toolkit/ggpk`](../poe2-ggpk), which builds on
[`pathofexile-dat`](https://github.com/SnosMe/poe-dat-viewer) (MIT, © SnosMe).
Full attribution is in the repository [NOTICE](../../NOTICE.md).

## License

MIT - see [LICENSE](./LICENSE).
