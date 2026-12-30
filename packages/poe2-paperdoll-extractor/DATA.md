# The paper doll: where the data lives

How the equipment panel is put together from the game's files, what is in
them, what is not, and how the rest was measured. Checked on patches 1.0.0.4.3
and 1.0.0.5.2.

## At a glance

```mermaid
flowchart LR
    layout["<b>ItemBoxPaperDollInventoryLayout</b><br/>10 equipment slots: size, place"]
    inv["<b>Inventories</b><br/>slot ids"]
    art["<b>InventoryPanel/*.dds</b><br/>panel, frames, tabs"]
    measured["<b>measured</b><br/>flasks, charms, tabs, small slots"]

    layout --> inv
    layout -. "offset onto the art" .-> art
    measured --> art
```

## Sources

| Source | Kind | Used for |
|---|---|---|
| `ItemBoxPaperDollInventoryLayout` | table | the ten equipment slots: size in cells, place in pixels, the cell |
| `Inventories` | table | the slot's id (`Helm1`) |
| `Art/Textures/Interface/2D/2DArt/UIImages/InGame/InventoryPanel/` | files | the panel and its pieces, each with a `4K/` variant |
| `.../InGame/InventoryPanelWeaponSwapMini.dds`, `.../InGame/4K/...` | files | the small slot of the other weapon set |

Not used: `BuildPlannerInventories` (the slots of the game's build planner,
`Weapon1`-`3`, `Offhand1`-`3`, `Flask1`, `Trinket1`, `Ring3`, ..., without
places) and `Data/Balance/*.datc64` of other inventories.

## The layout table

`ItemBoxPaperDollInventoryLayout` has one row per equipment slot. dat-schema
names the columns read here since dat-schema#273; what they mean was read from their
values:

| Column | Type | Meaning | Helm1 |
|---|---|---|---|
| 0 `Inventory` | row of `Inventories` | the slot | `Helm1` |
| 1, 2 | i32 | a place in some grid of cells (not read) | 6, 0 |
| 3 `Width`, 4 `Height` | i32 | size in cells | 2, 2 |
| 5 `X`, 6 `Y` | i32 | place in pixels at the 1600 px reference height | 407, 136 |
| 7 `CellSize` | i32 | a cell in pixels, 78 on every row | 78 |
| 8 | bool | `true` on every row (not read) | true |

The ten rows:

| Inventory | Width x Height | X, Y |
|---|---|---|
| `BodyArmour1` | 2 x 3 | 407, 312 |
| `Weapon1` | 2 x 4 | 101, 156 |
| `Offhand1` | 2 x 4 | 713, 156 |
| `Helm1` | 2 x 2 | 407, 136 |
| `Amulet1` | 1 x 1 | 599, 292 |
| `Ring1` | 1 x 1 | 293, 389 |
| `Ring2` | 1 x 1 | 599, 389 |
| `Belt1` | 2 x 1 | 407, 564 |
| `Gloves1` | 2 x 2 | 215, 486 |
| `Boots1` | 2 x 2 | 599, 486 |

The same arrangement is the PoE1 panel's, and the table has nothing for the
flasks, the charms, a third ring or the second weapon set.

## The art

`InventoryPanel/InventoryPanelUpperBackground.dds` (980 x 764, `4K/` 1320 x
1028) is the PoE2 panel, the equipment slots' frames drawn in. Two others are
not: `InGame/4K/InventoryPanelUpperBackground.dds` (1320 x 988) is PoE1's,
with five flask slots, and `ConsoleNew/CharacterMenu/PaperdollInventoryBg.dds`
the console's.

The 1x art is at the reference scale: a cell of the table is 78 of its pixels.
Item art is drawn at the 4K scale (about 105 px a cell), as the `4K/` panel is.

| Piece | File | 1x size |
|---|---|---|
| life flask's frame | `InventoryPanelPotionLifeLeft` | 128 x 176 |
| mana flask's frame | `InventoryPanelPotionManaRight` | 128 x 176 |
| the charms' frame | `InventoryPanelCharmSlots3x1` | 256 x 96 |
| the charms' large frame, two rows | `InventoryPanelCharmSlots3x2` | 256 x 176 |
| a limb's slot | `InGame/Incursion2/ImplantTable/ImplantInventoryHand1`, `Hand2`, `Leg1`, `Leg2` | 68 x 68 |
| a locked charm | `InventoryPanelCharmBlocker` | 88 x 88 |
| weapon set tabs | `InventoryPanelWeaponSwap1Active`, `1Inactive`, `2Active`, `2Inactive` (`3...` for a third set) | 56 x 48 |
| other set's slot | `InGame/InventoryPanelWeaponSwapMini` (its 4K variant in `InGame/4K/`, 112 x 188) | 84 x 140 |

## What no file places

The bundles hold 128 `.ui` files, none of the inventory panel (the bundle
index lists every path: `pathRepsBundle`, read with `unpackPaths`). The
inventory's layout is in the game's code. So these were measured on the game:

- a screenshot of the panel at 3440 x 1440, where the UI is at 0.9 of the
  reference;
- each piece's art scaled to 0.9 and matched against it at its least squared
  difference, its frame's edge only where an item covers its middle.

The panel's top strip found the panel on the screenshot (7, 94); each piece's
place on the art is its place on the screenshot less that, over 0.9:

| Piece | x, y on the art | match |
|---|---|---|
| the layout table's slots | the table's x + 1, its y - 74 (Helm1: 407, 136 on the table, 408, 62 on the art) | the ten frames' centres, within 1.5 px |
| life flask's frame | 232, 577 | sharp |
| mana flask's frame | 617, 577 | sharp, on its border alone; not the life flask's mirrored about the panel's middle (619), 2 px off |
| the charms' frame | 361, 616 | sharp, on its border alone |
| set tabs over the weapon | 131 and 179, 48 | sharp; each tab's art has a transparent edge with its shadow, so the two 56 px boxes overlap by 8 px where the drawn tabs do not |
| set tabs over the off hand | 743 and 790, 48 | sharp |
| other set's small slots | 2 and 864, 70, 112 x 188 | drawn at the 4K art's size (its texture, 112 x 188) in the panel's pixels, not the 1x art's (84 x 140): the 1x art matched at 8 and 867 but left a gap the game does not have; the 4K art matches on both sides, on both screenshots |

A flask's slot (1 x 2 cells) and the charms' (3 x 1) are centred on the
inside of their frame's border, not on the frame's art: the art carries an
ornament on one side and a transparent margin on the other. The inside, from
each column's and row's brightness in the art (the border is bright, the
inside dark):

| Frame art | size | inside the border | its middle |
|---|---|---|---|
| `InventoryPanelPotionLifeLeft`, `...ManaRight` | 128 x 176 | 22, 7, 76 x 152 | 60, 83 (the art's is 64, 88) |
| `InventoryPanelCharmSlots3x1` | 256 x 96 | 7, 7, 232 x 74 | 123, 44 (the art's is 128, 48) |

The flasks' art matched on the screenshot (an Ultimate Life Flask and
Lavianga's Spirits, each at its 1 x 2 cells) sits at 253.3, 582.2 and 637.8,
582.2: the slots are at 253, 582 and 638, 582.

### The charm slots past the third

The `Charm` keyword (`KeywordPopups`) says the slots are "capped at 3", but the
art has a frame of two rows, and a screenshot of the game (a Chinese client, #104)
shows it: six is the most the panel can hold. What adds the slots are three stats:
`local_charm_slots` and `local_additional_charm_slots` of a belt, `num_charm_slots`
of anything (mods, passives, `SoulCoreStats`: Rune of Liberation, Idol of Maxarius).

The screenshot is scaled down (the panel at 0.896), so the frame was placed by its
lines: at 3, 82 and 162 px of the art, they fall on 582, 661 and 741.5 of the panel,
the frame at y 577 to 579 and x 361 to 363. The flasks measured on the same shot come
out 1 px right of and 1.5 px below their known places, so it is taken at 361, 577: the
small frame's x, the flasks' y and height. Not seen: a panel of four or five slots, so
from which slot on the large frame shows (taken: the fourth), and what the six like
stone tiles in the slots of that screenshot are (no art of the panel's).

### The Transcendent limbs

`Inventories` has `IncursionArmLeft`, `IncursionArmRight`, `IncursionLegLeft` and
`IncursionLegRight`, and the item classes `IncursionArm` and `IncursionLeg` go in
them. The game's `KeywordPopups` say a Transcension Device replaces a body part, and
that the limb is lost on resurrection: no item or passive opens a slot. The items' own
art is a stand-in (`Art/2DItems/Maps/TempleMap.dds`); the panel shows the pictures
above.

A screenshot with one arm and two legs (#104, the panel at 0.897) shows only the
slots that hold a limb. Each picture matched on it, moved by what the flasks are off
there:

| Piece | x, y on the art | match |
|---|---|---|
| an arm alone | 151, 456 | drawn at its own size, its middle the gloves' |
| two legs | 758; 426 and 486 | at their own size, `Leg1` over `Leg2`, their middle the boots' |

Two arms, and a leg alone, were not seen: they are placed as the other pair is. Which
picture is the left limb's no table says: the first is taken for it.

### The runes on the body

`ChakraSlots` (`Id`, `ItemClass`, a row in `ItemClasses`) has the five sockets the Martial Artist's Runic
Meridians (`enable_chakras`) gives: a helmet's, two of a body armour, gloves' and
boots'. The game's own item data numbers them the same way: a character's runes there
are in the inventory `Chakra` at 0 to 4 (raw items on poe.ninja, 1.0.1.2.2), a helmet's
rune at 0, a boots' at 4. A character that gave the passive up still has its runes
there.

What goes in one is `SoulCores.CanSocketInMartialArtistSlots` (rune-extractor's
`canSocketInMartialArtistSlots`) and a line for the socket's item class, for armour or
for all equipment: 70 to 75 runes a socket.

The art is `InGame/MonkChakraOpenButton`, the sign alone, over the frame of a small button,
`Common/FourIconButtonNormal` (`Hover`, `Pressed`), and `InGame/MonkChakraBG`, which has the five
empty sockets drawn in. On screenshots of the game (#169, the panel at 0.902) the
button is at 52, 662 and the panel at -322, 745, its drawing matched at a correlation of
0.96. The frame is the best of
1057 small square sprites matched on the button's border, on the sign's own middle. The sockets were found in the art itself, by the empty socket's ring. The game's
button says "Show Tattooed Runes" and "Hide Tattooed Runes" (`ClientStrings`). Whether
it is there without the passive was not seen.

### The third weapon set

`Inventories` has `Weapon3` and `Offhand3`, and the art a third tab
(`InventoryPanelWeaponSwap3Active`, `...Inactive`). A screenshot of a
character with three sets (859 x 648, the panel at 0.9, found by its art's
bottom statues at -11, -36) shows the panel of three: the tabs further apart,
still centred over the slots, and two small slots a side, under each other:

| Piece | x, y on the art |
|---|---|
| tabs over the weapon | 110, 157, 204; 48 |
| tabs over the off hand | 721, 769, 816; 48 |
| small slots | 2 and 864; 70 and 233 |

Matched on their art, the small slots' at the 4K texture's size as on the
panel of two.

### The third ring

`Inventories` has `Ring3`, the ring the Ritualist's Unfurled Finger gives, and
no layout row places it. The panel's art leaves an empty place over the left
ring, mirroring the amulet over the right one, and a screenshot of an older
panel (a Reddit post, "what is this slot for") shows the third ring's frame
there: the same column as the left ring, the amulet's row. Its frame,
`InventoryPanelRingSlot` (100 x 100, 132 x 132 at 4K), is drawn centred on the
slot, as the panel's art draws the others'. The place is the left ring's x and
the amulet's y of today's layout table (`source: 'inferred'`), not measured on
the current panel.

### Sockets

How the game draws an item's augment sockets is in its code too. The empty
socket is the UIImages sprite `Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty`:
62 x 62 px at the top left of its 72 x 72 texture (`art/uiimages1.txt` gives
the rect), the ring itself 60 px. rune-extractor's `ui/socket-empty.png` is the
whole texture; the sprite is what the game draws.

Matched on the same screenshot (the ring only, at scales 0.85 to 0.95 of the
shot's 0.9): every ring fits best at 0.9, so the game draws the sprite at its
own size. On a crossbow and a body armour with two sockets and a helmet with
one:

| Item | ring centres on the art | art centre |
|---|---|---|
| crossbow (Weapon1) | 139.4 and 217.2, 232.7 | 180, 238 |
| body armour | 444.9 and 522.7, 350.5 | 486, 355 |
| helmet | 483.8, 136.1 | 486, 140 |

So the sockets sit 78 px (a cell) from centre to centre, their centre 2 px left
of the art's and 5 px above it.

Jewel sockets have art of their own, under the same folder: the ring
`Art/2DArt/UIImages/InGame/JewelSocketEmpty` and a fill for each jewel,
`JewelSocketFilledRed`, `Green`, `Blue` and `Diamond`, each 62 x 62 within a
72 x 72 texture as the socket ring (`art/uiimages1.txt`). The game draws the
ring and the fill over it. No table says which jewel shows which fill:
`CustomSocketArt` names none of these sprites. The extractor lists them by
hand, Ruby red, Emerald green, Sapphire blue, Diamond its own, as the trade
site shows Tabula Rasa (#73); the fill of a Time-Lost jewel is not known. A
listed sprite the patch lacks stops the build, as the ring does.
Tabula Rasa's six sit in a block of two by three, a cell apart, as the augment
sockets do; the screenshots show no winding (a jewel socket is not linked).

Three sockets do not make a row: on another screenshot (a staff, gloves, boots
and a body armour with three each) the game draws two to a row and the third
under the second, a cell below, the three centred on the art as a block of
two by two. A staff one cell wide gets two columns too, but its two sockets
without a third sit one under the other, a cell apart, on a unique as on a rare
one, where a bow, a crossbow and a helmet have them side by side. The fourth, under the
first, follows the winding order; no item with four was on a screenshot.
