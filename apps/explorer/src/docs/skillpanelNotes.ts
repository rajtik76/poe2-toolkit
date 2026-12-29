/** The skills sheet's "How it works" notes: the window, the rules of a skill, the scene, the view. */

import type { HowItWorks } from './howItWorks';

export const SKILLPANEL_HOW_IT_WORKS: readonly HowItWorks[] = [
  {
    text: "skillpanel-extractor reads the window's art off the game's sprite index, each sprite's size with it. No file places any of it, so every place was measured on the game's window, each sprite moved over a screenshot to where it differs least (source: 'measured'). What the game was not seen with, a second command of a minion and a lineage support in a socket, says 'inferred'.",
    pkg: 'poe2-skillpanel-extractor',
    readme: 'data-the-window-skillpaneldata',
    source: 'buildSkillPanel.ts',
    also: [{ label: 'Which sprite is what, and how the places were measured (DATA.md)', path: 'packages/poe2-skillpanel-extractor/DATA.md' }],
  },
  {
    text: "gem-core has a skill as the player does: its gem, level and support sockets. supportProblem says why a support does not go in one: it supports neither the skill nor a further skill it grants, or the skill has another support of its category. A meta gem (Blasphemy, Spell Totem) takes skill gems in its sockets too, those its own rule in the data allows, and the supports of any of them. characterSupportProblem adds the character's limits: the copies of a lineage support it may have (one, or lineageLimit), and the Kalguuran supports its level allows.",
    pkg: 'poe2-gem-core',
    readme: 'which-support-goes-in-a-socket',
    source: 'skills.ts',
  },
  {
    text: "A skill an item or an ascendancy grants is no gem, so no Jeweller's Orb adds a socket to it: grantedSocketCount gives 2 from level 1 of the skill, 3 from 10, 4 from 15 and 5 from 20; for an item's skill, from the highest level the item allows. An item says its skill's level; grantedSkillLevel gives an ascendancy's, the highest whose required level the character has.",
    pkg: 'poe2-gem-core',
    readme: 'a-skill-an-item-or-an-ascendancy-grants',
    source: 'granted.ts',
    also: [{ label: 'Where the numbers are, and what was checked in the game (DATA.md)', path: 'packages/poe2-gem-extractor/DATA.md#support-sockets-of-a-granted-skill' }],
  },
  {
    text: 'supportCapacity counts the supports of each attribute over all the skills, one allowed per 5 points: "Str (4/4), Dex (0/9), Int (4/8)".',
    pkg: 'poe2-gem-core',
    readme: 'support-gem-capacity',
    source: 'character.ts',
  },
  {
    text: "buildScene puts the skills in the window, a row each, expanded or collapsed: the icon with the light of a skill that is on, the skill's own socket (its gem's item art, or the crossed weapons of an item's skill and the clover of an ascendancy's), and in each support socket the ring, the support's item art and the ring over it; a meta gem's rings are gold. A minion's command is a band of its own between the head and the sockets, and a free slot a row with nothing in it. The level is the one the skill works at: its own with corruption's and the character's modifiers' (levelFromGlobalModifiers, summed by the app), in blue where they change it. The stat box is empty: the game shows its damage there, which the toolkit does not compute.",
    pkg: 'poe2-skillpanel-scene',
    readme: 'the-scene',
    source: 'scene.ts',
  },
  {
    text: "SkillPanelView draws the scene at any width and nothing else, the rows scrolled under the window's frame. A support is dragged to another socket and a skill to another slot, its supports with it: the places that take it are marked, any other says why not (gem-core's moveProblem and skillMoveProblem), and moveSupport and moveSkill change over what the two hold; swapSocketedSkill does it between a slot and a meta gem's socket. A skill of an item or an ascendancy stays where it is, as in the game; an app whose skills have an order of the player's own lets it move with moveGranted. A skill's, a command's and a support's tooltip shows beside it through tooltip-react's useHoverTooltip, as the paper doll's do.",
    pkg: 'poe2-skillpanel-react',
    readme: 'what-it-draws',
    source: 'SkillPanelView.tsx',
  },
];
