/**
 * The short tours the detail panel shows before anything is picked. Each walks its sheet's tabs in order, one line a
 * tab, and points to the README section with the rest, so the depth stays in the toolkit's own docs.
 */

import { AUGMENT_TABS } from '../augments/augmentTabs';
import type { AugmentTabKey } from '../augments/augmentTabs';
import { GEM_TABS } from '../gems/gemTabs';
import type { GemTabKey } from '../gems/gemTabs';
import { STAGE_TABS } from '../inspector/StagePanel';
import { ITEM_TABS } from '../items/itemTabs';
import { MOD_TABS } from '../mods/modTabs';
import type { ModTabKey } from '../mods/modTabs';
import { PAPERDOLL_TABS } from '../paperdoll/paperdollTabs';
import type { PaperdollTabKey } from '../paperdoll/paperdollTabs';
import { TOOLKIT_REPO } from '../shell/links';
import { SKILLPANEL_TABS } from '../skillpanel/skillpanelTabs';
import type { SkillpanelTabKey } from '../skillpanel/skillpanelTabs';
import { TOOLTIP_TABS } from '../tooltips/tooltipTabs';
import type { TooltipTabKey } from '../tooltips/tooltipTabs';
import type { Tab } from '../ui/Tabs';

export interface Intro {
  text: string;
  /** The sheet's tabs, each with the line that says what it shows. */
  tabs: readonly (Tab<string> & { line: string })[];
  /** The README section with the full story: its URL and its title. */
  link: { href: string; label: string };
}

/** The root README's section that draws the whole toolkit. */
export const INTRO_README = { anchor: 'how-it-fits-together', label: 'How it fits together' } as const;

export function introReadmeUrl(): string {
  return `${TOOLKIT_REPO}#${INTRO_README.anchor}`;
}

/** What each stage tab shows, one line per tab. */
const STAGE_LINES: Record<(typeof STAGE_TABS)[number]['key'], string> = {
  extractor: 'tree-extractor pulls the passive tree and its sprite atlases out of the game files, through ggpk.',
  core: "normalizeGggTree turns that export into tree-core's typed model.",
  scene: "tree-scene's buildScene places and sizes every node, edge and background pattern. tree-react only draws this scene.",
  code: 'The calls that produce each stage.',
  docs: 'How the toolkit gets the object, with the README section and the source file behind it.',
};

const ATLAS_LINES: Record<(typeof STAGE_TABS)[number]['key'], string> = {
  extractor: "buildAtlasTree reads the trees out of the game files, buildAtlasTreeGraphics their art.",
  core: 'toggleAtlasNode, atlasOutcome and atlasPoints allocate on them and count the points of each.',
  scene: 'buildAtlasScene places one tree, its background and its points counter. tree-react draws it.',
  code: STAGE_LINES.code,
  docs: STAGE_LINES.docs,
};

/** The tree sheet's tour: the stage tabs are the chain of packages a node passes through. */
export const TREE_INTRO: Intro = {
  text: "The toolkit reads the game straight from GGG's patch server and ships none of its data. Pick a node and its tabs follow it down the chain of packages:",
  tabs: STAGE_TABS.map((tab) => ({ ...tab, line: STAGE_LINES[tab.key] })),
  link: { href: introReadmeUrl(), label: INTRO_README.label },
};

/** The Atlas sheet's tour: the same chain of packages. */
export const ATLAS_INTRO: Intro = {
  text: 'The Atlas has a passive tree of its own, seven trees in one. It goes down the same chain of packages as the character\'s tree:',
  tabs: STAGE_TABS.map((tab) => ({ ...tab, line: ATLAS_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-tree-core#the-atlas-tree`, label: 'The Atlas tree' },
};

/** What each gem tab shows, one line per tab. */
const GEM_LINES: Record<GemTabKey, string> = {
  gem: 'gems.json: the gem as one flat record, its text, tags, weights and art references.',
  requirements: 'gem_requirements.json: what each gem level requires.',
  scaling: "gem_scaling.json: the tooltip's numbers and stat lines at each gem level, quality at 20.",
  tooltip: "The gem's tooltip as tooltip-core builds it and tooltip-react draws it, at the level picked and over the gem's levels.",
  code: 'The calls that produce each tab, and the icons.',
  docs: 'How the extractor gets it, with the README section and DATA.md behind it.',
};

/** The gems sheet's tour: one extractor, three maps under one key per gem, and the icons. */
export const GEMS_INTRO: Intro = {
  text: "gem-extractor reads every gem from GGG's patch server and returns three maps under the same key per gem, plus the tooltip art, the character's limits of Kalguuran supports, the support sockets of granted skills and the icons. Pick a gem and its tabs show each:",
  tabs: GEM_TABS.map((tab) => ({ ...tab, line: GEM_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-gem-extractor#the-contract`, label: "gem-extractor's README" },
};

/** What each item tab shows, one line per tab. */
const ITEM_LINES: Record<(typeof ITEM_TABS)[number]['key'], string> = {
  item: "items.json: the base or the unique as item-extractor writes it, its gear slot, implicits, flask values and granted skills, and its icons.",
  mods: 'mods.json: the mods it names and the ones put on it, under their keys.',
  tooltip: "buildTooltip's output for it, and the input it was given: rarity, mods and their values, the advanced view.",
  stats: "item-core's itemStats: what the item gives by stat id, each total opened to the mods, augments and jewels it is made of.",
  code: 'The calls from the game files to the tooltip, with the mods that can still go on it and their tiers.',
  docs: 'How item-extractor, mod-extractor and tooltip-core do their part, with the README sections behind it.',
};

/** The items sheet's tour: the items, the mods that go on them, and their tooltips. */
export const ITEMS_INTRO: Intro = {
  text: "item-extractor reads every base and unique, mod-extractor the mods and where they roll, tooltip-core draws the tooltip. Pick an item, make a base magic or rare, and its tabs follow it:",
  tabs: ITEM_TABS.map((tab) => ({ ...tab, line: ITEM_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-item-extractor#the-contract`, label: "item-extractor's README" },
};

/** What each tooltip tab shows, one line per tab. */
const TOOLTIP_LINES: Record<TooltipTabKey, string> = {
  extractor: "tooltip-extractor reads the game's text colours, keyword popups, tooltip art and UI texts: the parts one tooltip uses.",
  core: 'buildTooltip turns a node, a gem, an augment, an item or a keyword into the tooltip as data: runs of text, each with its colour and keyword, and a gem\'s tabs.',
  react: 'TooltipView draws that data, restyled through CSS variables. The drawing in the middle is it.',
  code: 'The calls from the game files to the drawn tooltip.',
  docs: 'How each package does its part, with the README sections and DATA.md behind it.',
};

/** The tooltips sheet's tour: three packages, from the game files to a tooltip on the page. */
export const TOOLTIPS_INTRO: Intro = {
  text: 'Three packages draw the game\'s tooltips: the extractor reads what they share from the game files, the core builds one as data, the React package draws it. Pick a tooltip and its tabs follow it through them:',
  tabs: TOOLTIP_TABS.map((tab) => ({ ...tab, line: TOOLTIP_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-tooltip-core#usage`, label: "tooltip-core's README" },
};

/** What each paper doll tab shows, one line per tab. */
const PAPERDOLL_LINES: Record<PaperdollTabKey, string> = {
  extractor: "paperdoll.json: the slot as paperdoll-extractor places it on the panel, and the item and the augments in it from item- and rune-extractor.",
  core: "The slot of paperdoll-scene's buildScene: the item's art and its sockets placed, with item-core's item; the socketed augment picked, its socket.",
  react: 'PaperdollView: what it is handed and the CSS an app restyles it with. The drawing in the middle is it.',
  code: 'The calls from the game files to the drawn doll and a tooltip.',
  docs: 'How each package does its part, with the README sections and DATA.md behind it.',
};

/** The paper doll sheet's tour: the panel, the scene, the view, with an example character's items in it. */
export const PAPERDOLL_INTRO: Intro = {
  text: "The equipment panel with an example character's items, runes in their sockets. Four packages draw it: the extractor reads the panel from the game files, the core says which items are worn, the scene places them and their sockets, the React package draws it with the tooltips. Pick an item or a rune and its tabs follow it through them:",
  tabs: PAPERDOLL_TABS.map((tab) => ({ ...tab, line: PAPERDOLL_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-paperdoll-scene#the-scene`, label: "paperdoll-scene's README" },
};

/** What each skills tab shows, one line per tab. */
const SKILLPANEL_LINES: Record<SkillpanelTabKey, string> = {
  extractor: "skillpanel.json: a row of the window as skillpanel-extractor places it, and the gem picked from gem-extractor.",
  core: "gem-core's skill, its supports by their keys, and the support gem capacity all the skills take.",
  scene: "buildScene's row, every piece of it placed, or the socket picked with what is drawn in it.",
  react: 'SkillPanelView: what it is handed and the CSS an app restyles it with. The drawing in the middle is it.',
  code: 'The calls from the game files to the drawn window.',
  docs: 'How each package does its part, with the README sections and DATA.md behind it.',
};

/** The skills sheet's tour: the window, the rules of a skill, the scene, the view, with an example character's skills in it. */
export const SKILLPANEL_INTRO: Intro = {
  text: "The skills window with an example character's skills, supports in their sockets. Four packages draw it: the extractor reads the window from the game files, the core says which support goes where, the scene places the skills, the React package draws it with the tooltips. Pick a skill, or a support socket to change what is in it:",
  tabs: SKILLPANEL_TABS.map((tab) => ({ ...tab, line: SKILLPANEL_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-skillpanel-scene#the-scene`, label: "skillpanel-scene's README" },
};

/** What each augment tab shows, one line per tab. */
const AUGMENT_LINES: Record<AugmentTabKey, string> = {
  augment: 'runes.json: the augment as rune-extractor writes it, its effects, slots, limit and socket rules, and its icons.',
  core: "item-core's augmentSlots: the slots of it each kind of base takes, and what socketProblem reads of it.",
  tooltip: "buildTooltip's output for it, alone as in the stash and socketed as in an item.",
  code: 'The calls from the game files to the tooltips and the slots.',
  docs: 'How rune-extractor, item-core and tooltip-core do their part, with the README sections behind it.',
};

/** The augments sheet's tour: the runes, soul cores and idols, where they go, and their tooltips. */
export const AUGMENTS_INTRO: Intro = {
  text: 'rune-extractor reads every rune, soul core and idol, item-core says where each goes, tooltip-core draws its tooltip. Pick an augment and its tabs follow it:',
  tabs: AUGMENT_TABS.map((tab) => ({ ...tab, line: AUGMENT_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-rune-extractor#the-contract`, label: "rune-extractor's README" },
};

/** What each mod tab shows, one line per tab. */
const MOD_LINES: Record<ModTabKey, string> = {
  mod: 'mods.json: the mod as mod-extractor writes it, its rolls, families and spawn weights.',
  core: "Its lines rendered from descriptions over its range and at a roll, as an item shows them, the way back to raw values, and on a base its weight and the tier the game shows.",
  code: 'The calls from the game files to the lines, the tier and the weight.',
  docs: 'How mod-extractor and the stat descriptions do their part, with the README sections behind it.',
};

/** The mods sheet's tour: every mod, its lines, its tier and where it rolls. */
export const MODS_INTRO: Intro = {
  text: 'mod-extractor reads every mod with its rolls, families and spawn weights, and the stat descriptions that write its lines. Pick a mod and its tabs follow it:',
  tabs: MOD_TABS.map((tab) => ({ ...tab, line: MOD_LINES[tab.key] })),
  link: { href: `${TOOLKIT_REPO}/tree/main/packages/poe2-mod-extractor#the-contract`, label: "mod-extractor's README" },
};
