/**
 * What a support gem takes of the character's support gem capacity: one support per 5 points of an attribute, counted
 * over every socketed support. Nothing node-only: it is also exported alone as
 * `@poe2-toolkit/gem-extractor/support-requirement`, for a page.
 */

/**
 * The attribute points a socketed support takes from the character's support gem capacity. No table holds the number:
 * the game states it in `ClientStrings.SupportGemCountInfoPopup`, "You can socket one Support Gem per 5 points in the
 * corresponding Attribute." Path of Building does not model it.
 */
export const SUPPORT_ATTRIBUTE_POINTS = 5;

/** A support's "Support Requirements" row: the points it takes of each attribute, 0 for one it does not need. */
export interface SupportRequirement {
  str: number;
  dex: number;
  int: number;
}

const ATTRIBUTES = ['str', 'dex', 'int'] as const;

/** `Gem.supportRequirement` from a gem's attribute weights (`Gem.req`): the fixed points for each weighed attribute. */
export function supportRequirement(req: SupportRequirement, isSupport: boolean): SupportRequirement | null {
  if (!isSupport || ATTRIBUTES.every((attribute) => req[attribute] === 0)) {
    return null;
  }

  const points = (percent: number): number => (percent > 0 ? SUPPORT_ATTRIBUTE_POINTS : 0);

  return { str: points(req.str), dex: points(req.dex), int: points(req.int) };
}

/** A gem as {@link supportBrackets} reads it: gem-extractor's `Gem`, or anything with its `supportRequirement`. */
export interface SupportGemLike {
  supportRequirement: SupportRequirement | null;
}

/**
 * The number the game prints in brackets after each attribute of a support's "Support Requirements" row, "+5 Dex
 * (10)": the points of that attribute every socketed support takes together, this one included. A gem that is not
 * socketed (one in the inventory) counts as if it were, so it shows what socketing it would need. Checked in the game:
 * with two Dex supports socketed both show 10 and one in the inventory 15; with a third socketed all show 15.
 *
 * `socketed` lists every support gem the character has socketed, over all its skills, one entry per gem. Only the
 * attributes `gem` takes come back, ready for tooltip-core's `supportBrackets`; null for a gem that takes none.
 */
export function supportBrackets(
  gem: SupportGemLike,
  socketed: readonly SupportGemLike[],
  { isSocketed }: { isSocketed: boolean },
): Partial<SupportRequirement> | null {
  const own = gem.supportRequirement;

  if (!own) {
    return null;
  }

  const brackets: Partial<SupportRequirement> = {};

  for (const attribute of ATTRIBUTES) {
    if (own[attribute] > 0) {
      const total = socketed.reduce((sum, other) => sum + (other.supportRequirement?.[attribute] ?? 0), 0);

      brackets[attribute] = total + (isSocketed ? 0 : own[attribute]);
    }
  }

  return brackets;
}
