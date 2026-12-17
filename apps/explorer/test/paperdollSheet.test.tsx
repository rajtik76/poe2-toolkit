import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadPaperdollSource, paperdollArtUrl } from '../src/data/paperdollBundle';
import { holds, itemName } from '../src/paperdoll/names';
import { paperdollCode } from '../src/paperdoll/paperdollCode';
import { SAMPLE, sampleEquipment } from '../src/paperdoll/sampleEquipment';
import { NO_PICK, readPaperdollPick, withPaperdollPick } from '../src/paperdoll/urlState';
import { byText, click, flush, render } from './dom';
import { paperdollSheetFiles } from './paperdollFixture';
import { tooltipsJson } from './tooltipFixture';

function fetchers(served: Record<string, unknown>): Fetchers {
  return {
    json: async (url) => {
      if (!(url in served)) {
        throw new Error(`missing ${url}`);
      }

      return served[url];
    },
    image: async () => ({}) as CanvasImageSource,
  };
}

const served = (tooltips = true): Record<string, unknown> => ({
  ...paperdollSheetFiles(),
  ...(tooltips && { '/d/tooltips/meta.json': { patch: '1.0.0.5.2' }, '/d/tooltips/tooltips.json': tooltipsJson() }),
});

async function open(search = '', files = served()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=paperdoll${search}`);
  const host = render(<App base="/d" fetchers={fetchers(files)} />);
  await flush();

  return host;
}

const doll = (host: HTMLElement) => host.querySelector<HTMLElement>('.poe2-paperdoll')!;
const onDoll = (host: HTMLElement, label: string) => doll(host).querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const row = (host: HTMLElement, slot: string) => byText(host, '.sidebar .node-row', slot)!;
const title = (host: HTMLElement) => host.querySelector('.detail-head h2')?.textContent;
const tab = (host: HTMLElement, label: string) => byText(host, '[role="tab"]', label)!;
const enter = (element: Element) => act(() => element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('paper doll URL state', () => {
  it('reads the slot, the socket and the weapon set, and writes them back', () => {
    expect(readPaperdollPick('?slot=Helm1&socket=1&set=2')).toEqual({ slot: 'Helm1', socket: 1, set: 2 });
    // A socket without a slot, or not a socket's index, is none; a set other than 2 is the first.
    expect(readPaperdollPick('?socket=1&set=3')).toEqual(NO_PICK);
    expect(readPaperdollPick('?slot=Helm1&socket=-1')).toEqual({ slot: 'Helm1', socket: null, set: 1 });

    const href = withPaperdollPick('http://x/?sheet=paperdoll', { slot: 'Helm1', socket: 0, set: 2 });

    expect(href).toBe('http://x/?sheet=paperdoll&slot=Helm1&socket=0&set=2');
    expect(withPaperdollPick(href, NO_PICK)).toBe('http://x/?sheet=paperdoll');
  });
});

describe('paper doll data', () => {
  it('loads the panel and the augments\' descriptions, and says what is wrong with them', async () => {
    const files = paperdollSheetFiles();
    const load = (changed: Record<string, unknown>) => loadPaperdollSource('/d', fetchers({ ...files, ...changed }));

    await expect(load({})).resolves.toMatchObject({ patch: '1.0.0.5.2', layout: { cell: 78 } });
    await expect(load({ '/d/paperdoll/meta.json': {} })).rejects.toThrow('paperdoll meta.json has no patch');
    await expect(load({ '/d/paperdoll/paperdoll.json': [] })).rejects.toThrow('paperdoll.json is not a panel');
    await expect(load({ '/d/runes/stat-descriptions.json': null })).rejects.toThrow('runes stat-descriptions.json is not stat descriptions');
  });

  it("serves an augment's socket art from the runes, an item's art from the items, the rest from the panel", () => {
    const url = paperdollArtUrl('/d', { Hat: { icon: 'Art/Hat.dds' } } as never, { Rune: { socketArtShown: 'Art/RuneSocketFilled' } } as never);

    expect([url('Art/RuneSocketFilled'), url('Art/Hat.dds'), url('Art/Background.dds')]).toEqual([
      '/d/runes/icons/Art/RuneSocketFilled.png',
      '/d/items/icons/Art/Hat.png',
      '/d/paperdoll/icons/Art/Background.png',
    ]);
  });

  it("makes the sample item-core's items: the augments where they go, the implicits as rolled, a base the data lacks left out", () => {
    const data = { items: { Hat: { itemClass: 'Helmet', classFlags: ['ARMOUR'], maxSockets: 1, maxQuality: 20 } }, augments: {} };
    const equipment = sampleEquipment(data, [
      { slot: 'Helm1', base: 'Hat', augments: ['Nothing'], implicits: [{ id: 'HatLife', values: [3] }] },
      { slot: 'Gloves1', base: 'Nowhere' },
    ]);

    expect(equipment).toEqual({ Helm1: { base: 'Hat', rarity: 'rare', sockets: [null], implicits: [{ id: 'HatLife', values: [3] }] } });
    expect(SAMPLE.map((item) => item.slot)).toContain('Belt1');
  });

  it('names an item by its unique, else its base, and a slot by what it holds', () => {
    expect([itemName({ base: 'Iron Ring', rarity: 'unique', unique: 'Blackheart', sockets: [] }), itemName({ base: 'Iron Ring', rarity: 'rare', sockets: [] })]).toEqual([
      'Blackheart',
      'Iron Ring',
    ]);

    const slot = { id: 'Charm3', x: 0, y: 0, width: 78, height: 78, item: null, locked: null, problem: null };

    expect([holds(slot), holds({ ...slot, locked: { image: 'a', image4k: 'b' } })]).toEqual(['empty', 'locked']);
  });

  it('writes the code for the whole doll, an item and an augment in its socket', () => {
    expect(paperdollCode(NO_PICK, null, '1.0.0.5.2')).toContain('const scene = buildScene(data, equipment, 1);');
    expect(paperdollCode({ slot: 'BodyArmour1', socket: null, set: 2 }, null, '1.0.0.5.2')).toContain('itemInstanceInput(data, picked.item)');
    expect(paperdollCode({ slot: 'BodyArmour1', socket: 1, set: 1 }, 'Lesser Ward Rune', '1.0.0.5.2')).toContain(
      "buildTooltip({ kind: 'augment', name: \"Lesser Ward Rune\", augment, socketed: { slots } }, tooltipData)",
    );
  });
});

describe('paper doll sheet', () => {
  it("draws the example's items the data has, its runes in their sockets, the charms the belt opens", async () => {
    const host = await open();

    expect(doll(host)).not.toBeNull();
    // Of the sample, the fixture has the body armour, the crossbow, the belt and the charm.
    expect(host.textContent).toContain('9 slots · 4 items in the example');
    expect(onDoll(host, 'Vaal Cuirass')).not.toBeNull();
    expect(onDoll(host, 'Lesser Ward Rune')).not.toBeNull();
    expect(onDoll(host, 'Thawing Charm')).not.toBeNull();
    // Both augments show the rune's art in their socket.
    expect([...doll(host).querySelectorAll('img')].filter((img) => img.getAttribute('src')!.endsWith('RuneSocketFilled.png'))).toHaveLength(2);
    expect(row(host, 'BodyArmour1').textContent).toContain('Vaal Cuirass');
    expect(row(host, 'Offhand1').textContent).toContain('empty');
    // The belt rolled two charm slots: the third is locked.
    expect(row(host, 'Charm3').textContent).toContain('locked');
    expect(title(host)).toBe('No slot picked');
  });

  it('picks a slot in the list and shows its stages: the extractor, the core, React, the code and the docs', async () => {
    const host = await open();

    click(row(host, 'BodyArmour1'));
    expect(window.location.search).toContain('slot=BodyArmour1');
    expect(title(host)).toBe('Vaal Cuirass');
    expect(host.querySelector('.detail')!.textContent).toContain('PaperdollSlot');

    click(tab(host, 'Core'));
    expect(host.querySelector('.detail')!.textContent).toContain('SceneSlot');
    expect(host.querySelector('.detail')!.textContent).toContain('Tooltip');
    click(tab(host, 'React'));
    expect(host.querySelector('.detail')!.textContent).toContain('PaperdollView');
    click(tab(host, 'Code'));
    expect(host.querySelector('.detail')!.textContent).toContain('buildScene');

    click(row(host, 'The whole doll'));
    expect(title(host)).toBe('No slot picked');
  });

  it("picks an item or a rune on the doll: a rune's socket and its entry in runes.json", async () => {
    const host = await open();

    click(onDoll(host, 'Lesser Ward Rune'));
    expect(window.location.search).toContain('socket=1');
    expect(title(host)).toBe('Lesser Ward Rune');
    expect(host.querySelector('.detail')!.textContent).toContain('socketArtShown');
    click(tab(host, 'Core'));
    expect(host.querySelector('.detail')!.textContent).toContain('SceneSocket');

    click(onDoll(host, 'Vaal Cuirass'));
    expect(window.location.search).not.toContain('socket=');
    expect(title(host)).toBe('Vaal Cuirass');
  });

  it("shows an item's tooltip and a socketed rune's on hover", async () => {
    const host = await open();

    enter(onDoll(host, 'Vaal Cuirass'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')!.textContent).toContain('Vaal Cuirass');
    enter(onDoll(host, 'Iron Rune'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')!.textContent).toContain('Iron Rune');
  });

  it('shows no tooltip before the tooltip data loads, and the panel without one', async () => {
    const host = await open('&slot=BodyArmour1', served(false));

    enter(onDoll(host, 'Vaal Cuirass'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
    expect(title(host)).toBe('Vaal Cuirass');
  });

  it("switches the weapon set: the first set's crossbow goes to the small slot", async () => {
    const host = await open();

    click(byText(host, '.ui-segmented button', 'II'));
    expect(window.location.search).toContain('set=2');
    expect(doll(host).querySelector('img.poe2-paperdoll-other')!.getAttribute('alt')).toBe('Makeshift Crossbow');

    click(onDoll(host, 'Weapon set 1'));
    expect(window.location.search).not.toContain('set=');
    click(byText(host, '.ui-segmented button', 'I'));
  });

  it("says a slot of the other weapon set is not in the scene, and a slot the panel lacks is none", async () => {
    expect(title(await open('&slot=Weapon2'))).toBe('Weapon2');
    expect(document.body.textContent).toContain("Not in the scene: the other weapon set's");

    expect(title(await open('&slot=Nope'))).toBe('No slot Nope');
  });

  it('shows a locked charm slot as such, and an item for a socket it does not have', async () => {
    const host = await open('&slot=Charm3');

    expect(host.querySelector('.detail-head')!.textContent).toContain('locked');
    expect(title(await open('&slot=BodyArmour1&socket=9'))).toBe('Vaal Cuirass');
  });

  it('says what did not load', async () => {
    const files = served();

    delete files['/d/paperdoll/paperdoll.json'];
    const host = await open('', files);

    expect(host.textContent).toContain('missing /d/paperdoll/paperdoll.json');
  });
});
