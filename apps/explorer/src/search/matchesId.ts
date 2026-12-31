/** The last part of a game id that is a path (`FourRing1` of `Metadata/Items/Rings/FourRing1`), else the whole id. */
export const lastPart = (id: string): string => id.slice(id.lastIndexOf('/') + 1);

/**
 * Whether a search (trimmed, in lower case) finds a record by its id: in the last part of a path, as its folders are
 * shared by hundreds of records ("arm" is in every `Metadata/Items/Armours/...`), in the whole of it once the search has
 * a "/" itself.
 */
export const matchesId = (id: string, needle: string): boolean => (needle.includes('/') ? id : lastPart(id)).toLowerCase().includes(needle);
