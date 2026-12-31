import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { augmentInputs, slotsByBase, socketRules, tagsByBase } from '../src/augments/augmentBuild';
import { augmentCode } from '../src/augments/augmentCode';
import { augmentEntries, augmentKinds, augmentSlotNames, baseKinds, findAugments } from '../src/augments/augmentQuery';
import { NO_AUGMENT, readAugmentsPick, withAugmentsPick } from '../src/augments/urlState';
import type { Fetchers } from '../src/data/fetchers';
import { byText, change, click, flush, openFilters, openTab, press, render, until } from './dom';
import { byId, item, itemSheetFiles } from './itemFixture';
import { RUNE, runesJson } from './runeFixture';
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

const served = (): Record<string, unknown> => ({
  ...itemSheetFiles(),
  '/d/tooltips/meta.json': { patch: '1.0.0.3.3' },
  '/d/tooltips/tooltips.json': tooltipsJson(),
});

async function open(search = '', files = served()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=augments${search}`);
  const host = render(<App base="/d" fetchers={fetchers(files)} />);

  await flush();

  return host;
}

const rows = (host: HTMLElement) => [...host.querySelectorAll('.item-row .name')].map((row) => row.textContent);

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('augments sheet URL state', () => {
  it('reads and writes the augment picked, and drops it for none', () => {
    expect(readAugmentsPick(`?augment=${RUNE.desert}`)).toEqual({ augment: RUNE.desert });
    expect(readAugmentsPick('?augment=')).toEqual(NO_AUGMENT);

    const href = withAugmentsPick('http://x/?sheet=augments', { augment: RUNE.desert });

    expect(href).toBe(`http://x/?sheet=augments&augment=${encodeURIComponent(RUNE.desert)}`);
    expect(withAugmentsPick(href, NO_AUGMENT)).toBe('http://x/?sheet=augments');
  });
});

describe('augment list', () => {
  const entries = augmentEntries(runesJson());

  it('lists every augment by name, with its kinds and the slots its effects name', () => {
    expect(entries.map(({ name }) => name)).toEqual(["Atmohua's Soul Core of Retreat", 'Desert Rune', 'Idol of Maxarius', 'Odd Core']);
    expect(augmentKinds(entries)).toEqual(['Idol', 'Rune', 'Soul Core']);
    expect(augmentSlotNames(entries)).toEqual(['Armour', 'Boots', 'Martial Weapon', 'Sceptres']);
  });

  it('keeps the augments of the search, a picked kind and a picked slot', () => {
    const none = new Set<string>();
    const names = (filter: Parameters<typeof findAugments>[1]) => findAugments(entries, filter).map(({ name }) => name);

    expect(names({ query: 'DESERT', kinds: none, slots: none })).toEqual(['Desert Rune']);
    // By an effect, where the name does not hold it.
    expect(names({ query: 'energy shield', kinds: none, slots: none })).toEqual(["Atmohua's Soul Core of Retreat"]);
    expect(names({ query: '', kinds: new Set(['Idol']), slots: none })).toEqual(['Idol of Maxarius']);
    expect(names({ query: '', kinds: none, slots: new Set(['Boots']) })).toEqual(['Desert Rune']);
  });

  it('takes one base of each class with sockets, jewellery by the class it takes augments as', () => {
    const kinds = baseKinds(byId({
      'Grasping Ring': item({ itemClass: 'Ring', maxSockets: 1, socketCap: 1, socketsAs: 'Gloves', classFlags: ['JEWELLERY'] }),
      'Iron Ring': item({ itemClass: 'Ring', maxSockets: 0, socketCap: 0 }),
      'B Wand': item({ itemClass: 'Wand' }),
      'A Wand': item({ itemClass: 'Wand' }),
      Old: item({ itemClass: 'Wand', socketCap: undefined as never, maxSockets: 1 }),
      Unlinked: item({ itemClass: null }),
      Nothing: item({ itemClass: 'Stone', socketCap: null, maxSockets: null }),
    }));

    expect(kinds.map(({ label, id }) => [label, id])).toEqual([
      ['Ring (as Gloves)', 'Grasping Ring'],
      ['Wand', 'A Wand'],
    ]);
  });

  it("gives the slots each kind of base takes, the socket rules, and the tooltip's inputs", () => {
    const runes = runesJson();
    const kinds = baseKinds({ Shield: item({ itemClass: 'Shield', classFlags: ['ARMOUR'] }), Wand: item({ itemClass: 'Wand' }) });

    expect(slotsByBase(kinds, runes[RUNE.desert]!)).toEqual({ Shield: ['Armour'] });
    expect(socketRules(runes[RUNE.maxarius]!)).toEqual({
      limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' },
      socketBound: false,
      canSocketInUniqueItems: true,
      canSocketInJewellery: true,
      canSocketInCorruptedSanctified: true,
    });
    expect(augmentInputs(RUNE.desert, runes[RUNE.desert]!).socketed).toMatchObject({ kind: 'augment', socketed: true });
  });

  it('gives the tags a warping rune gives each kind of base, and none for an augment that gives none', () => {
    const runes = runesJson();
    const kinds = baseKinds({ Shield: item({ itemClass: 'Shield', classFlags: ['ARMOUR'] }), Wand: item({ itemClass: 'Wand' }) });
    const warping = { ...runes[RUNE.desert]!, itemTags: [{ slot: 'Armour', tags: ['soul'] }] };

    expect(tagsByBase(kinds, 'Warping', warping)).toEqual({ Shield: ['soul'] });
    expect(tagsByBase(kinds, RUNE.desert, runes[RUNE.desert]!)).toBeNull();
  });

  it('writes the code with or without a base to ask the slots of', () => {
    expect(augmentCode(RUNE.desert, 'Crest Shield', '1.0.0.3.3')).toContain('augmentSlots(items["Crest Shield"]!, augment)');
    expect(augmentCode(RUNE.odd, null, '1.0.0.3.3')).not.toContain('const slots');
  });
});

describe('augments sheet', () => {
  it('shows every augment by its icon, filters the list, and picks one by its icon', async () => {
    const host = await open();

    expect(host.querySelector('.top-bar')!.textContent).toContain('4 augments');
    expect(host.querySelectorAll('.item-grid button')).toHaveLength(4);
    expect(host.querySelector('.detail')!.textContent).toContain('rune-extractor reads every rune');

    openFilters(host);
    click(byText(host, '.ui-chip', 'Idol'));
    expect(rows(host)).toEqual(['Idol of Maxarius']);
    click(byText(host, '.ui-chip', 'Idol'));
    const box = host.querySelector<HTMLInputElement>('.ui-multi-box')!;
    const options = () => [...host.querySelectorAll('.ui-multi-option')].map((each) => each.textContent);
    const key = (name: string) => act(() => box.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })));

    expect(box.placeholder).toBe('Any slot');
    click(host.querySelector('.ui-multi-toggle'));
    await until(() => host.querySelector('.ui-multi-list') !== null);
    expect(options()).toEqual(['Armour', 'Boots', 'Martial Weapon', 'Sceptres']);
    press(byText(host, '.ui-multi-option', 'Boots'));
    await flush();
    expect(rows(host)).toEqual(['Desert Rune']);
    // Typed in, the box searches the values, case-insensitive; one that matches nothing says so.
    change(box, 'SCEP');
    await flush();
    expect(options()).toEqual(['Sceptres']);
    // The arrows and Enter check a value as the pointer does.
    key('ArrowDown');
    key('Enter');
    await flush();
    expect(rows(host)).toEqual(['Desert Rune', 'Idol of Maxarius']);
    change(box, 'zzz');
    await flush();
    expect(host.querySelector('.ui-multi-empty')!.textContent).toBe('None matches.');
    key('Escape');
    await until(() => host.querySelector('.ui-multi-list') === null);
    expect(host.querySelector('.ui-multi-list')).toBeNull();
    expect(box.placeholder).toBe('Boots, Sceptres');
    // Opened again, the search is empty and the values picked head the list.
    click(host.querySelector('.ui-multi-toggle'));
    await until(() => host.querySelector('.ui-multi-list') !== null);
    expect(box.value).toBe('');
    expect(options()).toEqual(['Boots', 'Sceptres', 'Armour', 'Martial Weapon']);
    key('Escape');
    // One that is on goes by its cross under the search.
    click(host.querySelector('[aria-label="Turn off slot Sceptres"]'));
    expect(rows(host)).toEqual(['Desert Rune']);
    // The cross unchecks every value at once, and goes with them.
    expect(host.querySelector('.ui-multi-clear')!.getAttribute('aria-label')).toBe('Clear slot');
    click(host.querySelector('.ui-multi-clear'));
    await flush();
    expect(rows(host)).toHaveLength(4);
    expect(box.placeholder).toBe('Any slot');
    expect(host.querySelector('.ui-multi-clear')).toBeNull();

    click(host.querySelector('.item-grid button[aria-label="Desert Rune"]'));
    expect(window.location.search).toContain(`augment=${encodeURIComponent(RUNE.desert)}`);
    expect(host.querySelector('.item-head h2')!.textContent).toBe('Desert Rune');
  });

  it("shows a picked augment's tooltips, alone and socketed, and its tabs", async () => {
    const host = await open(`&augment=${encodeURIComponent(RUNE.desert)}`);

    expect(host.querySelectorAll('.augment-tooltip .poe2-tooltip')).toHaveLength(2);
    expect(host.querySelector('.detail-head h2')!.textContent).toBe('Desert Rune');

    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('"Shield": [');
    openTab(host, 'Tooltip');
    expect(host.querySelector('.detail')!.textContent).toContain('socketed: true');
    openTab(host, 'Code');
    expect(host.querySelector('.detail')!.textContent).toContain('augmentSlots(items["Crest Shield"]!, augment)');

    click(host.querySelector('.item-head button'));
    expect(window.location.search).not.toContain('augment=');
    expect(host.querySelector('.item-grid')).not.toBeNull();

    click(byText(host, '.item-row', 'Odd Core'));
    // It applies to no base: the sample asks no slots.
    openTab(host, 'Code');
    expect(host.querySelector('.detail')!.textContent).not.toContain('const slots');
    click(byText(host, '.item-row', 'Idol of Maxarius'));
    expect(host.querySelector('.detail-head')!.textContent).toContain('Limited to 1');
    click(byText(host, '.bundle-row', 'All augments'));
    expect(host.querySelector('.item-grid')).not.toBeNull();
  });

  it("shows in the Core tab the tags a warping rune gives a base", async () => {
    const files = served();
    const runes = runesJson();

    runes[RUNE.desert] = { ...runes[RUNE.desert]!, itemTags: [{ slot: 'Armour', tags: ['soul'] }] };
    files['/d/runes/runes.json'] = runes;
    const host = await open(`&augment=${encodeURIComponent(RUNE.desert)}`, files);

    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('augmentTags(augments, base, [id])');
    expect(host.querySelector('.detail')!.textContent).toContain('"soul"');
  });

  it('shows its icon and socket art, and the Core tab waits for the items', async () => {
    const files = served();
    const runes = runesJson();

    runes[RUNE.desert] = { ...runes[RUNE.desert]!, icon: 'Art/Rune.dds', socketArtShown: 'Art/RuneSocketFilled' };
    files['/d/runes/runes.json'] = runes;
    delete files['/d/items/items.json'];
    const host = await open(`&augment=${encodeURIComponent(RUNE.desert)}`, files);

    expect(host.querySelectorAll('.item-view .item-art')).toHaveLength(2);
    expect(host.querySelectorAll('.detail .art-strip li')).toHaveLength(2);
    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('waiting for the items');
  });

  it('says what the data lacks, why a tooltip did not build, and while the tooltip data loads', async () => {
    const missing = await open('&augment=Nope');

    expect(missing.querySelector('.item-stage')!.textContent).toBe('The data has no augment Nope.');
    expect(missing.querySelector('.detail-head h2')!.textContent).toBe('No augment Nope');

    const data = tooltipsJson();

    delete (data.frames as Record<string, unknown>).Currency;
    const broken = await open(`&augment=${encodeURIComponent(RUNE.desert)}`, { ...served(), '/d/tooltips/tooltips.json': data });

    expect(broken.querySelector('.item-stage .caption')!.textContent).toContain('The tooltip did not build');
    click(byText(broken, '[role=tab]', 'Tooltip'));
    expect(broken.querySelector('.detail')!.textContent).toContain('buildTooltip failed');

    const files = served();

    delete files['/d/tooltips/tooltips.json'];
    const waiting = await open(`&augment=${encodeURIComponent(RUNE.desert)}`, files);

    expect(waiting.querySelector('.item-stage .caption')!.textContent).toBe('Loading the tooltip data...');
  });

  it('says what did not load', async () => {
    const files = served();

    delete files['/d/runes/runes.json'];
    const host = await open('', files);

    expect(host.textContent).toContain('missing /d/runes/runes.json');
  });
});
