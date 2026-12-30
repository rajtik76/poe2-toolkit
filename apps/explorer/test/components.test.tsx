import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JsonView } from '../src/inspector/JsonView';
import { NodePanel } from '../src/tree/NodePanel';
import { treeSourceName } from '../src/tree/treeSourceName';
import { TreeStats } from '../src/tree/TreeStats';
import { VirtualList } from '../src/ui/VirtualList';
import { byText, click, flush, render } from './dom';
import { rawTree } from './fixture';

const TREE = normalizeGggTree(rawTree(), '1.0.0.2');

describe('TreeStats', () => {
  const raw = rawTree();

  Object.assign(raw.nodes['300']!, { statIds: ['base_strength'], statValues: [10] });
  const data = normalizeGggTree(raw, '1.0.0.2');

  it("gives the build's totals with their passives, and the attributes of its class with them", () => {
    const host = render(<TreeStats data={data} allocation={{ classId: 0, allocated: [300] }} patch="1.0.0.2" />);
    const base = data.classes.find(({ id }) => id === 0)!.baseStr;

    expect(host.querySelector('.stat-breakdown summary')?.textContent).toBe('base_strength10');
    expect(host.querySelector('.stat-breakdown li')?.textContent).toBe('Life · passive 30010');
    expect(host.textContent).toContain('characterResistances(stats)');
    expect(host.textContent).toContain(`"str": ${base + 10}`);
  });

  it('says when the tree data is from before the values', () => {
    const host = render(<TreeStats data={TREE} allocation={{ classId: 0, allocated: [300] }} patch="1.0.0.2" />);

    expect(host.querySelector('.caption')?.textContent).toContain('extract it again');
    expect(host.querySelector('.stat-breakdown')).toBeNull();
  });

  it('gives no attributes for a tree without the class', () => {
    const host = render(<TreeStats data={data} allocation={{ classId: 9, allocated: [300] }} patch="1.0.0.2" />);

    expect(host.textContent).not.toContain('characterAttributes(base');
  });

  it('shows what changes the attributes and is not counted beside them', () => {
    const less = rawTree();

    Object.assign(less.nodes['300']!, { statIds: ['gemling_all_attributes_+%_final'], statValues: [-20] });
    const host = render(<TreeStats data={normalizeGggTree(less, '1.0.0.2')} allocation={{ classId: 0, allocated: [300] }} patch="1.0.0.2" />);

    expect(host.textContent).toContain('characterAttributes(base');
    expect(host.textContent).toMatch(/"notApplied": \[\s*\{\s*"stat": "gemling_all_attributes_\+%_final"/);
  });

  it('names what gives a stat', () => {
    expect(treeSourceName({ kind: 'jewel', socket: 21984, source: null })).toBe('jewel in 21984');
    expect(treeSourceName({ kind: 'quest', skill: 34570, name: 'Head of the Winter Wolf' })).toBe('Head of the Winter Wolf · quest 34570');
  });
});

describe('NodePanel', () => {
  const allocation = { classId: 0, allocated: [] };

  it('shows each stage on its tab, and the code', () => {
    const host = render(
      <NodePanel
        stages={{
          skill: 7,
          exported: { skill: 7, name: 'Raw', icon: 'i', stats: [] },
          core: undefined,
          placed: undefined,
          effect: undefined,
          shown: undefined,
          edges: [],
          connections: [],
          attributes: [],
          socket: null,
        }}
        sprites={[]}
        patch="1.0.0.2"
        data={TREE}
        allocation={allocation}
        onHide={() => undefined}
        tooltips={null}
        jewel=""
        attribute={null}
        onAttribute={() => undefined}
        questReward={null}
        onQuestReward={() => undefined}
        questRewards={undefined}
        jewelPassives={undefined}
        onJewel={() => undefined}
      />,
    );

    expect(host.querySelector('h2')?.textContent).toBe('Node 7');
    expect(host.querySelector('.art-strip')).toBeNull();
    expect(host.querySelector('.caption')?.textContent).toContain('ExportNode');
    expect(host.querySelector('pre')?.textContent).toContain('"name": "Raw"');
    expect(host.querySelector('pre .tok-key')?.textContent).toBe('"skill"');
    expect([...host.querySelectorAll('.detail-head .ui-badge')].map((badge) => badge.textContent)).toEqual(['not in the scene', '7']);

    click(byText(host, '[role=tab]', 'Core'));
    expect(host.querySelector('.caption')?.textContent).toContain('normalizeGggTree');
    expect(host.querySelector('pre')?.textContent).toBe('undefined');

    click(byText(host, '[role=tab]', 'Scene'));
    expect(host.querySelector('.caption')?.textContent).toContain('buildScene');
    expect(byText(host, '[role=tab]', 'Scene')?.getAttribute('aria-selected')).toBe('true');

    click(byText(host, '[role=tab]', 'Code'));
    expect(host.querySelector('.caption')?.textContent).toContain('The calls');
    expect(host.querySelector('pre')?.textContent).toContain('raw.nodes[7]');
    expect(host.querySelector('pre .tok-keyword')?.textContent).toBe('import');
    // Only the raw export knows this node, so nothing says what kind it is.
    click(byText(host, '[role=tab]', 'Docs'));
    expect(host.querySelectorAll('.caption')[1]?.textContent).toContain('Nothing to explain');
  });
});

describe('NodePanel sprites', () => {
  it('shows the sprites under the export, each cut from its atlas', () => {
    const placed = { skill: 7, x: 0, y: 0, kind: 'notable' as const, icon: 'Art/a.dds', iconSize: 40, frameSize: 60, radius: 30, allocated: false };
    const host = render(
      <NodePanel
        stages={{ skill: 7, exported: { skill: 7, name: 'Raw', icon: 'Art/a.dds', stats: [] }, core: undefined, placed, effect: undefined, shown: undefined, edges: [], connections: [], attributes: [], socket: null }}
        sprites={[{ name: 'notableActive:Art/a.dds', src: '/d/assets/skills.png', crop: { x: 10, y: 20, w: 30, h: 40, width: 512, height: 256 } }]}
        patch="1.0.0.2"
        data={TREE}
        allocation={{ classId: 0, allocated: [] }}
        tooltips={null}
        jewel=""
        attribute={null}
        onAttribute={() => undefined}
        questReward={null}
        onQuestReward={() => undefined}
        questRewards={undefined}
        jewelPassives={undefined}
        onJewel={() => undefined}
        onHide={() => undefined}
      />,
    );

    expect(host.querySelectorAll('.caption')[2]?.textContent).toContain('assets/');
    expect(host.querySelector('.art-strip svg')?.getAttribute('viewBox')).toBe('10 20 30 40');
    expect(host.querySelector('.art-strip image')?.getAttribute('href')).toBe('/d/assets/skills.png');
    expect(host.querySelector('.art-strip image')?.getAttribute('width')).toBe('512');
    expect(host.querySelector('.art-strip span')?.textContent).toBe('notableActive:Art/a.dds');
  });
});

describe('JsonView', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('copies the JSON and resets the label on blur', async () => {
    const writeText = vi.fn(async () => undefined);

    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const host = render(<JsonView value={{ a: 1 }} />);
    const button = host.querySelector('button')!;

    click(button);
    await flush();
    expect(writeText).toHaveBeenCalledWith('{\n  "a": 1\n}');
    expect(button.textContent).toBe('Copied');
    act(() => button.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(button.textContent).toBe('Copy');
  });
});

describe('VirtualList', () => {
  it('renders the rows in view and follows the scroll', () => {
    const items = Array.from({ length: 1000 }, (_, i) => i);
    const host = render(<VirtualList items={items} rowHeight={20} renderRow={(i) => <span>row {i}</span>} />);
    const list = host.querySelector<HTMLElement>('.ui-virtual-list')!;

    // 600 px of view (see dom.ts) is 30 rows, plus 8 of overscan.
    expect(list.querySelectorAll('span')).toHaveLength(38);
    expect((list.firstElementChild as HTMLElement).style.height).toBe('20000px');

    act(() => {
      list.scrollTop = 10000;
      list.dispatchEvent(new Event('scroll'));
    });
    expect(list.querySelector('span')?.textContent).toBe('row 492');
  });
});
