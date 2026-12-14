/** Characterization test: rebuild the tooltip data from a real GGPK extract and assert it reproduces the golden `tooltips.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildAnointments, buildKeywords, readMarkupColours, TOOLTIP_ART } from '../src/index.js';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_TOOLTIPS = join(GOLDEN, 'tooltips.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'KeywordPopups.json')) && existsSync(join(CACHE_DIR, readPatch())) && existsSync(GOLDEN_TOOLTIPS);
}

describe.skipIf(!available())('tooltips 1:1 against the golden', () => {
  let built: TooltipData;
  let golden: TooltipData;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = {
      colours: await readMarkupColours(source),
      keywords: await buildKeywords(source),
      art: TOOLTIP_ART,
      anointments: await buildAnointments(source),
    };
    golden = JSON.parse(readFileSync(GOLDEN_TOOLTIPS, 'utf8')) as TooltipData;
  });

  it('reproduces the colours, keywords, art and anointment items exactly', () => {
    expect(built).toEqual(golden);
  });
});
