import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The folders that hold workspaces, as the root package.json names them. */
const WORKSPACE_DIRS = ['packages', 'apps'];

export const METRICS = ['statements', 'branches', 'functions', 'lines'];

/** Every workspace under root that has a coverage/coverage-summary.json: its package name and its totals. */
export function readCoverage(root) {
  const workspaces = [];

  for (const dir of WORKSPACE_DIRS) {
    if (!existsSync(join(root, dir))) {
      continue;
    }

    for (const name of readdirSync(join(root, dir)).sort()) {
      const summary = join(root, dir, name, 'coverage/coverage-summary.json');

      if (existsSync(summary)) {
        workspaces.push({
          name: JSON.parse(readFileSync(join(root, dir, name, 'package.json'), 'utf8')).name,
          total: JSON.parse(readFileSync(summary, 'utf8')).total,
        });
      }
    }
  }

  return workspaces;
}

function percent({ covered, total }) {
  const ratio = total === 0 ? 1 : covered / total;

  return `${(Math.floor(ratio * 10000) / 100).toFixed(2)} %`;
}

/** A Markdown table of the workspaces' coverage, one row each and one for all of them together. */
export function coverageTable(workspaces) {
  const all = Object.fromEntries(
    METRICS.map((metric) => [
      metric,
      workspaces.reduce(
        (sum, { total }) => ({ covered: sum.covered + total[metric].covered, total: sum.total + total[metric].total }),
        { covered: 0, total: 0 },
      ),
    ]),
  );
  const row = (name, total) => `| ${name} | ${METRICS.map((metric) => percent(total[metric])).join(' | ')} |`;

  return [
    '| Package | Statements | Branches | Functions | Lines |',
    '|---|--:|--:|--:|--:|',
    ...workspaces.map(({ name, total }) => row(`\`${name}\``, total)),
    row('**All**', all),
  ].join('\n');
}
