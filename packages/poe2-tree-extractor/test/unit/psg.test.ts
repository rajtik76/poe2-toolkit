/** The PSG parser on the real `metadata/passiveskillgraph.psg` of the patch, read through the CDN source. */

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { parsePsg } from '../../src/psg';
import { CACHE_DIR, PATCH, TABLES_DIR, inputsAvailable } from '../pipeline';

describe.skipIf(!inputsAvailable())('parsePsg on the real graph', () => {
  it('consumes the whole buffer and yields a non-trivial graph', async () => {
    const source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    const bytes = await source.file('metadata/passiveskillgraph.psg');
    const psg = parsePsg(bytes!);

    expect(psg.nodes.length).toBeGreaterThan(5000);
    expect(psg.groups.length).toBeGreaterThan(1000);
    expect(psg.passivesPerOrbit.length).toBeGreaterThan(0);
  });
});
