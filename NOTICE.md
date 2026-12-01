# NOTICE

poe2-toolkit - Copyright (c) 2026 Vladislav Rajtmajer, licensed under the MIT
License (see [LICENSE](./LICENSE)).

## Third-party software

This toolkit depends on **[pathofexile-dat](https://github.com/SnosMe/poe-dat-viewer)**,
Copyright (c) SnosMe, licensed under the MIT License. `@poe2-toolkit/ggpk` uses it to
fetch and decode the official Path of Exile 2 GGPK / patch-server bundles.

## Path of Building Community

Much of the toolkit's behaviour follows
**[Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2)**:
the passive tree export, allocation and pathing rules, node sizes, gem formulas and
stat description handling. Path of Building served as the reference for how these
should behave and as a check that the results match. No Path of Building code is
included; everything here is an independent implementation in TypeScript.

Thank you to the Path of Building Community maintainers and contributors for their
work.

## Path of Exile 2 and Grinding Gear Games

This is an unofficial, fan-made project. It is **not** affiliated with, endorsed
by, or sponsored by Grinding Gear Games.

"Path of Exile" and "Path of Exile 2" are trademarks of Grinding Gear Games. All
game content, data, and art are the property of Grinding Gear Games.

This toolkit ships **code only**: it contains no game data and no art. It reads
data at run time from the official patch server (or a user's own game files),
decodes it, and hands it back to the caller. Nothing derived from the game is
stored in this repository.

Thank you to Grinding Gear Games for making Path of Exile 2.
