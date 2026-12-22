/** The skills window as data: its art, UIImages sprite names, and where each piece sits. */

/** A place, in the game's reference pixels (its UI is laid out for a 1600 px high screen). */
export interface SkillPanelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SkillPanelPoint {
  x: number;
  y: number;
}

/** A piece of art and its box: a UIImages sprite name, decoded to the name plus `.png`. */
export interface SkillPanelPiece extends SkillPanelBox {
  image: string;
}

/** A button's art, by its state. */
export interface SkillPanelButton {
  normal: string;
  hover: string;
  pressed: string;
}

/**
 * Where a part's places come from: measured on the game's window, no file placing any, or inferred, the game not seen
 * with it. The art's own sizes are the sprite index's.
 */
export type SkillPanelOrigin = 'measured' | 'inferred';

/** What a skill's sockets are drawn with, in an expanded row or a collapsed one. Every place is a centre, from the row's top left. */
export interface SkillPanelSockets {
  /** The skill's own socket. */
  skill: SkillPanelPoint;
  /** Its ring, drawn first. */
  ring: { image: string; width: number; height: number };
  /** The size of a gem's item art (gem-extractor's `itemArt`) in it. */
  gemArt: number;
  /** The size of a {@link SkillPanelData.granted} plate in it. */
  plate: number;
  /** The support sockets, left to right. */
  supports: SkillPanelPoint[];
  /** A support socket's ring with its dark inside, drawn first: an empty socket is this alone. */
  supportRing: { image: string; width: number; height: number };
  /** The ring alone, drawn over a socketed support's art. */
  supportRingTop: string;
  /** The rings of a meta gem's row in their places, of the same sizes: its own is gold, and its sockets take skills too. */
  meta: { ring: string; supportRing: string; supportRingTop: string };
  /** The size of a support's item art, and of a lineage support's `socketArt`, in it. */
  supportArt: number;
  /** The circle that art shows through, its diameter: the art is larger than the socket, so cut it there. */
  supportHole: number;
}

export interface SkillPanelRow {
  width: number;
  /** An expanded row: its art and its height, the sockets' holes drawn in. */
  expanded: { image: string; height: number };
  /** A collapsed row, one line: the head of an expanded one alone. */
  collapsed: { image: string; height: number };
  /**
   * A row of a minion skill with commands: the head (`collapsed`'s art), a band per command under it, then the sockets'
   * band. The bands' art is by the command's place.
   */
  commands: { images: string[]; height: number; sockets: { image: string; height: number }; source: SkillPanelOrigin };
  /** The button at its start: `collapse` on an expanded row, `expand` on a collapsed one. */
  toggle: SkillPanelBox & { collapse: SkillPanelButton; expand: SkillPanelButton };
  /** The skill's icon (gem-extractor's `icon`), and what goes over it. */
  icon: SkillPanelBox & {
    frame: SkillPanelPiece;
    /** A persistent skill that is on: the light running round its icon. */
    active: SkillPanelPiece;
    /** The ornate frame of a persistent buff that is on. */
    buff: SkillPanelPiece;
    /** The red mark of a skill something is wrong with. */
    warning: SkillPanelPiece;
  };
  /** The left end of the skill's name, at its middle height; an expanded row's only. */
  name: SkillPanelPoint;
  /** "Level:", its left end, and the number's middle; an expanded row's only. */
  level: { label: SkillPanelPoint; value: SkillPanelPoint };
  /** The box the game writes a number of the skill in, or the number of its minions. */
  stat: SkillPanelPiece & {
    text: SkillPanelPoint;
    arrow: SkillPanelPiece;
    /** White art the game tints: the text's colour, or grey where the button does nothing. */
    minus: SkillPanelPiece;
    plus: SkillPanelPiece;
    /** The weapon set the skill is used with, by the set. */
    weaponSets: Record<1 | 2 | 3, SkillPanelPiece>;
  };
  /** The skill effect button at its end. */
  effect: SkillPanelPiece & { icon: SkillPanelPiece };
}

/** A command's band, its places from the band's top left. */
export interface SkillPanelCommand {
  icon: SkillPanelBox & { frame: SkillPanelPiece };
  /** The crown over its icon's corner. */
  crown: SkillPanelPiece;
  name: SkillPanelPoint;
  /** The box of its stat, which no sprite of the patch is found to be: a black box with a thin gold border. And its text's middle. */
  stat: SkillPanelBox & { text: SkillPanelPoint };
}

export interface SkillPanelData {
  /** The window's size, its title bar counted in. */
  width: number;
  height: number;
  /** Drawn first, wider than the window: cut at its edges. */
  background: SkillPanelPiece;
  /** Drawn over the rows. */
  frame: SkillPanelPiece;
  titleBar: SkillPanelPiece;
  close: SkillPanelPiece & { hover: string; pressed: string };
  /** The middle of the title. */
  title: SkillPanelPoint;
  /** The middle of the two lines of the "Support Gem Capacity" text. */
  capacity: SkillPanelPoint[];
  /** The part of the window the rows show through, scrolled. */
  viewport: SkillPanelBox;
  /** Where the first row starts, at the window's top left before any scroll, and the gap between two rows. */
  rows: { x: number; y: number; gap: number };
  row: SkillPanelRow;
  command: SkillPanelCommand;
  sockets: { expanded: SkillPanelSockets; collapsed: SkillPanelSockets };
  /**
   * What the skill's own socket shows where no gem of the character's is in it, by gem-core's `SkillInstance.source`: the
   * crossed weapons of an item's skill and of a weapon's attack, the clover of an ascendancy's.
   */
  granted: { item: string; weapon: string; passive: string };
  /**
   * A skill or a support on the pointer: its item art at its size as an item, out of any ring. A skill carries its
   * supports beside it: their middles from its own, left to right.
   */
  carried: { size: number; supports: SkillPanelPoint[] };
  /** The scrollbar beside the rows: its place, and its two pieces, stretched down it. */
  scrollbar: SkillPanelBox & { track: string; thumb: string };
  /** The layout as a whole; `row.commands` and `lineage` say their own. */
  source: SkillPanelOrigin;
  /** How a lineage support's art is sized in a socket. */
  lineage: { source: SkillPanelOrigin };
}
