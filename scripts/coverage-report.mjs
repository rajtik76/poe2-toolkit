// Prints the coverage of every workspace as Markdown, for the CI job summary and the pull request comment. Run it after
// `npm run test:coverage`, which writes each workspace's coverage/coverage-summary.json.

import { fileURLToPath } from 'node:url';

import { coverageTable, readCoverage } from './lib/coverage.mjs';

const root = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url));
const workspaces = readCoverage(root);

if (workspaces.length === 0) {
  console.error('No coverage/coverage-summary.json in any workspace: run "npm run test:coverage" first.');
  process.exit(1);
}

// The marker lets the pull request comment be found and replaced on the next push.
console.log(`<!-- coverage-report -->\n## Coverage\n\n${coverageTable(workspaces)}`);
