import type { TooltipData } from '@poe2-toolkit/tooltip-core';

const header = (kind: string) => ({ left: `Art/${kind}Left`, middle: `Art/${kind}Middle`, right: `Art/${kind}Right` });

/** tooltip-extractor's tooltips.json, small: the colours the tree's tooltips use, two linked popups, the art. */
export function tooltipsJson(): TooltipData {
  return {
    colours: { magic: '#8888ff', skillpopuptitle: '#f9e6ca', unique: '#af6025', title: '#e7b478', valuedefault: '#dbd9ce' },
    keywords: {
      Movement: { term: 'Movement Speed', definition: 'How fast you [Move|move].' },
      Move: { term: 'Move', definition: 'Walking about.' },
    },
    art: {
      passive: { headers: { normal: header('Normal'), notable: header('Notable'), keystone: header('Keystone'), jewel: header('Jewel') } },
      pin: { pin: 'Art/Pin', close: 'Art/Close', background: 'Art/PinBg' },
    },
    anointments: { Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' } },
  };
}
