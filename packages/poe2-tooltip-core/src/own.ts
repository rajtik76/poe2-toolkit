/** A record's entry, own keys only: an id like "constructor" must not find the object's prototype. */
export const own = <T>(record: Readonly<Record<string, T>> | undefined, id: string): T | undefined => (record !== undefined && Object.hasOwn(record, id) ? record[id] : undefined);
