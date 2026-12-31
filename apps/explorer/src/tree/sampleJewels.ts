import { jewelSocketProblem } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, JewelInfo, TreeData } from '@poe2-toolkit/tree-core';

const timeLost = (mods: string[]): JewelInfo => ({ name: 'Time-Lost Ruby', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelRadiusStr', mods });

/** Jewels to try in a picked socket, one per kind of circle the game draws, with the lines that set it as an item shows them. */
export const SAMPLE_JEWELS: readonly { label: string; jewel: JewelInfo }[] = [
  { label: 'Time-Lost Ruby (Small)', jewel: timeLost([]) },
  { label: 'Time-Lost Ruby (Medium)', jewel: timeLost(['Upgrades Radius to Medium']) },
  { label: 'Time-Lost Ruby (Large)', jewel: timeLost(['Upgrades Radius to Large']) },
  { label: 'Time-Lost Ruby (Very Large)', jewel: timeLost(['Upgrades Radius to Very Large']) },
  {
    label: 'Controlled Metamorphosis (Medium ring)',
    jewel: {
      name: 'Controlled Metamorphosis',
      rarity: 'UNIQUE',
      base: 'Metadata/Items/Jewels/JewelDiamond',
      radius: 'Variable',
      mods: ['Only affects Passives in Medium Ring', 'Passives in Radius can be Allocated without being connected to your tree'],
    },
  },
  {
    label: 'From Nothing (around Conduit)',
    jewel: {
      name: 'From Nothing',
      rarity: 'UNIQUE',
      base: 'Metadata/Items/Jewels/JewelDiamond',
      radius: 'Small',
      mods: ['Passives in Radius of Conduit can be Allocated\nwithout being connected to your tree'],
    },
  },
  {
    label: 'Heroic Tragedy (Kalguur)',
    jewel: {
      name: 'Heroic Tragedy',
      rarity: 'UNIQUE',
      base: 'Metadata/Items/Jewels/JewelTimeless',
      radius: 'Very Large',
      mods: ['Remembrancing 100 songworthy deeds by the line of Vorana\nPassives in radius are Conquered by the Kalguur'],
    },
  },
  {
    label: 'Undying Hate (Abyssals)',
    jewel: {
      name: 'Undying Hate',
      rarity: 'UNIQUE',
      base: 'Metadata/Items/Jewels/JewelTimeless',
      radius: 'Very Large',
      mods: ['Glorifying the defilement of 100 souls in tribute to Amanamu\nPassives in radius are Conquered by the Abyssals'],
    },
  },
  { label: 'Ruby (no circle)', jewel: { name: 'Ruby', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelStr', mods: [] } },
];

/** The samples the socket takes, by tree-core's `jewelSocketProblem`. */
export function jewelsFor(data: TreeData, socket: number): typeof SAMPLE_JEWELS {
  return SAMPLE_JEWELS.filter(({ jewel }) => jewelSocketProblem(data, socket, jewel) === null);
}

/** The build with the sample `label` in `socket`, which it allocates; as it was for no such sample, or one the socket does not take. */
export function withSampleJewel(data: TreeData, allocation: BuildAllocation, socket: number, label: string): BuildAllocation {
  const sample = jewelsFor(data, socket).find((candidate) => candidate.label === label);

  return sample ? { ...allocation, allocated: [...allocation.allocated, socket], jewels: { [socket]: sample.jewel } } : allocation;
}
