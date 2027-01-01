# Changelog

All notable changes to `@poe2-toolkit/tooltip-react` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [6.2.1] - 2027-01-01

### Fixed

- A passive's tooltip wrapped its lines too early: it is now as wide as the game's, `45em` in place of `32em`, unless
  `--poe2-tooltip-max-width` is set.

## [6.2.0] - 2027-01-01

### Added

- The icon of an item before its name in a line (`Span.item`), and the last lines of a tooltip (`Tooltip.foot`) (#188).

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

### Added

- `--poe2-tooltip-inset-top` and `--poe2-tooltip-inset-bottom`: what the app's fixed bars take of the window. `clipBounds`
  leaves it out, so the tooltips and their popups keep out from under them (#185).
- `--poe2-tooltip-scale`: the size of the whole tooltip with its popups, `1.5` for half as large again.
- "(?)" after a line that is no known modifier of the game (tooltip-core's `Span.unrecognised`), always, which says so in
  a popup under the pointer or on a tap. Its colour is `--poe2-tooltip-unrecognised-colour` (#182).

### Changed

- The lines of a tooltip are as far apart as the game's, 1.18 of the text on an item, 1.35 on a gem and 1.14 on a passive,
  not 1.3 on all (#145). `--poe2-tooltip-line-height` sets it. The labels at the edges ("Prefix", "T1") are larger, 0.69 of the text, and the
  bands behind them keep their width against the line (`5em` and `3em`).

### Fixed

- `useHoverTooltip`: a tooltip opened by a tap takes the finger, so its links, its "(?)" and its pin work on a phone. A tap on
  them went through it and closed it.
- The room round the separators, under the header, between the two lines of a title and between a gem's stats is the game's.
  `--poe2-tooltip-separator-height` is `0.49em` by default, not `13px`.
- The pattern of a header repeats at its own size, as in the game; it was stretched to the header's width (#158).
- The pin is drawn small beside the symbol of a header, as in the game, and no longer covers it (#143). The button keeps its size.

## [5.10.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.9.0] - 2026-12-30

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.8.0] - 2026-12-29

### Added

- `TooltipView` draws a quest reward's options (#133): numbered rows, the picked one lit, on the
  game's art. `--poe2-tooltip-option-dimmed` sets the filter on the others' art.
- `TooltipView` draws the marks of an item with a desecrated mod (#130): the green gem over both
  ends of the header and the band at both ends of the mod's lines, purple for a mod of the Genesis
  Tree (#140). `--poe2-tooltip-band-width` sets how far in the band reaches.
- `TooltipView` draws the dark bands of an item's advanced view (#137), one behind all the lines of
  a mod or of a group, and a mod's mark level with the middle of its lines (`Span.lines`). Such
  lines are in an element of their own, `poe2-tooltip__block`. `--poe2-tooltip-mod-band-width` sets
  how far in the dark band reaches. `TooltipText` draws them the same way.
- `TooltipView` draws the mask over both ends of a Vaal unique's header, and an image as tall as its
  `Span.imageHeight` says (#122): the eye of Hinekora's Lock.

### Changed

- A label at a line's edge has no dark box of its own where a band is behind it (#137).
- A line with a band at one of its edges keeps the margin of a line with a label, so the band never
  covers its text (#137).

## [5.7.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.6.0] - 2026-12-29

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.5.0] - 2026-12-27

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.4.0] - 2026-12-27

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

## [5.3.0] - 2026-12-26

### Changed

- No changes in this package: released with the rest of the toolkit at one version.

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

## [0.8.0] - 2026-12-22

### Added

- `useHoverTooltip` (#72): a tooltip on what the pointer or the focus is on in a view
  of a game panel, placed beside it (`placeTooltip`), held by Alt or its pin,
  no wider than the area it can be seen in. It was
  paperdoll-react's; skillpanel-react uses it too. Opened by a tap, it stays until a
  touch elsewhere, on iOS too.

## [0.7.5] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.12.

## [0.7.4] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.11.2.

## [0.7.3] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.11.1.

## [0.7.2] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.11: `itemSkillLines`, an item's "Grants Skill" lines outside its tooltip.

## [0.7.1] - 2026-12-21

### Changed

- Depends on `@poe2-toolkit/tooltip-core` 0.10: an item's "Grants Skill" lines of its mods and its definition, `augmentsFromLines`.

## [0.7.0] - 2026-12-21

### Changed

- Every tooltip is as wide as its text up to `--poe2-tooltip-max-width`
  (`32em`), its lines wrapping after, not only a gem's: a jewel's line on how
  it is used ("Place into an allocated Jewel Socket...") wraps as the game
  wraps it, where it drew the tooltip some 700px wide.
- `clipBounds` leaves the window's scrollbars out: its area is the root's
  client area (`document.documentElement.clientWidth`, `clientHeight`), not
  `innerWidth`, so a popup or a tooltip kept in it no longer ends under a
  vertical scrollbar.

## [0.6.0] - 2026-12-17

### Added

- `TooltipText` (#68): lines of the game's text outside a tooltip, a list of
  mods or a stat line beside a picker. Draws `markupLines`' output as a
  tooltip's body does, through the same CSS variables, with keyword and gem
  popups, and no frame, header or background.
- `TooltipText`'s `numbers` (#68): its numbers picked out (tooltip-core's
  `pickNumbers`), coloured through `--poe2-tooltip-number-colour` and
  `--poe2-tooltip-number-dash-colour`, each its line's colour until an app sets
  it. Needs `@poe2-toolkit/tooltip-core` ^0.8.0 (`pickNumbers`).
- `--poe2-tooltip-line-white-space` (#68): `nowrap` keeps each line on one
  line, for a list of mods. Unset, a line keeps its breaks and wraps as before.

## [0.5.0] - 2026-12-17

### Added

- A header's title keeps room from its caps, as the game's: a short name
  ("Jade Amulet") no longer touches their ornament (#63):
  `--poe2-tooltip-title-padding` (`1.5em`).
- A linked word's underline sits further below the letters, as on the game's
  tooltips (#63): `--poe2-tooltip-underline-offset` (`0.16em`) and
  `--poe2-tooltip-underline-thickness` (`0.08em`).
- `clipBounds(element)` and `EDGE_MARGIN` (#63): the part of the window an
  element can be seen in, the window cut down by every ancestor that clips its
  content, and the room kept from its edge. What the keyword popups are kept
  in; an app keeps its own tooltip there too (paperdoll-react does).
- `--poe2-tooltip-title-white-space` (#63): `nowrap` keeps a long name on one
  line, as the game does. Unset, it still breaks onto a second line.

### Fixed

- A header's title that breaks onto a second line is centred, each line under
  the other: it was set at the left (#63).

### Changed

- Needs `@poe2-toolkit/tooltip-core` ^0.7.0: the pin draws its 4K sprites
  (`art.pin.pin4k`, `close4k`).

## [0.4.0] - 2026-12-16

### Added

- A tooltip with a `subtitle` and header art (an item's, from tooltip-core's
  item tooltips, #40) draws both lines in the header made for two: a rare's
  name over its base. `--poe2-tooltip-header-double-height` (`64px`) sizes it.
- A span's `edge` (tooltip-core's advanced item view, #52) is drawn at its
  line's left or right edge in small type, apart from the line's text, in a
  margin the line keeps on both sides (so it never covers the text): the
  game's "Prefix" label and a mod's tier, each on a dark box
  (`--poe2-tooltip-edge-background`, classes `poe2-tooltip__edge--left` and
  `--right`). Build the item's tooltip with `advanced: pin.frozen` to switch
  it while Alt is held.
- `gemTooltip` (`GemPopup`): the tooltip of a gem a span links (tooltip-core's
  `Span.gem`, an item's "Grants Skill" line), which the app builds from its gem
  data; opened on the skill as a keyword's popup is, none while it gives
  `null`. Without it, the skill is only underlined.

### Fixed

- A tooltip set in Fontin's Italic, Bold or SmallCaps showed a gap where a
  word has "ffi" ("Su x" for "Suffix"): those cuts lack the ligature a
  browser sets by default. The tooltip now sets no common ligatures, as the
  game's text has none.
- A header or tab drawn in three parts showed a thin dark line where a cap
  meets the middle strip, at a zoom that leaves a cap's width at a part of a
  pixel. The strip now runs a pixel under each cap, drawn over it.
- An inline image in a line (a granted skill's icon, a support context mark)
  stays in the line under a page's reset that makes every image a block
  (Tailwind's preflight): its style says `display: inline`.

### Changed

- Depends on `@poe2-toolkit/tooltip-core` ^0.6.0 (`Span.edge`, `Span.gem`,
  `Tooltip.subtitle`).

## [0.3.2] - 2026-12-15

### Changed

- README: the install line has `@poe2-toolkit/ggpk`, which the example
  imports, and the example imports `iconFile` from the browser-safe
  `@poe2-toolkit/ggpk/icon-file`.

## [0.3.1] - 2026-12-15

### Changed

- Depends on tooltip-core 0.5.0, whose gem tooltips add a support's "Support
  Requirements" and "Requires: Level" rows (#42, #45). Nothing changes in the
  component.

## [0.3.0] - 2026-12-15

### Added

- `TooltipView` draws a support gem's skill boxes (`tooltip.panels`, #44) side
  by side under the body, of one height, with the game's art (the box with its
  title bar and mark, the branch lines), each icon framed in its name's colour,
  every other row a shade lighter; without the art, a plain border and the marks as text.
  Laid out in the game's unit, a pixel of its art, 1/22.6 of the font size
  (measured from its screenshots: capitals 16 units tall), the spacing
  measured the same way. Restyled by `--poe2-tooltip-panel-border` and
  `--poe2-tooltip-panel-stripe`.
- The frame round a gem's tooltip (`tooltip.border`), drawn in nine slices over
  its edge (`--poe2-tooltip-border-outset`).
- Both need `@poe2-toolkit/tooltip-core` with `panels` and `border`.

## [0.2.1] - 2026-12-15

### Fixed

- A click inside the tooltip (the pin, a tab, a linked word) no longer bubbles
  to what the tooltip sits in: in a planner it opened the item tile under it,
  through a portal too, as React bubbles events to the component's parents.

### Changed

- Requires `@poe2-toolkit/tooltip-core` `^0.3.0`.

## [0.2.0] - 2026-12-14

### Added

- A gem's tooltip from tooltip-core (#40): the one-image title bar with the
  gem's icon and first tag, the art behind the tooltip, the separator art
  between sections, the stat line band, line breaks inside a line, and the tabs
  the game shows one at a time (a gem's skills, a skill's stat sets), drawn with
  the game's tab art on its line, and the game's inline images in a line
  (`<<support_context_spell>>`). CSS variables for each
  (`--poe2-tooltip-max-width`, `--poe2-tooltip-tab-height`, ...). A node's and
  a keyword's tooltip draw as before.

## [0.1.3] - 2026-12-14

### Fixed

- A keyword popup stays inside the part of the window its tooltip is seen in:
  the window, cut down by every ancestor that clips its content (a scrolling
  panel). It used to keep only to the window, so a tooltip in a panel had its
  popups covered by the panel's neighbours. A popup wider than that area is
  held to its width.

## [0.1.2] - 2026-12-14

### Fixed

- An anointment item's name, shown on a tap, closes again: a tap anywhere else
  closes it, a tap on another icon moves it there, and only one shows at a time.
  It used to stay until the same icon was tapped again, one per icon.

## [0.1.1] - 2026-12-14

### Changed

- A keyword popup's background is opaque (`#000`), so a nested popup on a phone
  no longer shows the text under it. `--poe2-tooltip-popup-background` still
  sets another.

## [0.1.0] - 2026-12-14

### Added

- `TooltipView`: draws a tooltip from `@poe2-toolkit/tooltip-core` with the
  game's header art, a notable's anointment items by the title,
  each run of text in the game's colour, and a
  keyword's popup while the pointer or the focus is on the word (#40). Colours,
  font, background and sizes are CSS variables; the app's own content goes in
  as children.
- `spanColour`: the CSS colour a span is drawn in.
- A keyword popup stays inside the window (moved left, or above its word, never
  wider than the window), keeps a gap from its word, has a nearly opaque
  background, and stays 200 ms after the pointer leaves the word. `--poe2-tooltip-title-size`
  sizes the title, `--poe2-tooltip-font-size` the tooltip and its popups (a popup
  opened from the title no longer takes the title's size).
- An anointment item's name shows in a small box on a tap, for a touch screen.
- `useTooltipPin` and `TooltipView`'s `pin` prop: the game's way to keep a
  tooltip open. Alt (Option) holds it still so the pointer can reach it; the pin
  button keeps it open and turns into a cross that closes it, as Escape does.
