/** Which colour each part of a tooltip is drawn in. The game's client decides it, not its data. */

/** The colours of a tooltip's parts, as keys of {@link TooltipData.colours}. */
export const TOOLTIP_COLOURS = {
  /** A passive node's name. */
  nodeTitle: 'skillpopuptitle',
  /** A passive node's stat lines. */
  nodeStats: 'magic',
  /** A passive node's flavour text, in italics. */
  nodeFlavour: 'unique',
  /** The line over a quest reward's options, in italics. */
  optionsHint: 'default',
  /** "Unallocated" at the foot of an Atlas passive's tooltip. */
  unallocated: 'default',
  /**
   * The lines of an option not picked: the picked one's are `nodeStats`, these are dimmed and paler. No markup colour is
   * this one: it is measured from the game's tooltips.
   */
  optionUnpicked: '#7474ae',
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
  /**
   * An augment's row labels ("Stack Size: ", "Limited to: ", "Requires: "), its type and its description. The augment
   * colours are measured from the game's tooltips of runes, soul cores and idols, each the markup colour it matches.
   */
  augmentLabel: 'default',
  /** The value of an augment's row ("1/10", "1 Ancient Augment", "Level 60"). */
  augmentValue: 'valuedefault',
  /** An augment's "Socket-bound". */
  augmentSocketBound: 'enchanted',
  /** An augment's effect lines. */
  augmentEffects: 'magic',
  /** An augment's flavour text, in italics. */
  augmentFlavour: 'unique',
  /** An augment's description, in italics. */
  augmentDescription: 'default',
  /** The title of a support gem's skill box ("Supportable Skills"): the gem's label colour. */
  panelTitle: '#6f9a98',
  /**
   * A skill's name in a support gem's skill box, a further skill under it, and the frame round its icon: `#847b61` in
   * the game's screenshots, the markup colour `bracketvalues`.
   */
  panelSkill: 'bracketvalues',
  /** An item's class line and the labels of its rows ("Armour: ", "Requires: "). */
  itemLabel: 'default',
  /** The value of an item's row that no mod or quality changes, and what follows "Requires: ". */
  itemValue: 'valuedefault',
  /** A requirement the character does not meet. */
  itemUnmet: 'unmet',
  /** The value of an item's row that a mod or its quality changes, and its quality. */
  itemAugmented: 'augmented',
  /** An item's implicit and explicit mod lines. */
  itemMods: 'magic',
  /** A fractured mod's line, `#a39261` measured on the game's tooltip. */
  itemFractured: 'fractured',
  /** A crafted mod's line, `#b9dbf2` measured. */
  itemCrafted: 'crafted',
  /**
   * The labels at the edges of the advanced view ("Prefix", "T4"). No colour of the game's UI settings is this one: it is
   * measured from the game's tooltips.
   */
  itemEdge: '#aaaaaa',
  /**
   * The mark of a desecrated mod in the advanced view ("T3"), where another's is in `itemEdge`. No markup colour:
   * a colour of the game's UI settings, `#a8d953` measured on the game's tooltip.
   */
  itemDesecratedMark: 'VeiledModAbyssHighlighted',
  /** The mark of a desecrated mod of the Genesis Tree, a colour of the UI settings too, `#d173cc` measured. */
  itemBreachMark: 'VeiledModBreachHighlighted',
  /**
   * The line of a Vaal unique modifier, white on the game's tooltip (`#ffffff` measured, paler than `valuedefault`); the
   * game's market draws it in `vaalmutated`.
   */
  itemVaalMods: '#ffffff',
  /** The mark of a Vaal unique modifier in the advanced view ("V"). */
  itemVaalMark: 'vaalmutated',
  /** The line of a mod both fractured and crafted (Essence of the Breach's): by the colour's name, not seen in the game. */
  itemFracturedCrafted: 'FracturedCraftedModBase',
  /**
   * An item's enchantments: a corruption's mods, an instilled notable. Measured on the game's tooltip, as its augments'
   * lines; the market draws a corruption's in the mods' blue.
   */
  itemEnchants: 'enchanted',
  /** The lines of the augments socketed in an item. */
  itemAugments: 'enchanted',
  /** An item's "Corrupted". */
  itemCorrupted: 'corrupted',
  /** The "Unmodifiable" of Fists of Stone: on two of the game's tooltips the colour of the item's implicits. */
  itemUnmodifiable: 'magic',
  /** An item's "Mirrored", seen on three items of the game's market. */
  itemMirrored: 'magic',
  /**
   * An item's "Sanctified": no markup colour of the game is named for it; the one the game draws it in, measured on its
   * tooltip (RGB 162, 145, 98 on a screenshot), is `fractured`'s (#a29162).
   */
  itemSanctified: 'fractured',
  /** A unique's flavour text, in italics. */
  itemFlavour: 'unique',
  /** A flask's or a charm's line on how it is used, in italics. */
  itemDescription: 'default',
  /** A weapon's fire, cold and lightning damage, each in its element's colour. */
  itemFire: 'fire',
  itemCold: 'cold',
  itemLightning: 'lightning',
  /** A weapon's chaos damage. */
  itemChaos: 'chaos',
} as const;
