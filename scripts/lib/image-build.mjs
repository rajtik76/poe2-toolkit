// The Explorer's image builds only the packages its extract needs, by hand and in order. Shared by
// check-image-build.mjs, which CI runs, and its test.
const BUILD = /npm run (?:build -w @poe2-toolkit\/([a-z-]+)|([a-z:]+))/g;
const IMPORT = /^(?:import|export|\}).*from '@poe2-toolkit\/([a-z-]+)/gm;

/** The packages the commands build, in order, the root's own scripts (`npm run build:tree`) followed. */
export function builtPackages(commands, rootScripts) {
  return [...commands.matchAll(BUILD)].flatMap(([, name, script]) => (name ? [name] : builtPackages(rootScripts[script] ?? '', rootScripts)));
}

/** The toolkit's packages a source imports, each once. */
export const importedPackages = source => [...new Set([...source.matchAll(IMPORT)].map(([, name]) => name))];

/** What keeps the packages from building in that order, a line per problem. `imports`: what each package's source imports. */
export function imageBuildProblems(built, imports) {
  return built.flatMap((name, at) =>
    imports[name]
      .filter(needed => needed !== name && !built.slice(0, at).includes(needed))
      .map(needed => `${name} imports ${needed}, which is ${built.includes(needed) ? 'built after it' : 'not built'}`));
}

const CACHE_MOUNT = /--mount=type=cache,\S*target=([^\s,]+)\S*/g;

/**
 * The Dockerfile with its build caches empty at every build. `--no-cache` leaves what a cache mount holds, such as the
 * table schema an earlier build fetched, and a server without that cache would build from another one.
 *
 * @throws If the Dockerfile has no cache mount this finds: one written another way would be kept without a word.
 */
export function withoutBuildCaches(dockerfile) {
  const fresh = dockerfile.replace(CACHE_MOUNT, '--mount=type=tmpfs,target=$1');

  if (fresh === dockerfile || fresh.includes('type=cache')) {
    throw new Error('a cache mount of the Dockerfile was not found: see withoutBuildCaches');
  }

  return fresh;
}
