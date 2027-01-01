# Where the tooltip data lives

What `@poe2-toolkit/tooltip-extractor` reads, and how. The counts are of 1.0.0.3.3
where no other patch is named.

| Source | Kind | What it gives |
| --- | --- | --- |
| `metadata/ui/uisettings.xml` | file, UTF-16LE XML | the game's UI settings; its `MarkupColours` block maps each markup tag to a colour, its `MarkupImages` block each inline mark to an image |
| `KeywordPopups` | table | the popup an underlined word opens |
| `PassiveJewelRadii`, `ClientStrings` | tables | the jewels' sizes (`Radius`) and their names (`JewelRadius<ID>`) |
| `ClientStrings`, `ClientStrings2` | tables | the UI's texts: a row's label, "Corrupted", "Grants Skill" |
| `ItemFrameType` | table | an item tooltip's header, separator and name colour, by rarity |
| `BlightCraftingItems` | table | the items that anoint a notable |
| `BaseItemTypes`, `ItemVisualIdentity` | tables | an anointment item's name and icon |
| `art/uiimages1.txt` | UI image index | sprite name -> texture and rectangle, read by `@poe2-toolkit/ggpk`'s `uiSprite` |

## Colours

`uisettings.xml` holds the whole UI's settings: fonts, sizes, colours. The
tooltips need one block of it:

```xml
<Props id="MarkupColours">
  <Colour id="default"      value="127,127,127"/>
  <Colour id="valuedefault" value="219,217,206"/>
  <Colour id="magic"        value="136,136,255"/>
  <Colour id="nemesismodoutline" value="220,255,40,0"/>
  ...
</Props>
```

The game's text marks a run with one of these ids: `<magic>{...}`. A colour with
four values is an outline colour, alpha first. A `<Colour>` with the same id also
appears outside the block (`crafted` is `0,96,191` there): only the block counts.

Two colours come from outside it, by their names: `VeiledModAbyssHighlighted`
(`167,216,86`), the tier of a desecrated mod in the advanced view, and
`VeiledModBreachHighlighted` (`208,115,203`), that of one of the Genesis Tree. "Veiled" is what the
game's files call a desecrated mod. On the game's tooltip they measure `#a8d953` and `#d173cc`, as
`cowmod` (`#ad3340`) measures `#ae2e3b`. The grey of the other tiers and of "Prefix" is in no
setting: it measures `#aaaaaa` on Eagle Spire and Blight Strap (1.0.1.2.2).

Which colour a part of a tooltip is in (a passive's name, its stat lines) is the
client's decision, not the data's. `tooltip-core` sets it, by these ids.

## Keyword popups

| Column | Meaning |
| --- | --- |
| `Id` | the key a link names: `[Hit|Hits]` links `Hit`, `[Fire]` links `Fire` |
| `Term` | the popup's title; empty when the popup shows an item or a modifier |
| `Definition` | the popup's text, with markup: links, `<tag>{...}`, `<rgb(r,g,b)>{...}`, `<font:'fontin'>{...}`, inline icons `<<ExpedRuneFire>>`; paragraphs split by a blank line (CRLF) |
| `ItemReference` | `KeywordPopupItemReference`: the item a popup without a title shows. Its `BaseItemType`, a unique's `UniqueName` (`Words`), and an icon of its own in `ItemVisualIdentity`, else the base's |
| `ModReference` | `KeywordPopupModReference`: the modifier such a popup shows |

A word that links a popup with an `ItemReference` has the item's icon before it in the tooltip of an Atlas passive, one that
links any other has none: checked on seven tooltips of the game (1.0.1.2.3). The icon is 35 pixels tall where a line is 29.5,
in its own proportions and colours. Other tooltips with such a link were not seen.

A definition links others, and densely: following the links from `Ignite` or
`Totem` reaches 126 of the 1171 popups. A link can name an id with no row (`Hits`,
`DNT`); it reads as plain text. Rows whose `Term` starts with `[DNT` are not in the
game.

## Game texts

A gem's tooltip words its rows as the game does. The labels and the value
templates are rows of `ClientStrings`, by `Id`, the only ones kept:

```
ItemDisplaySkillGemCastTime        "Cast Time"
ItemDisplaySkillGemCastTimeValue   "{0}s"
ItemDisplaySkillGemCooldownValueCount  "{0}s ({1} uses)"
PercentageOfBase                   "{0}% of base"
ItemDisplaySkillGemCriticalStrikeChance  "[Critical|Critical Hit] Chance"
ItemRequirementsLabel              "Requires: "
ItemDescriptionGemQualityStatDivider "\n<white>{Additional Effects From Quality:}"
ItemDescriptionActiveSkillGem      "Skills can be managed in the Skills Panel."
```

`TOOLTIP_STRINGS` in tooltip-core lists them all. "Category" (a support's
families) is `SupportFamilyDisplayString`.

Some texts are only in `ClientStrings2`, a second table of the same shape
(`Id`, `Text`): a granted skill's "Level {1} {0} (Max Level {2})"
(`ItemDisplayGrantsSkillModified`). The extractor reads both, `ClientStrings`
first, so an id in both keeps its `ClientStrings` text. An item's tooltip reads
the rest from `ClientStrings`: its row labels ("[Physical] Damage", "Item
Level"), the flask and charm rows, "Grants Skill: ...", and the advanced view's
"Prefix", "Suffix", "Implicit" (`UnifiedCraftingCategory*`) and "Unique"
(`ItemDisplayStringUnique`). The "T1" of a tier, the "I" of an implicit and
the "U" of a unique's mod are in neither: the game's client sets them, and so
does tooltip-core.

The gem tooltip's colours are not here, nor in `ItemFrameType` (its `Gem` row,
`[27,162,155]`, is the `gem` markup colour) or the game's `metadata/ui/*.ui`
files: tooltip-core measures the title, label and tag colours from the game.

## Anointment items

A notable's tooltip shows the items that anoint it onto an amulet, by icon. The
tree extractor gives a node's `recipe` as the items' `NameShort` (`Ire`, `Fear`).
An item's name and icon are its base's:

```
BlightCraftingItems.BaseItemType -> BaseItemTypes.Name ("Diluted Liquid Ire")
                                 -> BaseItemTypes.ItemVisualIdentity -> ItemVisualIdentity.DDSFile
                                    ("Art/2DItems/Currency/DistilledEmotions/DilutedDistilledIre.dds")
```

`Tier` (1-13) orders them, from the diluted ones to the potent ones.

## Art

The tooltip art is named by UI sprite, not by texture: a sprite is a rectangle
of a texture, and the index gives it. A passive header has three sprites per kind:

```
Art/2DArt/UIImages/InGame/{Normal,Notable,Keystone,Jewel}PassiveHeader{Left,Middle,Right}
```

The pin button in a tooltip's corner, as GGG's web tree draws it:

```
Art/2DArt/UIImages/Common/FourButtonPinFlat     the pin
Art/2DArt/UIImages/Common/FourButtonCloseFlat   the cross, once pinned
Art/2DArt/UIImages/Common/FourButtonPinFlatBg   the square under either, its frame a line on its left and bottom
Art/2DArt/UIImages/Common/4K/FourButtonPinFlat  the pin at 4K, outlined: what GGG's web tree draws
Art/2DArt/UIImages/Common/4K/FourButtonCloseFlat  the cross at 4K, outlined
```

The numbered options of a quest reward ("Select one option to allocate",
`ClientStrings` `PassiveSkillMultiSelectionNodePopupDescription`). No table names their
art; it is the atlas tree's, found by its look on the game's tooltips of 1.0.1.2.2. An Atlas
passive with a choice has the same rows under another text,
`PassiveSkillMultiSelectionReallocatableNodePopupDescription`:

```
Art/2DArt/UIImages/InGame/AtlasScreen/AtlasMultinodeButton             an option's row
Art/2DArt/UIImages/InGame/AtlasScreen/AtlasMultinodeNumberFrame        the box round its number
Art/2DArt/UIImages/InGame/AtlasScreen/AtlasMultinodeNumberFrameActive  the picked option's
Art/2DArt/UIImages/Common/GoldenNumber<n>                              the number, 1 to 15
Art/2DArt/UIImages/Common/GoldenNumber<n>Hover                         the picked option's, with a glow
```

The bands behind an item's mods and the gem of a desecrated one. No table names them; they were
laid over the game's tooltips of Eagle Spire, Heart of the Well and Blight Strap (1.0.1.2.2), where
they come out the same. Each band is its right end:

```
Art/2DArt/UIImages/InGame/SmartHover/HoverModBg        behind every mod of the advanced view, 84 x 28
Art/2DArt/UIImages/InGame/SmartHover/HoverModBgAbyss   behind a desecrated mod, in both views, 140 x 28
Art/2DArt/UIImages/InGame/SmartHover/HoverModBgBreach  behind a desecrated mod of the Genesis Tree, 140 x 28
Art/2DArt/UIImages/InGame/4K/VeiledItemSymbol          the green gem at both ends of the header (`VeiledItemSymbol` is its 44 px version)
```

The gem is 44 units tall on a header of 88, its middle 25 units from the tooltip's edge. A
band is as wide as its image on a line of 33 units and as tall as its lines, the line round it one
unit thin whatever its height. At the left end the game draws the same image turned by half a turn,
not mirrored. The dark band is one behind a group's lines at the left, over a desecrated mod's own,
and one behind each mod's at the right, where a desecrated one has its own alone. The purple marks are those of the
desecrated mods with a spawn weight on `breach_desecration`, all `GenesisTree*` (mod-extractor's
[DATA.md](../poe2-mod-extractor/DATA.md)); seen on one of them.

Two more images of an item's tooltip are in no table either, found by their look on the game's tooltips of
Soul Tether, Atziri's Rule and Temporalis (1.0.1.2.2):

```
Art/2DArt/UIImages/InGame/4K/VaalItemIcon              the mask at both ends of a Vaal unique's header (`VaalItemIcon` is its 44 px version)
Art/2DArt/UIImages/InGame/HinekoraForesightPopupIcon   the eye over the line of Hinekora's Lock, 372 x 236
```

The mask is on every unique of the `Vaal` (`UniqueOrigins`, item-extractor's `origin`), in the place and at the size of the gem. No
other origin has such an image. The eye is drawn 1.6 times as tall as the text; its line is `ClientStrings`
`ItemPopupHinekorasLockFunctionText`. The colour of a Vaal unique modifier's mark is the markup colour `vaalmutated`.

Beside them are the red ones of the Conquerors of Wraeclast (`CoWItemSymbol`, `HoverModBgCoW`),
which are not extracted: no data says which mods they mark.

A gem's tooltip, the set Path of Building's gem tooltip draws and gem-extractor
names in its `tooltipArt`:

```
Art/2DArt/UIImages/InGame/SmartHover/GemHoverTitle                      the title bar
Art/2DArt/UIImages/InGame/SmartHover/GemHoverTitleUnique                a lineage gem's
Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageEmpty   behind a gem with no hover image
Art/2DArt/UIImages/InGame/SmartHover/GemHoverModBg                      the band behind every other stat line
Art/2DArt/UIImages/InGame/ItemsSeparatorGem                             the line between sections (ItemFrameType Gem's Separator)
Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelSkillIconFrame           the frame around the icon
Art/2DArt/UIImages/InGame/SmartHover/GemHoverTab{Active,Inactive}{Left,Center,Right}   a tab, open and closed
Art/2DArt/UIImages/InGame/SmartHover/GemHoverDividerGreenBig            the line a row of tabs stands on
Art/2DArt/UIImages/InGame/SmartHover/HoverFrameGem                      the frame round the tooltip, nine slices of 17px
```

A support gem's skill boxes ("Supportable Skills", "Unsupportable Skills"),
which the game draws under its tooltip since 1.0.0.4.3; the sprites are in
1.0.0.3.3 already:

```
Art/2DArt/UIImages/InGame/SmartHover/SupportableBg                both boxes in one texture (1000 x 81)
Art/2DArt/UIImages/InGame/SmartHover/SupportableSkillIconBg       the square of a skill's icon, its line 2px in
Art/2DArt/UIImages/InGame/SmartHover/SupportableSubSkillIconMid   the line to a further skill, ├
Art/2DArt/UIImages/InGame/SmartHover/SupportableSubSkillIconBot   the line to the last one, └
```

`SupportableBg` holds both boxes side by side: the supported one, its title
bar with a tick, in the left half, the unsupported one with a cross in the
right. They sit at different places in their halves (the left box 30px in, the
right one 10px), so the extractor cuts each half to what is drawn in it, and
both come out 480 x 80, alike: a 10px shadow round a one-pixel frame line, the
title bar under the top line with the mark at x 24-37, a 30px body. They are
written as `SupportableBgSupportable` and `SupportableBgUnsupportable`, names
the game does not have (`art.gem.supportBox`). The rows of a box have no art:
the game shades every other one #161616, the others the body's #0a0a0a, measured
from its screenshots. The icon square is not extracted: the game draws its
line in the colour of the skill's name (`#847b61`, the markup colour
`bracketvalues`), not the sprite's own dark gold, so a renderer draws that
line itself, 2px in, where the sprite has it.

## Item frames

How an item's tooltip is framed is a table, `ItemFrameType` (17 rows in
1.0.0.3.3), one row per frame:

| Column | Meaning |
|---|---|
| `Id` | the frame: `Normal`, `Magic`, `Rare`, `Unique`, `Gem`, `Currency`, `Quest`, `Foil`, `Runic*`, ... |
| `HeaderSingle`, `HeaderDouble` | the stem of the header art behind a one-line and a two-line title |
| `DoubleLine` | whether the title takes two lines (rare, unique, foil) |
| `Separator` | the line between sections, a whole sprite name |
| `Color` | red, green, blue: the frame's colour, the item name's |
| `ColorMarkup` | the same colour as markup, `<rgb(170,158,130)>{` |
| `DisplayString` | a row in `ClientStrings`: the rarity's name |

A header stem is not a sprite: its three sprites add `Left`, `Middle` and
`Right` under `Art/2DArt/UIImages/InGame/`:

```
Art/2DArt/UIImages/InGame/ItemsHeaderCurrency{Left,Middle,Right}
Art/2DArt/UIImages/InGame/ItemsSeparatorCurrency
```

`Currency` is the frame of every currency item, augments included; its colour,
170,158,130, is the `currency` markup colour. Two rows name header art the
patch does not have: `DivinationCard` and `RunicSupporterFoil`, both PoE1's.
The package leaves out a frame any of whose sprites the UI image index lacks.
The `Hardmode*` columns and the `4K` and `Mobile/Hovers` copies of the sprites
are not read.

## Inline images

A text can carry an image in place of words: `<<support_context_spell>>` in a
skill's name. `<Props id="MarkupImages">` in `metadata/ui/uisettings.xml` maps
each mark to an image (195 of them): a UI sprite, or a DDS path
(`Art/2DArt/SkillIcons/GamepadActions/*.dds`). The 21 controller buttons
(`Controller/*`, not in the UI sprite index) are the console client's and are
left out:

```
support_context_spell   Art/2DArt/UIImages/InGame/SupportContextTriggerSpell
support_context_attack  Art/2DArt/UIImages/InGame/SupportContextTriggerAttack
```

A gem's own hover image stays gem-extractor's (`Gem.hoverImage`).

The index also has a `PassiveSkillScreenPassivePopupSeparator`. GGG's own web tree
draws no line between a keystone's stats and its flavour text, only a gap, so the
toolkit leaves it out.

The index has more passive headers the toolkit does not use: `Ascendancy`, `Oracle*`,
`Mastery` (PoE1's), `BreachTree*`, and 4K copies of each. Which header a node
draws is its frame's, `PassiveSkillTreeNodeFrameArt.Header` (`CharacterNotable`,
`AscendancySmall`, ...); a mastery, an attribute and a class start have no row.
`tooltip-core`'s `NODE_FRAMES` holds it, a test here held to the table. An item
frame's rarity is `ItemFrameType.Rarity`, set on `Normal`, `Magic`, `Rare` and
`Unique` only (`RARITY_FRAMES`).
