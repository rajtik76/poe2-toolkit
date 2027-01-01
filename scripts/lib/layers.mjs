// The packages that read the game's files against those an app runs, by their names.

/** A package that reads the game's files: an extractor, or ggpk and what it reads them with. */
const READS_FILES = /^@poe2-toolkit\/(?:ggpk|patch-version|[a-z-]+-extractor)$/;

/**
 * What breaks the rule that no package an app runs depends on one that reads the game's files: each such dependency of a
 * package that is not one of those. What only tests use, in `devDependencies`, is no matter.
 */
export function layerProblems(manifests) {
  return manifests
    .filter(({ name }) => !READS_FILES.test(name))
    .flatMap(({ name, dependencies = {}, peerDependencies = {} }) =>
      Object.keys({ ...dependencies, ...peerDependencies }).filter(dep => READS_FILES.test(dep) || dep === 'pathofexile-dat').map(dep => `${name} depends on ${dep}`));
}
