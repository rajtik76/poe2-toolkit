/** Which colour each part of a tooltip is drawn in. The game's client decides it, not its data. */

/** The colours of a tooltip's parts, as keys of {@link TooltipData.colours}. */
export const TOOLTIP_COLOURS = {
  /** A passive node's name. */
  nodeTitle: 'skillpopuptitle',
  /** A passive node's stat lines. */
  nodeStats: 'magic',
  /** A passive node's flavour text, in italics. */
  nodeFlavour: 'unique',
  /** A keyword popup's title. */
  keywordTitle: 'skillpopuptitle',
  /**
   * A keyword popup's text. No markup colour of the game's is this one: it is measured from GGG's own web passive tree,
   * and it is the colour of a gem's description too.
   */
  keywordText: '#baad86',
  /**
   * A gem's name. No markup colour of the game's is this one (`gem` and `ItemFrameType` give a darker teal): it is
   * measured from the game's own gem tooltip, as are the gem colours below that are not markup tags.
   */
  gemTitle: '#74cabf',
  /** The label of a gem's row ("Cost: "), its subtitle, and the label of a skill's or a stat set's tab. */
  gemLabel: '#6f9a98',
  /** A gem's further tags and the "Requires: " label. */
  gemTags: '#a19e9d',
  /** The value of a gem's row, and every number of its lines. */
  gemValue: 'valuedefault',
  /** The dash of a range, and the game's line on how a gem is used. */
  gemMuted: 'default',
  /** A gem's description, in italics: the colour of a keyword popup's text. */
  gemDescription: '#baad86',
  /** A gem's stat lines and quality bonus. */
  gemStats: 'magic',
  /** A gem's flavour text, in italics. */
  gemFlavour: 'unique',
} as const;
