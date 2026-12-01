/**
 * @poe2-toolkit/patch-version - tells which Path of Exile 2 patch GGG's patch server serves right now. No dependencies,
 * no framework: poll {@link currentPatch} on whatever schedule suits you, or resolve `--patch latest` with
 * {@link resolvePatch}.
 */

export { currentPatch, LATEST_PATCH, readCdnUrl, resolvePatch, versionFromCdnUrl } from './patchServer.js';
export type { PatchServerOptions } from './patchServer.js';
