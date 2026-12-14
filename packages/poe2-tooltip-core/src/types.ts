import type { NodeKindFlags, TreeNode } from '@poe2-toolkit/tree-core';

/** What every tooltip is built from: the output of `@poe2-toolkit/tooltip-extractor`. */
export interface TooltipData {
  /**
   * The game's text colours by markup tag (`magic`, `default`, `skillpopuptitle`, ...), as CSS colours. From
   * `<Props id="MarkupColours">` in `metadata/ui/uisettings.xml`.
   */
  colours: Record<string, string>;
  /** The game's keyword popups (`KeywordPopups`) by `Id`, the key a link in the text names (`[Hit|Hits]` -> `Hit`). */
  keywords: Record<string, Keyword>;
  /** UI sprite names of the tooltip art. The extractor decodes each to a PNG named by `iconFile` from `@poe2-toolkit/ggpk`. */
  art: TooltipArt;
  /**
   * The items a notable's anointment takes, by the short name a tree node's `recipe` lists them by (`Ire`). From
   * `BlightCraftingItems`.
   */
  anointments: Record<string, AnointmentItem>;
}

export interface AnointmentItem {
  /** The item's name: "Diluted Liquid Ire". */
  name: string;
  /** Its icon, a DDS path; the extractor decodes it to a PNG named by `iconFile`. */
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
  /** The button in a tooltip's corner: a pin while it can be pinned open, a cross while it is, on a square background. */
  pin: {
    pin: string;
    close: string;
    background: string;
  };
}

/** A run of text in one style. */
export interface Span {
  text: string;
  /**
   * A key of {@link TooltipData.colours}, or a CSS colour the markup spells out itself (`<rgb(255,0,0)>{...}`). A renderer
   * looks the key up and uses the value as it is when it is not one.
   */
  colour: string;
  /** The word links this keyword popup: underline it and open `buildTooltip({ kind: 'keyword', id })`. */
  keyword?: string;
  underline?: true;
  italic?: true;
  bold?: true;
}

/** One line of a tooltip. An empty line is a gap between paragraphs. */
export type Line = Span[];

/** A tooltip, ready to draw: what it says, in which colours, and with which art. */
export interface Tooltip {
  /** The header's kind (`'notable'`), so a renderer can size the title by it; `null` when the tooltip has no header art. */
  frame: PassiveFrame | null;
  /** The header art, `null` without one. */
  header: HeaderArt | null;
  title: Line;
  /** Groups of lines, a gap between two of them (GGG's tree draws no line there). */
  sections: Line[][];
  /** The items that anoint a notable onto an amulet, in the recipe's order: the game shows their icons by the title. */
  anointment: AnointmentItem[];
  /** How the sections align: a passive's stats to the left, a keyword popup's text centred. The title is always centred. */
  align: 'left' | 'center';
}

/**
 * What a node's tooltip reads: a whole `TreeNode`, or only these fields, for a node known outside the tree (a planner's
 * reference to a notable carries its name, stats and kind, not its place on the tree).
 */
export type TooltipNode = NodeKindFlags &
  Pick<TreeNode, 'name' | 'nameMarkup' | 'stats' | 'statsMarkup' | 'flavourText' | 'recipe'>;

/** What {@link buildTooltip} is given. */
export type TooltipInput =
  /** A passive tree node, as `tree-core`'s `shownNode` gives it (the override or pick a build shows). */
  | { kind: 'node'; node: TooltipNode }
  /** A keyword popup, by the key a {@link Span.keyword} carries. */
  | { kind: 'keyword'; id: string };
