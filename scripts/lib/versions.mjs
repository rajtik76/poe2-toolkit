// The packages share one version and need each other at `^<that version>`. Shared by set-version.mjs, which writes it, and
// check-versions.mjs, which CI runs.
const SCOPE = '@poe2-toolkit/';
const FIELDS = ['dependencies', 'devDependencies', 'peerDependencies'];

/** The package.json content moved to a version, its ranges of the toolkit's other packages with it. */
export function withVersion(manifest, version) {
  const moved = { ...manifest, version };

  for (const field of FIELDS.filter(name => manifest[name])) {
    moved[field] = Object.fromEntries(
      Object.entries(manifest[field]).map(([name, range]) => [name, name.startsWith(SCOPE) ? `^${version}` : range]),
    );
  }

  return moved;
}

/** What keeps the packages from sharing the first one's version, a line per problem. */
export function versionProblems(manifests) {
  const { version } = manifests[0];

  return manifests.flatMap(manifest => [
    ...(manifest.version === version ? [] : [`${manifest.name} is ${manifest.version}, not ${version}`]),
    ...FIELDS.flatMap(field => Object.entries(manifest[field] ?? {}))
      .filter(([name, range]) => name.startsWith(SCOPE) && range !== `^${version}`)
      .map(([name, range]) => `${manifest.name} needs ${name} ${range}, not ^${version}`),
  ]);
}
