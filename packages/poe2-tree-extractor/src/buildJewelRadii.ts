/** The circles jewels draw on the tree: the sizes in tree coordinates, the jewel bases that have one, and the art. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import type { JewelRadii, JewelRadiusArt, JewelRadiusSize } from '@poe2-toolkit/tree-core';

import { assertRequiredRows } from './assertRequiredRows.js';

interface RadiusRow { ID: string; Radius: number; RingInnerRadius: number; RingOuterRadius: number }
interface RadiusArtRow { Id: string; Circle1: string; Circle2: string; Inverse1: string; Inverse2: string }
interface AlternateArtRow { JewelRadiiArt?: number | null }
interface ConstantRow { Id: string; Value: number; Divisor: number }
interface ClientStringRow { Id: string; Text: string }
interface StatRow { Id?: string }
interface ModRow { Stat1: number | null; Stat1Value: number[] }
interface BaseRow { Id: string; Name: string; Implicit_Mods: number[] }

/** What a size is multiplied by to give tree coordinates: 0.84. */
const SCALE = 'PassiveTreeJewelDistanceMultiplier';

/** The stat a jewel's implicit sets its size with, by `PassiveJewelRadii.Radius`. */
const BASE_RADIUS = 'local_jewel_effect_base_radius';

/** The set of every jewel no other set is for. */
const DEFAULT_ART = 'Default';

function named<T extends { Id: string }>(rows: T[], table: string, id: string): T {
  const row = rows.find((candidate) => candidate.Id === id);

  if (!row) {
    throw new Error(`${table} has no row ${id}`);
  }

  return row;
}

export async function buildJewelRadii(source: GgpkSource): Promise<JewelRadii> {
  const Radii = assertRequiredRows<RadiusRow>(
    await source.table('PassiveJewelRadii'), 'PassiveJewelRadii', ['ID', 'Radius', 'RingInnerRadius', 'RingOuterRadius'],
  );
  const Constants = assertRequiredRows<ConstantRow>(await source.table('GameConstants'), 'GameConstants', ['Id', 'Value', 'Divisor']);
  const Strings = assertRequiredRows<ClientStringRow>(await source.table('ClientStrings'), 'ClientStrings', ['Id', 'Text']);
  const { Value, Divisor } = named(Constants, 'GameConstants', SCALE);
  const scaled = (size: number): number => (size * Value) / Divisor;

  const sizes: JewelRadiusSize[] = Radii.map((row) => ({
    id: row.ID,
    name: named(Strings, 'ClientStrings', `JewelRadius${row.ID}`).Text,
    radius: scaled(row.Radius),
    ringInner: scaled(row.RingInnerRadius),
    ringOuter: scaled(row.RingOuterRadius),
  }));

  return { sizes, bases: await basesWithRadius(source, Radii), art: await artSets(source) };
}

/** The jewel bases whose implicit gives them a size (the Time-Lost ones), by id. */
async function basesWithRadius(source: GgpkSource, radii: RadiusRow[]): Promise<Record<string, string>> {
  const Stats = (await source.table('Stats')) as StatRow[];
  const Mods = assertRequiredRows<ModRow>(await source.table('Mods'), 'Mods', ['Stat1', 'Stat1Value']);
  const BaseItemTypes = assertRequiredRows<BaseRow>(await source.table('BaseItemTypes'), 'BaseItemTypes', ['Id', 'Name', 'Implicit_Mods']);
  const stat = Stats.findIndex((row) => row.Id === BASE_RADIUS);

  // Without it no base would have a size, and the Time-Lost jewels would lose their circle unseen.
  if (stat < 0) {
    throw new Error(`Stats has no row ${BASE_RADIUS}`);
  }

  const bases: Record<string, string> = {};

  for (const base of BaseItemTypes) {
    const implicit = base.Implicit_Mods.map((mod) => Mods[mod]).find((mod) => mod?.Stat1 === stat);

    if (!base.Name || !implicit) {
      continue;
    }

    const size = radii.find((row) => row.Radius === implicit.Stat1Value[0]);

    if (!size) {
      throw new Error(`${base.Name}: no PassiveJewelRadii row has the radius ${String(implicit.Stat1Value[0])}`);
    }

    bases[base.Id] = size.ID;
  }

  return bases;
}

/** The default art and the sets of the timeless jewels' conquerors. The other sets are microtransactions'. */
async function artSets(source: GgpkSource): Promise<Record<string, JewelRadiusArt>> {
  const Art = assertRequiredRows<RadiusArtRow>(
    await source.table('PassiveJewelRadiiArt'), 'PassiveJewelRadiiArt', ['Id', 'Circle1', 'Circle2', 'Inverse1', 'Inverse2'],
  );
  const Alternate = (await source.table('AlternateTreeArt')) as AlternateArtRow[];
  const conquerors = new Set(Alternate.map((row) => row.JewelRadiiArt));
  const sets = [named(Art, 'PassiveJewelRadiiArt', DEFAULT_ART), ...Art.filter((row, index) => row.Id !== DEFAULT_ART && conquerors.has(index))];

  return Object.fromEntries(
    sets.map((row) => [row.Id, { circles: [row.Circle1, row.Circle2], inverse: [row.Inverse1, row.Inverse2] }]),
  );
}
