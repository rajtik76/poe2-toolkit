#!/usr/bin/env node
// Publishes every package whose current version is not yet on npm, in dependency order. Run by the Release workflow after
// `npm run build`; assumes npm trusted publishing (OIDC) is set up for each package.
//
// `--pending` publishes nothing: it lists the versions npm does not have yet and, in GitHub Actions, sets the step output
// `pending` to true or false, so the workflow can skip the build when a push changed no version.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ROOT, selectPackages } from './lib/release-packages.mjs';

const REGISTRY = 'https://registry.npmjs.org';
const { values } = parseArgs({
  options: {
    package: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    pending: { type: 'boolean', default: false },
  },
});

// npm signs provenance into Sigstore's transparency log (Rekor) before it uploads anything, and Rekor goes through spells
// of answering 500. Such a failure uploads nothing, so the publish is retried after each of these pauses.
const TLOG_FAILURE = /TLOG_CREATE_ENTRY_ERROR|error creating tlog entry/i;
const RETRY_DELAYS_MS = (process.env.RELEASE_RETRY_DELAYS_MS ?? '30000,60000,120000').split(',').map(Number);

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

const packages = selectPackages(values.package);

function publishedVersion(name, version) {
  try {
    const out = execFileSync('npm', ['view', `${name}@${version}`, 'version', '--json', '--registry', REGISTRY], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    // npm 12 returns a JSON array even for an exact version, older CLIs a scalar.
    const result = JSON.parse(out.toString());
    const versions = Array.isArray(result) ? result : [result];

    if (!versions.every(item => typeof item === 'string')) {
      throw new Error(`Unexpected npm version response for ${name}@${version}`);
    }

    return versions.includes(version) ? version : null;
  } catch (error) {
    // Only an absent package/version means publish. Auth or registry outages must fail.
    let code;

    try {
      code = JSON.parse(error.stdout?.toString() || '{}').error?.code;
    } catch {
      // not npm's JSON error: a real lookup failure
    }

    if (code === 'E404') {
      return null;
    }

    throw new Error(`Could not check ${name}@${version} on npm.`, { cause: error });
  }
}

if (values.pending) {
  const pending = packages.filter(({ name, version }) => publishedVersion(name, version) !== version);

  for (const { name, version } of pending) {
    console.log(`pending ${name}@${version}`);
  }

  console.log(pending.length === 0 ? 'Nothing to publish - all versions current.' : `${pending.length} package(s) to publish.`);

  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `pending=${pending.length > 0}\n`);
  }

  process.exit(0);
}

let published = 0;

for (const { dir, name, version } of packages) {
  if (publishedVersion(name, version) === version) {
    console.log(`skip   ${name}@${version} (already on npm)`);
    continue;
  }

  console.log(`${values['dry-run'] ? 'dry-run' : 'publish'} ${name}@${version}`);

  const args = ['publish', `./packages/${dir}`, '--access', 'public', '--registry', REGISTRY];

  if (values['dry-run']) {
    args.push('--dry-run');
  }

  // stderr is captured (and echoed) so a failed publish can be told apart below. stdin stays the terminal's: npm only
  // waits for a 2FA confirmation when stdin and stdout are both a TTY, which a manual publish-all.sh run needs and CI
  // never has.
  const publish = () => {
    const run = spawnSync('npm', args, {
      cwd: fileURLToPath(ROOT),
      stdio: ['inherit', 'inherit', 'pipe'],
    });
    const text = run.stderr?.toString() ?? '';
    process.stderr.write(text);

    return { run, text };
  };
  let { run: result, text: stderr } = publish();

  for (const delay of RETRY_DELAYS_MS) {
    if (result.status === 0 || !TLOG_FAILURE.test(stderr)) {
      break;
    }

    console.log(`retry  ${name}@${version} in ${delay / 1000} s (Sigstore transparency log failed, nothing was uploaded)`);
    sleep(delay);
    ({ run: result, text: stderr } = publish());
  }

  if (result.status === 0) {
    published++;
    continue;
  }

  // The check above is best-effort: a sibling run can publish this version in between, and npm answers with a fatal E403.
  // That proves the version exists (a re-query may still 404, the read side lags), so skip rather than fail the release.
  // npm words it as a published or, under trusted publishing, a staged version (E409).
  if (/cannot publish over (the )?previously (published|staged) version/i.test(stderr) || publishedVersion(name, version) === version) {
    console.log(`skip   ${name}@${version} (published concurrently)`);
    continue;
  }

  console.error(`If npm reports an OIDC authentication error, verify the saved Trusted Publisher at https://www.npmjs.com/package/${name}/access: owner rajtik76, repository poe2-toolkit, workflow release.yml, empty environment, Allow npm publish enabled.`);

  throw new Error(`npm publish failed for ${name}@${version}.`, { cause: result.error });
}

console.log(published === 0 ? 'Nothing to publish - all versions current.' : `${values['dry-run'] ? 'Validated' : 'Published'} ${published} package(s).`);
