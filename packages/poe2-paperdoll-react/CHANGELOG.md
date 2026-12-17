# Changelog

All notable changes to `@poe2-toolkit/paperdoll-react` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0]

### Added

- The package (#63): `PaperdollView` draws paperdoll-core's scene: the
  panel's art, each item's art in its slot, its sockets (the ring, the
  augment's socket art, or its own art where the game names none), the locked
  charm slots, the weapon set tabs (`onWeaponSet`) and the other set's items
  in the small slots. An item's tooltip on its art and a socketed augment's on
  its socket, by pointer or focus, through tooltip-react (`TooltipView`, held
  with Alt or the pin as `useTooltipPin` holds it). `onSelect` for a click
  on an item or a socket. Drawn at any `width`, the
  4K art with `hiRes`.
