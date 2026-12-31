/** The tooltips sheet's "How it works" notes: one per package of the chain, each pointing at its README and source. */

import type { HowItWorks } from './howItWorks';

export const TOOLTIP_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "tooltip-extractor reads what every tooltip shares: the game's text colours from uisettings.xml, the keyword popups from KeywordPopups, the header and gem art as UI sprites, the anointment oils with their icons, the ClientStrings (and ClientStrings2) a gem's, an augment's and an item's rows are worded with, and the item frames of ItemFrameType (an augment's is Currency, an item's its rarity's), the names of the jewels' sizes by their radius (jewelRadii, from PassiveJewelRadii), and the art of an item's marks (art.item: the gem and the bands of its mods, the mask of a Vaal unique, the eye of Hinekora's Lock).",
  pkg: 'poe2-tooltip-extractor',
  readme: 'the-contract',
  source: 'index.ts',
  also: [
    { label: 'Where the data lives (DATA.md)', path: 'packages/poe2-tooltip-extractor/DATA.md' },
    { label: 'Anointment oils (DATA.md)', path: 'packages/poe2-tooltip-extractor/DATA.md#anointment-items' },
  ],
};

export const TOOLTIP_CORE_HOW_IT_WORKS: HowItWorks = {
  text: "buildTooltip takes a passive or a quest's reward by its skill id, with tree-core's tree that has it and the build whose pick it shows, and reads its name and stat lines with the game's markup into runs of text, each with the colour of its part and, for an underlined word, the key of its popup. It picks the header by the node's kind and the oils shown by the title from the node's anointment recipe; a popup is built the same way, when it opens. A gem's tooltip takes the gem's id and gem-extractor's data that has it: its rows worded with the game's ClientStrings, its stat lines on the band, and its skills and stat sets as the tabs the game shows one at a time. What corruption (levelFromCorruption) and the character's modifiers (levelFromGlobalModifiers, summed by the app) change of its level has a row each under it, \"+3 Levels from Global Modifiers\"; what it requires stays its own level's. An augment's tooltip takes the augment's id and rune-extractor's data that has it: in the currency frame, its stack size, type and limit, the level it requires, Socket-bound, its effects, its flavour text and its description, as the game lays them out; socketed drops what a socket's tooltip lacks (and given the item's slots, the other slots' lines), bonded adds the bonded effects the game shows only on the item. A support's \"Requires: Level 65\" row reads its requirement, as a skill gem's, and shows above level 1 only: Seraph's Heart has none, as in the game. A support's \"Support Requirements: +5 Int\" row comes from gem-extractor's supportRequirement; the number the game adds in brackets, the points every socketed support takes, belongs to the character: gem-extractor's supportBrackets counts it from the sample character's socketed supports here, and the tooltip takes it as supportBrackets. A support gem's tooltip ends in the boxes of the player's skills it does and does not support, split by gem-extractor's supportPanel: here a sample character's, since the explorer has no player. Of any of them, checkTooltip and the tooltip's problems say what is wrong or not certain about the input, and showProblems writes it in the tooltip. An item's tooltip takes the ids of its base and its unique, item-extractor's items that have them and the mods it names from mod-extractor: the frame of its rarity, its class line, the properties with its quality and local mods applied as Path of Building applies them, the values of its mods raised by the item's kind of quality and by its mods that raise others, added up (itemModIncreases gives the percent of each, rolledValues the rolls behind a shown value), the requirements, the skill it grants, its implicits at their range (a base's own, through mod-extractor's descriptions in the game's order), a unique's flavour text, a flask's or a charm's rows. advanced shows the game's Alt view: each mod on its own as value(range), Implicit, Prefix, Suffix or Unique at the left, the mark or the tier (counted by mod-extractor's gameTier) at the right, each on the game's dark band: one for a group at the left, one for a mod at the right, however many lines it has (Span.lines). Holding Alt here turns it on too. A unique's mods are not in the game's data (they are the server's), so a unique shows what the data has; one from a definition an app supplies (itemInstanceInput with data.uniques) shows its own implicits, its mods with the definition's ranges where they are not the mod's own, and its text lines after them, its properties computed from its mods as a rare's. A skill a mod of the item grants (mod-extractor's grantedSkills) gets its own \"Grants Skill\" line after the base's; a skill the definition names that no mod of the game's data gives (a skill line: Grasp of Undeath's Mana Drain) replaces the base's, named from gem-extractor's gems (data.gems). A mod, a skill or an augment the data does not have, or a level or a quality a gem does not have, is left out and listed in the tooltip's problems with the reason; checkTooltip gives the same list without a tooltip to draw, and showProblems writes a placeholder in its place. itemSkillLines gives those \"Grants Skill\" lines on their own, for an app that writes an item's lines outside its tooltip. The text the game copies of an item (Ctrl+C) names no augment in its sockets, only the lines they add, marked \"(rune)\": augmentsFromLines reads them back, as Path of Building does, as every combination of the augments socketProblem lets in whose lines, summed as the tooltip sums them, are those lines.",
  pkg: 'poe2-tooltip-core',
  readme: 'usage',
  source: 'buildTooltip.ts',
  also: [
    { label: 'The game markup', path: 'packages/poe2-tooltip-core/README.md#the-games-markup' },
    { label: "A gem's tooltip", path: 'packages/poe2-tooltip-core/README.md#a-gem' },
    { label: "An augment's tooltip", path: 'packages/poe2-tooltip-core/README.md#an-augment' },
    { label: "A support's skill boxes", path: 'packages/poe2-tooltip-core/README.md#a-supports-skill-boxes' },
    { label: "An item's tooltip", path: 'packages/poe2-tooltip-core/README.md#an-item' },
    { label: 'What is wrong with the input', path: 'packages/poe2-tooltip-core/README.md#what-is-wrong-with-the-input' },
    { label: 'The advanced view (Alt)', path: 'packages/poe2-tooltip-core/README.md#the-advanced-view-alt' },
  ],
};

export const TOOLTIP_REACT_HOW_IT_WORKS: HowItWorks = {
  text: 'TooltipView draws it: the header art with the title over it, every run in its colour through a CSS variable, on an item with a desecrated mod the green gem over both ends of the header and the green band behind the lines of that mod (purple for one of the Genesis Tree), on a Vaal unique its mask in the place of the gem, a popup on hover or focus kept inside the window, and the pin. Holding Alt freezes the tooltip so the pointer can reach it.',
  pkg: 'poe2-tooltip-react',
  readme: 'usage',
  source: 'TooltipView.tsx',
  also: [{ label: 'Keeping a tooltip open', path: 'packages/poe2-tooltip-react/README.md#keeping-a-tooltip-open' }],
};

export const TOOLTIP_HOW_IT_WORKS = [TOOLTIP_EXTRACTOR_HOW_IT_WORKS, TOOLTIP_CORE_HOW_IT_WORKS, TOOLTIP_REACT_HOW_IT_WORKS] as const;
