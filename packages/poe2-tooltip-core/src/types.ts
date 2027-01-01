import type { QualityBonus } from '@poe2-toolkit/gem-core';
import type { AugmentStat, ModRaise } from '@poe2-toolkit/item-core';
import type { Bone } from '@poe2-toolkit/mod-core';
import type { StatDescriptions } from '@poe2-toolkit/stat-descriptions';
import type { AscendancyDef, AtlasTree, BuildAllocation, ClassDef, JewelPassive, NodeKindFlags, QuestReward, TreeNode } from '@poe2-toolkit/tree-core';
import type { TooltipProblem } from './problems.js';

/** What a tier reads of an Abyssal bone: mod-core's `Bone` fits. */
export type TooltipBone = Pick<Bone, 'itemClasses' | 'tag'>;

/** What every tooltip is built from: the output of `@poe2-toolkit/tooltip-extractor`. */
export interface TooltipData {
  /**
   * The game's text colours by markup tag (`magic`, `default`, `skillpopuptitle`, ...), as CSS colours. From
   * `<Props id="MarkupColours">` in `metadata/ui/uisettings.xml`; the green of a desecrated mod's tier
   * (`VeiledModAbyssHighlighted`) from the same file, outside that block.
   */
  colours: Record<string, string>;
  /** The game's keyword popups (`KeywordPopups`) by `Id`, the key a link in the text names (`[Hit|Hits]` -> `Hit`). */
  keywords: Record<string, Keyword>;
  /**
   * The items a link in the text can name in place of a popup (`[GreaterEssencePhysical|...]`), by the same key
   * (`KeywordPopups.ItemReference`). Missing in tooltip data from before these icons.
   */
  keywordItems?: Record<string, KeywordItem>;
  /** UI sprite names of the tooltip art. The extractor decodes each to a PNG named by `iconFile` from `@poe2-toolkit/ggpk`. */
  art: TooltipArt;
  /**
   * The items a notable's anointment takes, by the short name a tree node's `recipe` lists them by (`Ire`). From
   * `BlightCraftingItems`.
   */
  anointments: Record<string, AnointmentItem>;
  /**
   * The game's UI texts a tooltip reads (`ClientStrings`), by `Id`: the labels of a gem's rows ("Cast Time"), the templates
   * of their values ("{0}s"). The ids are {@link TOOLTIP_STRINGS}.
   */
  strings: Record<string, string>;
  /**
   * The game's inline images by mark: `support_context_spell` -> its UI sprite name, the image a text's
   * `<<support_context_spell>>` draws. From `<Props id="MarkupImages">` in `metadata/ui/uisettings.xml`.
   */
  images: Record<string, string>;
  /**
   * The frames an item's tooltip is drawn in, by `ItemFrameType.Id` (`Currency`, `Gem`, `Rare`, ...): its header art, the
   * line between its sections and its colour.
   */
  frames: Record<string, ItemFrame>;
  /**
   * The names of the jewels' sizes ("Small", "Very Large"), by the radius a jewel's mods give
   * (`local_jewel_effect_base_radius`). From `PassiveJewelRadii` and `ClientStrings`. Missing in tooltip data from before
   * the "Radius" line of a jewel.
   */
  jewelRadii?: Record<string, string>;
}

/** One row of `ItemFrameType`: how the game frames an item's tooltip. */
export interface ItemFrame {
  /** The header behind a one-line title (`HeaderSingle`), as UIImages sprite names. */
  header: HeaderArt;
  /** The header behind a two-line title (`HeaderDouble`): a rare's name over its base. */
  headerDouble: HeaderArt;
  /** Whether the item's title takes two lines (`DoubleLine`): a rare's or a unique's. */
  doubleLine: boolean;
  /** The line between two sections (`Separator`), a UIImages sprite name. */
  separator: string;
  /** The frame's colour (`Color`), as a CSS colour: the item's name is drawn in it. */
  colour: string;
}

export interface AnointmentItem {
  /** The item's name: "Diluted Liquid Ire". */
  name: string;
  /** Its icon, a DDS path; the extractor decodes it to a PNG named by `iconFile`. */
  icon: string;
}

/** An item a word of the game's texts names ("Greater Essence of Abrasion"). */
export interface KeywordItem {
  /** A base's `BaseItemTypes.Id`, or a unique's `Words.Text`: item-extractor's key of it. */
  item: string;
  /** DDS path of its icon. */
  icon: string;
}

export interface Keyword {
  /** The popup's title: "Totems". */
  term: string;
  /** The popup's text, with the game's markup kept: it links further keywords. Paragraphs are split by a blank line. */
  definition: string;
}

/** The passive tree headers: one per kind of node that has art of its own. */
export type PassiveFrame = 'normal' | 'notable' | 'keystone' | 'jewel';

/** A header drawn as a left cap, a middle strip stretched to the tooltip's width, and a right cap. */
export interface HeaderArt {
  left: string;
  middle: string;
  right: string;
}

export interface TooltipArt {
  passive: {
    headers: Record<PassiveFrame, HeaderArt>;
  };
  /** A gem tooltip's art, as UIImages sprite names. */
  gem: GemArt;
  /** The art of the options a player picks one of ({@link TooltipOptions}). Absent in tooltip data from before it. */
  options?: OptionArt;
  /** The bands of an item's mods and the gem of a desecrated one. Absent in tooltip data from before it. */
  item?: ItemArt;
  /** The button in a tooltip's corner: a pin while it can be pinned open, a cross while it is, on a square background. */
  pin: {
    pin: string;
    close: string;
    background: string;
    /** The pin's and the cross's 4K sprites, drawn outlined: what GGG's own web tree draws. */
    pin4k?: string;
    close4k?: string;
  };
}

/** What the options of a quest reward are drawn with, as UIImages sprite names. */
export interface OptionArt {
  /** An option's row, stretched to the tooltip's width. */
  row: string;
  /** The box round an option's number, and the lit one of the picked option. */
  numberFrame: string;
  numberFramePicked: string;
  /** The numbers, the first is 1's, and the lit ones of a picked option. */
  numbers: string[];
  numbersPicked: string[];
}

/**
 * What an item's mods are drawn over, and what marks its desecrated ones, as UIImages sprite names. Each band is its
 * right end, fading to the left ({@link Span.band}).
 */
export interface ItemArt {
  /** The dark band of a mod in the advanced view. */
  modBand: string;
  /** The green gem at both ends of the header ({@link Tooltip.symbol}). */
  desecratedSymbol: string;
  /** The green band of a desecrated mod. */
  desecratedBand: string;
  /** The purple band of a desecrated mod of the Genesis Tree. */
  breachBand: string;
  /** The mask at both ends of a Vaal unique's header ({@link Tooltip.symbol}). */
  vaalSymbol: string;
  /** The eye over the line of Hinekora's Lock. */
  hinekorasLock: string;
}

/** The art every gem tooltip is drawn with. No table points to it: the client draws it for every gem. */
export interface GemArt {
  /** The title bar behind the gem's name. */
  title: string;
  /** The title bar of a lineage support. */
  titleLineage: string;
  /** The art behind a gem with no hover image of its own, which is most of them. */
  background: string;
  /** The band behind every other stat line. */
  statLine: string;
  /** The line between two sections. */
  separator: string;
  /** The frame around the gem's icon in the header. */
  iconFrame: string;
  /** The open tab of a gem's skills or stat sets: a left corner, a middle strip stretched to its label, a right corner. */
  tabActive: HeaderArt;
  /** A closed tab, the same three parts. */
  tabInactive: HeaderArt;
  /** The line a row of tabs stands on. */
  tabDivider: string;
  /**
   * The frame round a gem's tooltip (`HoverFrameGem`), drawn in nine slices: its corners as they are, its edges
   * stretched, its middle open. Absent in tooltip data from before it.
   */
  border?: string;
  /** The art of a support's skill boxes. Absent in tooltip data from before it. */
  supportBox?: SupportBoxArt;
}

/** The art of a support gem's skill boxes ({@link TooltipPanel}). */
export interface SupportBoxArt {
  /**
   * The box of supported skills: its frame, its title bar with the tick, and its body, drawn in nine slices. The game
   * keeps both boxes in one texture (`SupportableBg`); the extractor cuts it in two, this is its left half.
   */
  supportable: string;
  /** The box of unsupported skills, with the cross: the texture's right half. */
  unsupportable: string;
  /** The line to a further skill with another after it, `├` (`SupportableSubSkillIconMid`). */
  branch: string;
  /** The line to the last further skill, `└` (`SupportableSubSkillIconBot`). */
  lastBranch: string;
}

/** A run of text in one style. */
export interface Span {
  /** The text; a `\n` in it breaks the line, as in a gem's stat the game words over two lines. */
  text: string;
  /**
   * A key of {@link TooltipData.colours}, or a CSS colour the markup spells out itself (`<rgb(255,0,0)>{...}`). A renderer
   * looks the key up and uses the value as it is when it is not one.
   */
  colour: string;
  /** The word links this keyword popup: underline it and open `buildTooltip({ kind: 'keyword', id })`. */
  keyword?: string;
  /** An inline image in place of text (`text` is empty): a UI sprite name, the game's `<<support_context_spell>>`. */
  image?: string;
  /** The words name this item. Underlined, as the game links it, with the item's icon before them. */
  item?: KeywordItem;
  /** How tall the image is, in heights of the text (`em`); as tall as the text without it. */
  imageHeight?: number;
  underline?: true;
  italic?: true;
  bold?: true;
  /**
   * Drawn at the line's left or right edge, apart from its text, in small type: the advanced item view's "Prefix" label
   * and a mod's tier ("T1"). A renderer that does not know it draws it in the line.
   */
  edge?: 'left' | 'right';
  /**
   * An image behind the line, not a part of its text (`text` is empty): a UI sprite name. A renderer draws it at both ends
   * of the line, or at its `edge` alone, as tall as the line: at the right as it is, at the left turned by half a turn.
   * One at the left edge alone lies over one of both ends, as in the game.
   */
  band?: string;
  /**
   * How many lines of the section it is for, this one the first: a `band` is as tall as all of them, a label at the
   * right edge is level with their middle. This line alone without it.
   */
  lines?: number;
  /**
   * The words name a gem's skill (an item's "Grants Skill: Level 5 Skeletal Warrior Minion"): its key in gem-extractor's
   * data, and its level where the item gives one. The game shows the gem's tooltip on it; a renderer opens it, built
   * from the gem's data, which only the app has.
   */
  gem?: GemLink;
  /**
   * The words name a passive (an instilled amulet's "Allocates Doomsayer", the keystone of From Nothing): its skill id, a key of tree-core's nodes.
   * Underlined, as the game links it.
   */
  passive?: number;
  /** The line is no known modifier of the game, but text the app gave ({@link TooltipTextMod}): a renderer marks it so, always. */
  unrecognised?: true;
}

/** A gem a span names: gem-extractor's key, and the level it is at, none for its whole level range. */
export interface GemLink {
  key: string;
  level?: number;
}

/** One line of a tooltip. An empty line is a gap between paragraphs. */
export type Line = Span[];

/** How one section of a tooltip is drawn. */
export interface SectionStyle {
  align: 'left' | 'center';
  /** Every other line of the section (the second, the fourth, ...) over this art: a gem's stat line band. */
  band?: string;
  /**
   * What comes between this section and the one above: the tooltip's {@link Tooltip.separator} (or a gap without one)
   * when unset, a `'gap'`, an empty `'line'`, or `'none'`, as when the section goes on from the one above.
   */
  before?: 'gap' | 'line' | 'none';
}

/** A tooltip, ready to draw: what it says, in which colours, and with which art. */
export interface Tooltip {
  /** The header's kind (`'notable'`, `'gem'`), so a renderer can size the title by it; `null` when the tooltip has no header art. */
  frame: PassiveFrame | 'gem' | 'item' | null;
  /** The header art, `null` without one. */
  header: HeaderArt | null;
  title: Line;
  /** Groups of lines, a gap between two of them (GGG's tree draws no line there). */
  sections: Line[][];
  /** A small image over the header's art at both of its ends, the same way up at each: the gem of an item with a desecrated mod, the mask of a Vaal unique. */
  symbol?: string;
  /** The items that anoint a notable onto an amulet, in the recipe's order: the game shows their icons by the title. */
  anointment: AnointmentItem[];
  /**
   * How the sections align: a passive's stats to the left, a keyword popup's text centred. The title is centred, but on
   * a {@link Tooltip.banner}.
   */
  align: 'left' | 'center';
  /** A header drawn as one image, the title on its left: a gem's title bar. Only a gem's tooltip has one. */
  banner?: string;
  /** The line under the title, in the header: a gem's first tag. */
  subtitle?: Line;
  /** An image left of the title, in its frame: a gem's icon. */
  icon?: { image: string; frame: string };
  /** Art behind the tooltip, from its top right corner: a gem's hover image. */
  background?: string;
  /** The art drawn between two sections, in place of a gap. */
  separator?: string;
  /** How each section is drawn, by its index in {@link Tooltip.sections}. Without it, each aligns as `align`. */
  sectionStyles?: SectionStyle[];
  /**
   * Tabs the game shows one at a time: a gem's skills, or the stat sets of its one skill. A renderer draws them after
   * the first {@link Tooltip.tabsAt} sections, the first tab open.
   */
  tabs?: TooltipTab[];
  /** How many of the sections come before the tabs. */
  tabsAt?: number;
  /** The art a row of tabs is drawn with: an open tab's, a closed tab's, and the line they stand on. */
  tabArt?: { active: HeaderArt; inactive: HeaderArt; divider: string };
  /**
   * Boxes side by side under the tooltip: a support gem's "Supportable Skills" and "Unsupportable Skills", when it was
   * given the player's skills. Both are drawn, an empty one too, as the game does.
   */
  panels?: TooltipPanel[];
  /** The frame round the whole tooltip, drawn in nine slices: a gem's `GemArt.border`. */
  border?: string;
  /** The numbered options the player picks one of, under the sections: a quest reward's with a choice, an Atlas passive's. */
  options?: TooltipOptions;
  /** The last lines, under the options too: "Unallocated" of an Atlas passive. */
  foot?: Line[];
  /** What was left out of the tooltip, and what of it is not certain, with the reasons; empty where all is well. An item's, a gem's and an augment's have it. */
  problems?: TooltipProblem[];
}

/** The options of a tooltip, a row each. */
export interface TooltipOptions {
  items: TooltipOption[];
  /** Their art. Absent with tooltip data from before it: a renderer draws the rows its own way. */
  art?: OptionArt;
}

export interface TooltipOption {
  /** From 1, as the game numbers them. */
  number: number;
  /** The game draws the picked one lit, the others dimmed. */
  picked: boolean;
  lines: Line[];
}

/** A box of rows under a tooltip, with its title: one of a support gem's skill lists. */
export interface TooltipPanel {
  title: Line;
  /** Whether its rows are taken (a tick by the title) or not (a cross). */
  supported: boolean;
  rows: TooltipPanelRow[];
  /**
   * Its art: the box (frame, title bar with its tick or cross, body) and the lines to a further skill. Absent with
   * tooltip data from before it: a renderer draws the box its own way.
   */
  art?: { box: string; branch: string; lastBranch: string };
}

/** A skill in a {@link TooltipPanel}: its name, its icon, and the further skills listed under it, each ticked. */
export interface TooltipPanelRow {
  name: Line;
  /** A DDS path, as a gem's icon; `null` draws none. */
  icon: string | null;
  /** One line per further skill; an empty line for one with no name, as the game shows it. */
  grantedSkills: Line[];
}

/**
 * The player's skills split by what a support supports: what `supportPanel` from `@poe2-toolkit/gem-extractor` returns,
 * spelled out here so this package needs no extractor to build with.
 */
export interface TooltipSupportPanel {
  supportable: TooltipSupportRow[];
  unsupportable: TooltipSupportRow[];
}

export interface TooltipSupportRow {
  name: string;
  icon: string | null;
  grantedSkills: (string | null)[];
}

/** One tab: its label, what it shows, and the tabs under it (a skill's stat sets). */
export interface TooltipTab {
  label: Line;
  sections: Line[][];
  sectionStyles: SectionStyle[];
  tabs?: TooltipTab[];
}

/** What a passive's tooltip reads of a tree's node: a whole `TreeNode` of tree-core fits. */
export type TooltipNode = NodeKindFlags &
  Pick<TreeNode, 'skill' | 'name' | 'nameMarkup' | 'stats' | 'statsMarkup' | 'flavourText' | 'recipe' | 'isMultipleChoiceVariant' | 'options' | 'conditionalOptions' | 'atlasTree'>;

/** What a quest reward's tooltip reads of the reward and of each choice: a `QuestReward` of tree-core fits. */
export type TooltipQuestReward = Pick<QuestReward, 'skill' | 'name' | 'nameMarkup' | 'stats' | 'statsMarkup' | 'choiceOf'>;

/** What a passive's tooltip reads of the tree, each by its skill id: tree-core's whole `TreeData` fits, and so does a part of it with the one passive. */
export interface TooltipTree {
  nodes: Readonly<Record<number, TooltipNode>>;
  /** For what a class or an ascendancy shows in place of a node (`allocation.classId`, `ascendId`). */
  classes?: readonly (Pick<ClassDef, 'id' | 'overridePairs'> & { ascendancies: readonly Pick<AscendancyDef, 'id' | 'overridePairs'>[] })[];
  /** The notables a jewel puts in place of the tree's (Undying Hate). */
  jewelPassives?: Readonly<Record<number, Pick<JewelPassive, 'skill' | 'name' | 'nameMarkup' | 'stats' | 'statsMarkup'>>>;
  /** The quests' passives, their choices among them. */
  questRewards?: readonly TooltipQuestReward[];
  /** The trees of the Atlas: a root counts as allocated, though no allocation lists it. */
  atlasTrees?: readonly Pick<AtlasTree, 'root'>[];
}

/** A passive or a quest's reward by its skill id, with the tree that has it. */
export interface PassiveTooltipInput {
  /** The skill id: a node's key in the tree. */
  id: number;
  tree: TooltipTree;
  /** The build: what its class, its ascendancy and its pick show. Without it, the passive's own text. */
  allocation?: Pick<BuildAllocation, 'classId' | 'ascendId' | 'allocated' | 'attributeChoices' | 'variantChoices'>;
  /** Shows the problems (`Tooltip.problems`) in the tooltip, as {@link ItemTooltipInput.showProblems} does. */
  showProblems?: boolean;
}

/** What a gem's tooltip reads of gem-extractor's data, each part by the gem's id: its whole `GemData` fits. */
export interface TooltipGemData {
  gems: Readonly<Record<string, TooltipGem>>;
  scaling?: Readonly<Record<string, TooltipGemScaling>>;
  requirements?: Readonly<Record<string, TooltipGemRequirement>>;
}

/** What {@link buildTooltip} is given. */
export type TooltipInput =
  /** A passive of the tree, or a notable a jewel puts in place of one, as the build shows it (tree-core's `shownNode`). */
  | ({ kind: 'node' } & PassiveTooltipInput)
  /** A quest's passive, with its choices and the build's pick (tree-core's `questPassives`). A choice is none by itself. */
  | ({ kind: 'questReward' } & PassiveTooltipInput)
  /**
   * A gem by its id, with gem-extractor's data that has it. Without a `level`, the tooltip shows the gem's level range;
   * with one, the gem at that level.
   */
  | {
    kind: 'gem';
    /** gem-extractor's key: `Metadata/Items/Gems/SkillGemIceNova`. */
    id: string;
    gemData: TooltipGemData;
    /** Shows the problems (`Tooltip.problems`) in the tooltip, as {@link ItemTooltipInput.showProblems} does. */
    showProblems?: boolean;
    /** The gem's own level: what it requires is this level's. */
    level?: number;
    /**
     * The levels corruption added or took, 1 or -1: the rows and lines are of `level` and these together, and the two are
     * written apart under the level, as the game does. Needs a `level`.
     */
    levelFromCorruption?: number;
    /**
     * The levels the character's modifiers add to the skill ("+3 to Level of all Spell Skills"), or take, summed by the app:
     * shown as corruption's are. Needs a `level`.
     */
    levelFromGlobalModifiers?: number;
    /**
     * The gem's quality in percent: its row, and its bonus as the game shows it, added into the skill's own lines. Without it
     * the bonus shows from 0 to 20 quality.
     */
    quality?: number;
    corrupted?: boolean;
    /** Corrupted a second time: "Twice Corrupted" in place of "Corrupted". */
    twiceCorrupted?: boolean;
    /** The game's advanced view (Alt): the bonus of `quality` on its own, its range beside it, "+2(0-2)". */
    advanced?: boolean;
    /** For a support gem, the player's skills it does and does not support: the two boxes under its tooltip. */
    supportPanel?: TooltipSupportPanel;
    /**
     * For a support gem, the number the game prints in brackets after each attribute of its "Support Requirements" row,
     * "+5 Int (10)": the points of that attribute every socketed support takes together, this one included. It is the
     * character's, not the gem's, so it is printed as given; gem-core's `supportBrackets` computes it. An attribute
     * without one shows no brackets.
     */
    supportBrackets?: Partial<TooltipSupportRequirement> | null;
  }
  /**
   * An augment (a rune, soul core or idol) by its id, with rune-extractor's data that has it. `socketed` shows
   * it as the game does in an item's socket: without the stack size and the description, and given the item's slots
   * (`{ slots: ['All Equipment', 'Armour', 'Boots'] }`), with the lines for that item only. `bonded` adds its bonded effects, which the
   * game shows only on the item it is socketed in: for a planner's list of augments to pick from.
   */
  | { kind: 'augment'; id: string; augmentData: Readonly<Record<string, TooltipAugment>>; socketed?: boolean | AugmentSocket; bonded?: boolean }
  /** An item: a base or a unique from `@poe2-toolkit/item-extractor`, its rarity, its mods and their rolls. */
  | ({ kind: 'item' } & ItemTooltipInput)
  /** A keyword popup, by the key a {@link Span.keyword} carries. */
  | { kind: 'keyword'; id: string };

/** An item's rarity: the frame its tooltip is drawn in (`ItemFrameType` `Normal`, `Magic`, `Rare`, `Unique`). */
export type TooltipRarity = 'normal' | 'magic' | 'rare' | 'unique';

/**
 * What an item's tooltip is built from: the `kind: 'item'` input of `buildTooltip`. The item comes from
 * `@poe2-toolkit/item-extractor` by its key, its mods from `@poe2-toolkit/mod-extractor` by theirs.
 */
export interface ItemTooltipInput {
  /** The item's base by id, a key of `items`: `Metadata/Items/Rings/FourRing1`. Leave it out only for a unique whose base is not known. */
  base?: string;
  /** The unique on it by id, a key of `items` too: `The Immortan`, shown as The Road Warrior. Its name is shown over its base. */
  unique?: string;
  /** item-extractor's data: `base` and `unique` are looked up here. */
  items: Readonly<Record<string, TooltipItem>>;
  /** mod-extractor's data: the mods `implicits`, `explicits` and `enchants` name are looked up here. */
  mods: Readonly<Record<string, TooltipMod>>;
  /**
   * mod-extractor's `descriptions`, and rune-extractor's for the socketed augments (`[mods, runes]`): what renders a mod
   * at the values it rolled, summed with the item's other mods of the
   * same stat. Needed when a mod is given its values.
   */
  descriptions?: StatDescriptions | readonly StatDescriptions[];
  /** The frame it is drawn in; the item's own (`normal` for a base, `unique`) when unset. */
  rarity?: TooltipRarity;
  /**
   * The item's own name, which no data has: a rare's ("Doom Visage"), shown over its base; a magic item's full name. A
   * magic item without one is named from its affixes, as the game names it ("Hale Iron Ring of the Fox"). A unique's is its data's.
   */
  title?: string;
  /** The flavour text in place of the unique's or the base's own; `null` for none (a unique on Fists of Stone). */
  flavourText?: readonly string[] | null;
  /** The quality in percent: its line, and the defences or physical damage it raises. */
  quality?: number;
  /**
   * The kind of the quality, item-extractor's `qualityTypes` entry: what a Catalyst gave a ring, an amulet or a jewel. Its
   * name is the quality's line, and the mods it names show their values raised, but in the advanced view, as rolled.
   */
  qualityType?: TooltipQualityType;
  corrupted?: boolean;
  /** Corrupted a second time: "Twice Corrupted" in place of "Corrupted". */
  twiceCorrupted?: boolean;
  /** Sanctified: "Sanctified" under the mods, as "Corrupted", its keyword linked. */
  sanctified?: boolean;
  /** Mirrored: "Mirrored" under the mods, as "Corrupted", its keyword linked. */
  mirrored?: boolean;
  /** Under Hinekora's Lock: the eye and what the Lock does, the tooltip's last section. */
  hinekorasLock?: boolean;
  /** A foil unique: the game's foil frame, its name in its colour. */
  foil?: boolean;
  /**
   * The skills the item grants, one "Grants Skill" line each, in place of its base's (`TooltipItem.grantedSkills`). Without it,
   * the base's skills of its implicits show (Raise Shield), and its one inherent skill over its level range; a base that
   * lists several inherent ones (Lament Amulet) grants one of them and shows none of those. Give it for an item's own
   * level of a skill ("Level 5 Skeletal Warrior Minion"), which no table holds, for one of a base's several, and for a
   * unique's skills, which may differ from its base's. The skills of the item's mods (`TooltipMod.grantedSkills`) show
   * after these either way, over their level range; one named here shows as given here.
   */
  grantedSkills?: readonly TooltipItemGrantedSkill[];
  /**
   * gem-extractor's `gems`, by its key: the name, icon and levels of a skill `grantedSkills` names that neither the base
   * nor a mod of the item grants (a unique's own, from its definition).
   */
  gems?: Readonly<Record<string, TooltipSkillGem>>;
  /**
   * Shows the problems (`Tooltip.problems`) in the tooltip, which the game does not: a line in place of a mod or a skill
   * left out ("Unknown mod: Strength99"), "(!)" after one that is not certain. For an app in development; off by default.
   */
  showProblems?: boolean;
  /**
   * The game's advanced view, shown while Alt is held: the class line with the item level ("Wand: Item Level 78"), each
   * mod on its own as `value(min-max)` ("50(45-54)% increased Spell Damage"), the prefixes, then the suffixes, each group
   * labelled at the left edge, each mod's tier at the right ("T1", counted as the game counts it: needs the item's
   * `tags`, and mod-extractor's `ladders` in `modLadders` or its whole data in `mods`).
   */
  advanced?: boolean;
  /**
   * mod-extractor's `ladders` (`mod-ladders.json`): the rungs the advanced view counts a tier over, for a page that does
   * not load every mod. Without it, the mods of `mods` that have what a tier reads.
   */
  modLadders?: Readonly<Record<string, TooltipModRung>>;
  /**
   * mod-extractor's `bones` (`bones.json`): the advanced view's tier of a desecrated mod that goes on by the tag a bone
   * gives the item (a `GenesisTree*` mod on a ring), by the item's `itemClass`. Without it, such a mod shows none.
   */
  bones?: readonly TooltipBone[];
  /** The item level, a value of the item: the advanced view's class line. */
  itemLevel?: number;
  /** The charges a flask or a charm holds now, a value of the item: "Currently has 93 Charges". */
  charges?: number;
  /** The character's level and attributes: a requirement above them is drawn in the game's red. Fists of Stone's defences go by the level, and show only with it. */
  character?: { level: number; str: number; dex: number; int: number };
  /** The implicit mods; the base's own (`TooltipItem.implicits`), at their whole range, when unset. */
  implicits?: readonly TooltipItemMod[];
  explicits?: readonly TooltipItemMod[];
  /**
   * Its enchantments: a corruption's mods and an amulet's instilled notables (`GrantedPassive`, the notable's skill id
   * its value), in a section of their own under the requirements.
   */
  enchants?: readonly TooltipItemMod[];
  /**
   * The passives by skill id (tree-core's `TreeData.nodes`, and its `jewelPassives` for Undying Hate, fit): what names an instilled notable ("Allocates Doomsayer")
   * and the keystone of a jewel's mod ("Passives in Radius of Eldritch Battery can be Allocated").
   */
  passives?: Readonly<Record<number, TooltipPassive>>;
  /**
   * The augments socketed in it: their lines for the item's slots, under the requirements, and their stats (rune-extractor's
   * `effectStats`) applied to its properties, as the game applies them, both raised by the item's mods that raise the
   * effect of its augments ("increased effect of Socketed Runes").
   */
  augments?: readonly TooltipItemAugment[];
  /** rune-extractor's data: the augments `augments` names are looked up here. */
  augmentData?: Readonly<Record<string, TooltipAugment>>;
  /**
   * The item's slots as the augments' lines name them (`AugmentSocket.slots`): only their lines show, summed, and apply
   * to the properties. Without it, nothing says which lines the item takes: each line shows with its slot, and only a
   * line that names no slot applies.
   */
  augmentSlots?: readonly string[];
}

/** What an item's tooltip reads of a passive: a `TreeNode` of `@poe2-toolkit/tree-core` fits. */
export interface TooltipPassive {
  name: string;
}

/** What an item's tooltip reads of `QualityType` from `@poe2-toolkit/item-extractor`: a whole one fits. */
export interface TooltipQualityType {
  /** "Quality (Mana Modifiers)". */
  name: string;
  /** It raises a mod with any of these (`TooltipMod.tagIds`). */
  tags: readonly string[];
  implicits: boolean;
  explicits: boolean;
}

/**
 * A mod on an item: its key in {@link ItemTooltipInput.mods}, alone (its whole range shows) or with its rolled values and,
 * for a unique whose ranges are not the mod's own, its `ranges`, one `[min, max]` per roll (the advanced view shows them).
 * Or a line no mod of the data has ({@link TooltipTextMod}).
 */
export type TooltipItemMod =
  | string
  | ({ id: string; values?: readonly number[]; ranges?: never } & TooltipModMarks)
  // Ranges only with the values they are the ranges of: a mod alone shows its own whole range.
  | ({ id: string; values: readonly number[]; ranges: readonly (readonly [number, number])[] } & TooltipModMarks)
  | TooltipTextMod;

/**
 * A line of an item that is no known modifier of the game, as text: never summed, its spans marked `unrecognised`. The
 * advanced view groups it by its `type` and shows its `tier`, both as the app says; without a type or a mark it comes after
 * the mods, unlabelled. Its type, tier and marks are read of an explicit alone.
 */
export type TooltipTextMod = { text: string; id?: never } & TooltipModMarks & ({ type: 'Prefix' | 'Suffix'; tier?: number } | { type?: 'Unique'; tier?: never });

/** What an item knows of an explicit mod on it, and no data does: item-core's `ExplicitMod` has the same. Not read of an implicit or an enchantment. */
export interface TooltipModMarks {
  /** Locked on the item: its line first, in the game's `fractured` colour, and two fifths of its level in the item's requirement, not four. */
  fractured?: boolean;
  /** Its line last, in the game's `crafted` colour. */
  crafted?: boolean;
  /** Revealed by a desecration: its line after the other mods', before a crafted one's. A mod of the desecrated pool is one without the mark. */
  desecrated?: boolean;
}

/** An augment in an item's socket; `bonded` adds its bonded lines, as the game shows them for a character who has them. */
export interface TooltipItemAugment {
  /** rune-extractor's key: `Metadata/Items/SoulCores/RuneFire`. */
  id: string;
  /** Its own slots that apply to the item, where they differ by augment (item-core's `socketedAugments` gives them); `augmentSlots` without. */
  slots?: readonly string[];
  bonded?: boolean;
}

/**
 * What an item's tooltip reads of `Item` from `@poe2-toolkit/item-extractor`: a whole `Item` fits. The fields are
 * spelled out here so this package needs no extractor to build with.
 */
export interface TooltipItem {
  rarity: 'normal' | 'unique';
  /** The name the game shows. */
  name: string;
  /** The item class as the tooltip's first line names it; absent or `null` shows none. */
  classLabel?: string | null;
  classLabelMarkup?: string;
  req: { str: number; dex: number; int: number };
  armour: { armour: number; evasion: number; energyShield: number; ward: number; block: number } | null;
  /** In GGPK units: crit chance x 100, attack and reload time in milliseconds. */
  weapon: { damageMin: number; damageMax: number; critical: number; attackTime: number; reloadTime: number } | null;
  spirit: number;
  dropLevel: number;
  flavourText: string[] | null;
  implicits?: string[];
  /** Its tags (item-extractor's): what the advanced view's tier reads. */
  tags?: readonly string[];
  /** A flask's or a charm's values, item-extractor's `flask`: its recovery, duration, charges and a charm's effect. */
  flask?: TooltipFlask | null;
  /** Its item class (item-extractor's `itemClass`): a jewel's tooltip ends in how it is used. */
  itemClass?: string | null;
  /** The flags of its class, and the quality its base takes, with a currency and at all (item-extractor's): what its quality is held to. Not held to any without the two. */
  classFlags?: readonly string[] | null;
  maxQuality?: number | null;
  qualityCap?: number | null;
  /** How many of a unique jewel count (item-extractor's `limit`): its "Limited to" line. */
  limit?: number | null;
  /** Who made a unique (item-extractor's `origin`), named before its class: "Ezomyte Wand". */
  origin?: { id?: string; format: string } | null;
  /** Whether its tooltip says "Unmodifiable" (item-extractor's `unmodifiable`): Fists of Stone. */
  unmodifiable?: boolean | null;
  /** The skills the base grants, item-extractor's `grantedSkills`: its "Grants Skill" line. */
  grantedSkills?: TooltipGrantedItemSkill[];
}

/** A flask's or a charm's values: item-extractor's `ItemFlask`. */
export interface TooltipFlask {
  kind: 'life' | 'mana' | 'charm';
  recovery: number;
  /** In tenths of a second. */
  duration: number;
  chargesUsed: number;
  chargesMax: number;
  buff: { linesMarkup?: string[]; lines: string[] } | null;
}

/** A skill an item grants, by its gem's id: its name, icon and levels are the data's (the item's base, else a mod on it, else `ItemTooltipInput.gems`). */
export interface TooltipItemGrantedSkill {
  /** The skill gem: the game's id of its item, gem-extractor's key: `Metadata/Items/Gems/SkillGemPurityOfFire`. */
  gem: string;
  /** The item's level of the skill, one its gem has; the gem's levels without it. */
  level?: number;
  /** The highest level the item allows, one its gem has, where the game shows one: "Level 12 Chaos Bolt (Max Level 17)". */
  maxLevel?: number;
}

/** A rung of a tier ladder: mod-core's `ModLadders` entry, or its `Mod`. */
export interface TooltipModRung {
  domain: string;
  generationType: string;
  group: string | null;
  level: number;
  tier: number | null;
  spawnWeights: readonly { tag: string; weight: number }[];
  /** The item classes an essence puts it on, whatever its spawn weights. */
  essenceItemClasses?: readonly string[];
}

/** A skill gem, as an item that grants its skill names it: gem-extractor's `Gem` fits. */
export interface TooltipSkillGem {
  /** The gem's name: what the "Grants Skill" line shows where `skillName` is missing or `null`. */
  name: string;
  /**
   * The name of its skill (gem-extractor's `skillName`, `ActiveSkills.DisplayedName`): what the "Grants Skill" line
   * shows, "Skeletal Warrior Minion" for the gem "Skeletal Warrior".
   */
  skillName?: string | null;
  /** Its icon, drawn before the name; `null` for none. */
  icon: string | null;
  /** Its highest level: the line shows the range, "Level (1-20)". */
  maxLevel: number;
  /** Its lowest level, 1 without it: a skill of one fixed level is named without it, as in the game. */
  minLevel?: number;
}

/** A skill an item's base or one of its mods grants: ggpk's `GemSkill`, as item-extractor and mod-extractor give it. */
export interface TooltipGemSkill extends TooltipSkillGem {
  /** The skill's gem, by gem-extractor's key: what its "Grants Skill" line links to. */
  gem: string;
}

/** A skill a base grants: item-extractor's `ItemGrantedSkill`. */
export interface TooltipGrantedItemSkill extends TooltipGemSkill {
  /** `implicit` for a skill of the base's implicit display mod (Raise Shield), named without a level; `inherent` when unset. */
  source?: 'inherent' | 'implicit';
  offHandOnly?: boolean;
}

/** Which mods of its item a mod's value raises: mod-extractor's `ModRaise`. */
export type TooltipModRaise = ModRaise;

/**
 * What an item's tooltip reads of `Mod` from `@poe2-toolkit/mod-extractor`: a whole `Mod` fits. The fields are spelled
 * out here so this package needs no extractor to build with.
 */
export interface TooltipMod {
  /** The affix's name ("Hale", "of the Fox"), which names a magic item. */
  name: string | null;
  /** `Prefix` and `Suffix` name a magic item. */
  generationType: string;
  /** Its level: a prefix or a suffix raises the item's level requirement to four fifths of it. */
  level: number;
  stats: string[];
  statsMarkup?: string[];
  /** The passives in a jewel's radius that get its stats (mod-extractor's `radiusPassives`), which its line then says. */
  radiusPassives?: 'small' | 'notable';
  /** One value per roll is what a rolled mod is given, on the scale of `min` and `max`. */
  rolls: { stat: string; min: number; max: number; /** `false` for a value the game never scales: no quality raises it. */ scalable?: false; /** `false` for a stat the game writes no line for (mod-extractor's `described`). */ described?: false; /** `true` where the value is a passive's skill id (mod-extractor's `passive`). */ passive?: true; /** `true` where the value stands for another name (mod-extractor's `named`). */ named?: true; /** The other mods of the item its value raises, in percent (mod-extractor's `raises`). */ raises?: TooltipModRaise }[];
  /** Its tags by id (mod-extractor's `tagIds`): what a kind of quality, or another mod of the item, raises it by, and what tells a Vaal unique modifier. */
  tagIds?: readonly string[];
  /** What the advanced view's tier reads: without them a mod shows no tier. */
  domain?: string;
  group?: string | null;
  tier?: number | null;
  spawnWeights?: { tag: string; weight: number }[];
  /** The skills it grants (mod-extractor's `grantedSkills`): a "Grants Skill" line each, as a base's skill has. */
  grantedSkills?: readonly TooltipGemSkill[];
  /** On a modifier of Fists of Stone, the ordinary one it takes the place of (mod-extractor's): what a unique pair of gloves is read by there. */
  transformedFrom?: string | null;
}

/** The socket an augment is shown in: the slots of the item it is in. */
export interface AugmentSocket {
  /**
   * The slots the item is, as the game's lines name them: `effectsMarkup` and `bondedMarkup` without their links, the
   * keys of rune-extractor's `slotClasses` ("Helmets", not `effects`' "Helmet"). List the general ones too: boots are
   * `['All Equipment', 'Armour', 'Boots']`. Only their lines show, as the game shows only the lines for the item an
   * augment is socketed in. A line with no slot always shows.
   */
  slots: readonly string[];
}

/**
 * What an augment's tooltip reads of `Rune` from `@poe2-toolkit/rune-extractor`: a whole `Rune` fits. The fields are
 * spelled out here so this package needs no extractor to build with.
 */
export interface TooltipAugment {
  /** The name the game shows. */
  name: string;
  /** The character level to socket it, `null` for none. */
  levelRequirement: number | null;
  /** `"<slot>: <stat>"`, one per line. */
  effects: string[];
  /** The lines as the game writes them: its slot names ("Helmets"), keyword links kept. Drawn in place of `effects`. */
  effectsMarkup?: string[];
  /** The bonded effects, `"<slot>: <stat>"`, one per line. */
  bonded: string[];
  /** As `effectsMarkup`, for `bonded`. */
  bondedMarkup?: string[];
  /** The stats behind `effects`, one entry per slot, keyed as the lines name it: what an item applies of it. */
  effectStats?: { slot: string; stats: AugmentStat[] }[];
  /** The same behind `bonded`. */
  bondedStats?: { slot: string; stats: AugmentStat[] }[];
  /** "Rune", "Soul Core", "Idol", ... */
  type: string | null;
  typeMarkup?: string;
  /** The stat of an item that raises the effect of its augments of this kind (rune-extractor's): `local_rune_effect_+%`. */
  effectStat?: string | null;
  /** What follows "Limited to: ", or `null` for no limit. */
  limit: { label: string; labelMarkup?: string } | null;
  /** The stack size, `null` for an augment that is no currency item. */
  stackSize: number | null;
  /** Its own description, `null` without one. */
  description: string | null;
  descriptionMarkup?: string;
  flavourText: string | null;
  socketBound: boolean;
}

/** A text the player reads, and the same with the game's keyword links when it carries one. */
interface Marked {
  text: string;
  markup?: string;
}

/**
 * What a gem's tooltip reads of `Gem` from `@poe2-toolkit/gem-extractor`: a whole `Gem` fits. The fields are spelled out
 * here so this package needs no extractor to build with.
 */
export interface TooltipGem {
  name: string;
  kind: 'active' | 'support' | 'spirit';
  tags: string[];
  tagsMarkup?: string[];
  description: string | null;
  descriptionMarkup?: string;
  /** The gem's own art behind its tooltip, a UIImages sprite name; `null` draws {@link GemArt.background}. */
  hoverImage: string | null;
  /** The skill icon, a DDS path, drawn left of the title; `null` draws `itemArt`. */
  icon: string | null;
  /** The gem as an item, a DDS path. */
  itemArt: string | null;
  lineage: boolean;
  families: { name: string }[];
  weaponRequirement: TooltipWeaponRequirement | null;
  /** The skill's types, gem-extractor's `skillTypes`: a spell has a "Cast Time", another skill a "Use Time", a persistent one neither. Absent, "Cast Time". */
  skillTypes?: TooltipSkillTypes | null;
  tier: number | null;
  flavourText: string | null;
  /**
   * @deprecated Not read: a support's "Requires: Level 65" is of its `requirement`, as a skill gem's. `SkillGems.MinLevelReq`,
   * which this holds, has 65 for Seraph's Heart too, and the game shows no level on it.
   */
  req?: { level: number };
  /** The highest level of its own, gem-extractor's `maxLevel`: marked "(Max)" where corruption changed the level. */
  maxLevel?: number;
  /** The lowest level of its own, gem-extractor's `minLevel`: a gem of one fixed level (`maxLevel` too) has no "Level" row. */
  minLevel?: number;
  /** gem-extractor's `type` and `maxQuality`: how far its quality and a corruption go. Not held to a limit without them. */
  type?: string;
  maxQuality?: number;
  /** The support's "Support Requirements" row; null or absent shows none (gem data from before gem-extractor 2.9). */
  supportRequirement?: TooltipSupportRequirement | null;
}

/** The attribute points a support takes: gem-core's `SupportRequirement`. */
export interface TooltipSupportRequirement {
  str: number;
  dex: number;
  int: number;
}

/** A skill's types by `ActiveSkillType.Id`: gem-core's `SkillTypes` fits. */
export interface TooltipSkillTypes {
  types: readonly string[];
}

export interface TooltipWeaponRequirement {
  text: string;
  textMarkup?: string;
}

/** A tooltip number at a span's two ends, as gem-extractor's `GemRangeNumber`. */
export interface TooltipRangeNumber {
  from: number | null;
  to: number | null;
}

/** What a gem's tooltip reads of one level of a skill: gem-extractor's `GemLevelScaling`. */
export interface TooltipSkillLevel {
  level: number;
  costs: { text: string }[];
  castTime: number | null;
  cooldown: number | null;
  storedUses: number | null;
  reservation: number | null;
  costMultiplier: number | null;
  reservationMultiplier: number | null;
  attackSpeed: number | null;
  attackTime: number | null;
  /** Absent in gem data from before gem-extractor gave it. */
  addedAttackTime?: number | null;
  attackDamage: number | null;
  spellCritChance: number;
  attackCritChance: number;
  stats: Marked[];
  additionalStatSets?: { label: string; stats: Marked[]; attackDamage: number | null }[];
  qualityRange: string[];
  qualityRangeMarkup?: string[];
}

/** The same over the gem's level range: gem-extractor's `GemStatRange`. */
export interface TooltipSkillRange {
  from: number;
  to: number;
  stats: string[];
  statsMarkup?: string[];
  additionalStatSets?: { label: string; stats: string[]; statsMarkup?: string[]; attackDamage: TooltipRangeNumber }[];
  costs: { text: string }[];
  cooldown: TooltipRangeNumber;
  storedUses: TooltipRangeNumber;
  reservation: TooltipRangeNumber;
  attackSpeed: TooltipRangeNumber;
  attackTime: TooltipRangeNumber;
  /** Absent in gem data from before gem-extractor gave it. */
  addedAttackTime?: TooltipRangeNumber;
  attackDamage: TooltipRangeNumber;
  spellCritChance: TooltipRangeNumber;
  attackCritChance: TooltipRangeNumber;
}

/** A skill's tooltip numbers: gem-extractor's `SkillScaling`. */
export interface TooltipSkill {
  /** The skill's first stat set label: its tab's, or its first set's beside further sets. */
  label?: string;
  labelMarkup?: string;
  levels: TooltipSkillLevel[];
  range?: TooltipSkillRange;
  /** The range from the gem's tier, shown in place of `range` where the skill has one. */
  tierRange?: TooltipSkillRange;
  qualityRange: string[];
  qualityRangeMarkup?: string[];
  /** The bonus as data, what a given `quality` is worked out from. */
  qualityBonuses?: QualityBonus[];
}

/** A further skill a gem grants: gem-extractor's `GrantedSkill`. */
export interface TooltipGrantedSkill extends TooltipSkill {
  name: string | null;
  /** `name` as the game writes it, with its inline image marks: "Accelerated Growth (<<support_context_spell>>)". */
  nameMarkup?: string;
  description: string | null;
  descriptionMarkup?: string;
  support: boolean;
  weaponRequirement: TooltipWeaponRequirement | null;
  /** As {@link TooltipGem.skillTypes}. */
  skillTypes?: TooltipSkillTypes | null;
}

/** A gem's skills: gem-extractor's `GemScaling`. */
export interface TooltipGemScaling extends TooltipSkill {
  grantedSkills: TooltipGrantedSkill[];
  displayOrder: number[];
}

/** A gem's requirement by level: gem-extractor's `GemRequirement`. */
export interface TooltipGemRequirement {
  levels: Record<number, { requiredLevel: number; str: number; dex: number; int: number }>;
}
