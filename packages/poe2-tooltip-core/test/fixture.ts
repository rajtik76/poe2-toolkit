import type { TreeNode } from '@poe2-toolkit/tree-core';

import type { TooltipData } from '../src/index.js';

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });

export const DATA: TooltipData = {
  colours: { magic: '#8888ff', unique: '#af6025', skillpopuptitle: '#f9e6ca', title: '#e7b478', valuedefault: '#dbd9ce', fire: '#d64119' },
  keywords: {
    Hit: { term: 'Hit Damage', definition: 'Any damage that isn\'t damage over time is [Hit] damage.' },
    Ignite: { term: 'Ignite', definition: 'Ignite is an [Ailments|Ailment] that deals [Fire] damage.\r\n\r\nIt lasts 4 seconds.' },
    Fire: { term: 'Fire Damage', definition: 'One of the five damage types.' },
  },
  art: {
    passive: {
      headers: { normal: header('normal'), notable: header('notable'), keystone: header('keystone'), jewel: header('jewel') },
    },
    pin: { pin: 'pin', close: 'close', background: 'pin-bg' },
  },
  anointments: {
    Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' },
    Fear: { name: 'Concentrated Liquid Fear', icon: 'Art/Fear.dds' },
  },
};

export function node(extra: Partial<TreeNode> = {}): TreeNode {
  return { skill: 1, group: 1, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: 'Node', icon: '', stats: [], ...extra };
}
