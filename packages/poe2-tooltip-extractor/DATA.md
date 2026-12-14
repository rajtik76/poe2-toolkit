# Where the tooltip data lives

What `@poe2-toolkit/tooltip-extractor` reads, and how. Patch 1.0.0.3.3.

| Source | Kind | What it gives |
| --- | --- | --- |
| `metadata/ui/uisettings.xml` | file, UTF-16LE XML | the game's UI settings; its `MarkupColours` block maps each markup tag to a colour |
| `KeywordPopups` | table, 1171 rows | the popup an underlined word opens |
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

Which colour a part of a tooltip is in (a passive's name, its stat lines) is the
client's decision, not the data's. `tooltip-core` sets it, by these ids.

## Keyword popups

| Column | Meaning |
| --- | --- |
| `Id` | the key a link names: `[Hit|Hits]` links `Hit`, `[Fire]` links `Fire` |
| `Term` | the popup's title; empty when the popup shows an item or a modifier |
| `Definition` | the popup's text, with markup: links, `<tag>{...}`, `<rgb(r,g,b)>{...}`, `<font:'fontin'>{...}`, inline icons `<<ExpedRuneFire>>`; paragraphs split by a blank line (CRLF) |
| `ItemReference` | `KeywordPopupItemReference`: the item a popup without a title shows (214 rows) |
| `ModReference` | `KeywordPopupModReference`: the modifier such a popup shows (37 rows) |

A definition links others, and densely: following the links from `Ignite` or
`Totem` reaches 126 of the 1171 popups. A link can name an id with no row (`Hits`,
`DNT`); it reads as plain text. Rows whose `Term` starts with `[DNT` are not in the
game.

## Art

The tooltip art is named by UI sprite, not by texture: a sprite is a rectangle
of a texture, and the index gives it. A passive header has three sprites per kind:

```
Art/2DArt/UIImages/InGame/{Normal,Notable,Keystone,Jewel}PassiveHeader{Left,Middle,Right}
Art/2DArt/UIImages/InGame/PassiveSkillScreenPassivePopupSeparator
```

The index has more passive headers the toolkit does not use: `Ascendancy`, `Oracle*`,
`Mastery` (PoE1's), `BreachTree*`, and 4K copies of each. Which header a node
kind draws is the client's choice; `tooltip-core`'s `NODE_FRAMES` holds it.
