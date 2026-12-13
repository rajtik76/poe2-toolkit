import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JsonView } from '../src/inspector/JsonView';
import { NodePanel } from '../src/tree/NodePanel';
import { VirtualList } from '../src/ui/VirtualList';
import { byText, click, flush, render } from './dom';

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
        }}
        patch="1.0.0.2"
        allocation={allocation}
        onHide={() => undefined}
      />,
    );

    expect(host.querySelector('h2')?.textContent).toBe('Node 7');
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
