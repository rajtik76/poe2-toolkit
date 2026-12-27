/** The names of the jewels' sizes, as a jewel's "Radius" line shows them. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

interface RadiusRow { ID: string; Radius: number }
interface ClientStringRow { Id?: string; Text?: string }

/**
 * Each size's name ("Very Large") by its `PassiveJewelRadii.Radius`, which a jewel's mods give
 * (`local_jewel_effect_base_radius`): the text of `ClientStrings` `JewelRadius<ID>`.
 *
 * @throws for a size without a text.
 */
export async function buildJewelRadii(source: GgpkSource): Promise<Record<string, string>> {
  const texts = new Map(((await source.table('ClientStrings')) as ClientStringRow[]).map((row) => [row.Id, row.Text]));

  return Object.fromEntries(
    ((await source.table('PassiveJewelRadii')) as unknown as RadiusRow[]).map(({ ID, Radius }) => {
      const name = texts.get(`JewelRadius${ID}`);

      if (!name) {
        throw new Error(`ClientStrings has no JewelRadius${ID}`);
      }

      return [Radius, name];
    }),
  );
}
