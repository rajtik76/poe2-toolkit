/** The skills window from a real GGPK extract: every sprite is in the patch. Skipped without one. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { extractSkillPanel, skillPanelArt } from '../src/index';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
/** The first run on a patch downloads the art's bundles. */
const BUILD_TIMEOUT_MS = 60_000;
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');

describe.skipIf(!existsSync(join(EXTRACT, 'config.json')))('the skills window of the patch', () => {
  it('has all its art, the rows at the sizes measured', async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };
    const { data, icons } = await extractSkillPanel(await createCdnSource({ patch, tablesDir: join(EXTRACT, 'tables/English'), cacheDir: join(EXTRACT, '.cache') }));

    expect(icons.report).toEqual({ packed: skillPanelArt().length, missing: 0, missingRefs: [] });
    // A row with commands stacks the three bands of an expanded one.
    expect(data.row.expanded.height).toBe(data.row.collapsed.height + data.row.commands.sockets.height);
    expect([data.width, data.frame.width, data.row.width]).toEqual([970, 970, 840]);
    // The frame ends where the window does.
    expect(data.frame.y + data.frame.height).toBe(data.height);
  }, BUILD_TIMEOUT_MS);
});
