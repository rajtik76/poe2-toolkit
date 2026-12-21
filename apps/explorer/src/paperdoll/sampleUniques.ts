import type { UniqueDefinition } from '@poe2-toolkit/item-core';

/**
 * The example's uniques as an app supplies them to item-core: the game's data has no unique's base, mods or sockets.
 * Taken from Path of Building's `src/Export/Uniques/body.lua` (Tabula Rasa's `Sockets: J J J J J J`, poe2db's "Has 6
 * Jewel Sockets (Hidden)"). The toolkit ships none: this is the sheet's own data.
 */
export const SAMPLE_UNIQUES: readonly UniqueDefinition[] = [{ unique: 'Tabula Rasa', base: 'Garment', jewelSockets: 6, explicits: [] }];
