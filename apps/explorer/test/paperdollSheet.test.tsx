import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadItemSource } from '../src/data/itemBundle';
import { loadPaperdollSource, paperdollArtUrl } from '../src/data/paperdollBundle';
import { loadRuneSource } from '../src/data/runeBundle';
import { SAMPLE_UNIQUES } from '../src/data/sampleUniques';
import { holds } from '../src/paperdoll/names';
import { paperdollCode } from '../src/paperdoll/paperdollCode';
import { SAMPLE, SAMPLE_SEED, sampleEquipment, seededRandom } from '../src/paperdoll/sampleEquipment';
import { NO_PICK, readPaperdollPick, withPaperdollPick } from '../src/paperdoll/urlState';
import { byText, click, flush, openFilters, openTab, render } from './dom';
import { ID } from './itemFixture';
import { paperdollSheetFiles } from './paperdollFixture';
import { RUNE } from './runeFixture';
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
const strip = (host: HTMLElement) => [...host.querySelectorAll('.detail .art-strip img')].map((img) => img.getAttribute('src'));
const enter = (element: Element) => act(() => element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('paper doll URL state', () => {
  it('reads the slot, the socket, the weapon set and what the character has, and writes them back', () => {
    expect(readPaperdollPick('?slot=Helm1&socket=1&set=2')).toEqual({ ...NO_PICK, slot: 'Helm1', socket: 1, set: 2 });
    // A socket without a slot, or not a socket's index, is none; the third set of a character with two is the first.
    expect(readPaperdollPick('?socket=1&set=3')).toEqual(NO_PICK);
    expect(readPaperdollPick('?slot=Helm1&socket=-1')).toEqual({ ...NO_PICK, slot: 'Helm1', socket: null, set: 1 });
    expect(readPaperdollPick('?set=3&sets=3&ring3=1&charm=1')).toEqual({ ...NO_PICK, set: 3, sets: 3, ring3: true, charm: true });
    // Known passives only, in the sheet's order.
    expect(readPaperdollPick('?rules=arcaneArchery,nope,giantsBlood').rules).toEqual(['giantsBlood', 'arcaneArchery']);
    // The slots shown on request, known ones only.
    expect(readPaperdollPick('?tattoos=1').tattoos).toBe(true);
    expect(withPaperdollPick('http://x/', { ...NO_PICK, tattoos: true })).toBe('http://x/?tattoos=1');
    expect(readPaperdollPick('?show=limbs,nope,charms').show).toEqual(['charms', 'limbs']);
    expect(withPaperdollPick('http://x/', { ...NO_PICK, show: ['limbs'] })).toBe('http://x/?show=limbs');
    expect(withPaperdollPick('http://x/', { ...NO_PICK, rules: ['giantsBlood', 'arcaneArchery'] })).toBe('http://x/?rules=giantsBlood%2CarcaneArchery');

    const href = withPaperdollPick('http://x/?sheet=paperdoll', { ...NO_PICK, slot: 'Helm1', socket: 0, set: 3, sets: 3, ring3: true, charm: true });

    expect(href).toBe('http://x/?sheet=paperdoll&slot=Helm1&socket=0&set=3&sets=3&ring3=1&charm=1');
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
    await expect(loadRuneSource('/d/runes', fetchers({ ...files, '/d/runes/stat-descriptions.json': null }))).rejects.toThrow(
      'runes stat-descriptions.json is not stat descriptions',
    );
  });

  it("serves an augment's socket art from the runes, an item's art from the items, the rest from the panel", () => {
    const url = paperdollArtUrl('/d', { Hat: { icon: 'Art/Hat.dds' } } as never, { Rune: { icon: 'Art/Rune.dds', socketArtShown: 'Art/RuneSocketFilled' } } as never);

    expect([url('Art/Rune.dds'), url('Art/RuneSocketFilled'), url('Art/Hat.dds'), url('Art/Background.dds')]).toEqual([
      '/d/runes/icons/Art/Rune.png',
      '/d/runes/icons/Art/RuneSocketFilled.png',
      '/d/items/icons/Art/Hat.png',
      '/d/paperdoll/icons/Art/Background.png',
    ]);
  });

  it("makes the sample item-core's items, rolled: the mods by the game's rules, the augments where they go, a base the data lacks left out", async () => {
    const source = await loadItemSource('/d', fetchers(paperdollSheetFiles()));
    const runes = paperdollSheetFiles()['/d/runes/runes.json'] as RuneData;
    const sample = [
      { slot: 'Weapon1', base: ID.wand },
      { slot: 'BodyArmour1', base: 'Vaal Cuirass', augments: ['Nothing'], implicits: [{ id: 'HatLife', values: [3] }] },
      { slot: 'Gloves1', base: 'Nowhere' },
    ];
    const equipment = sampleEquipment(source, runes, seededRandom(SAMPLE_SEED), sample);

    // The wand rolls rare with the fixture's wand mods; the armour, whose class no mod rolls on, takes none.
    expect(equipment['Weapon1']).toMatchObject({ base: ID.wand, rarity: 'rare' });
    expect(equipment['Weapon1']!.explicits!.length).toBeGreaterThan(0);
    expect(equipment['BodyArmour1']).toEqual({ base: 'Vaal Cuirass', rarity: 'rare', sockets: [null, null], implicits: [{ id: 'HatLife', values: [3] }] });
    expect(Object.keys(equipment)).toEqual(['Weapon1', 'BodyArmour1']);
    // The same seed rolls the same items; the sample has a belt.
    expect(sampleEquipment(source, runes, seededRandom(SAMPLE_SEED), sample)).toEqual(equipment);
    expect(SAMPLE.map((item) => item.slot)).toContain('Belt1');
  });

  it('makes a unique of the sample from its definition, its jewels in its jewel sockets, one without a fitting definition left out', async () => {
    const source = await loadItemSource('/d', fetchers(paperdollSheetFiles()));
    const runes = paperdollSheetFiles()['/d/runes/runes.json'] as RuneData;
    const sample = [
      { slot: 'BodyArmour1', unique: 'Tabula Rasa', jewels: [ID.ruby, null, 'Iron Rune'] },
      { slot: 'Boots1', unique: 'No Such Unique' },
      // A definition checkUniqueDefinitions finds a problem in: its base is not in the data.
      { slot: 'Weapon1', unique: 'Meginord\'s Girdle' },
    ];
    const uniques = [...SAMPLE_UNIQUES, { unique: "Meginord's Girdle", base: 'Nowhere', explicits: [] }];
    const equipment = sampleEquipment(source, runes, seededRandom(SAMPLE_SEED), sample, uniques);

    // Not a jewel: left out, its socket empty.
    expect(equipment).toEqual({
      BodyArmour1: {
        base: ID.garment,
        rarity: 'unique',
        unique: 'Tabula Rasa',
        sockets: [],
        explicits: [{ id: 'RemoveStatsFromTabulaRasa', values: [1] }],
        jewels: [{ base: ID.ruby, rarity: 'rare', sockets: [] }, null, null, null, null, null],
      },
    });
  });

  it('says what a slot holds: its item by name, or that it is locked or empty', () => {
    const slot = { id: 'Charm3', x: 0, y: 0, width: 78, height: 78, frame: null, item: null, locked: null, problem: null, ghost: null, blocked: false, emptyArt: null, closed: false };

    const item = { name: 'Blackheart' } as NonNullable<Parameters<typeof holds>[0]['item']>;

    expect([holds(slot), holds({ ...slot, closed: true }), holds({ ...slot, item })]).toEqual(['empty', 'locked', 'Blackheart']);
  });

  it('writes the code for the whole doll, an item and an augment in its socket', () => {
    expect(paperdollCode(NO_PICK, null, '1.0.0.5.2', {})).toContain('const scene = buildScene(data, equipment, 1);');
    // What only some characters have goes to buildScene, as the doll is built.
    expect(paperdollCode({ ...NO_PICK, set: 3, sets: 3, ring3: true }, null, '1.0.0.5.2', {})).toContain(
      'const scene = buildScene(data, equipment, 3, { weaponSets: 3, thirdRing: true });',
    );
    expect(paperdollCode({ ...NO_PICK, ring3: true }, null, '1.0.0.5.2', {})).toContain('buildScene(data, equipment, 1, { thirdRing: true });');
    expect(paperdollCode({ ...NO_PICK, charm: true }, null, '1.0.0.5.2', {})).toContain('buildScene(data, equipment, 1, { charmSlots: 1 });');
    expect(paperdollCode({ ...NO_PICK, rules: ['giantsBlood', 'arcaneArchery'] }, null, '1.0.0.5.2', {})).toContain(
      "buildScene(data, equipment, 1, { offHandRules: ['giantsBlood', 'arcaneArchery'] });",
    );
    expect(paperdollCode({ ...NO_PICK, show: ['charms'] }, null, '1.0.0.5.2', {})).toContain(
      "buildScene(data, equipment, 1, { slots: [...shownSlots(data, equipment), 'Charm4', 'Charm5', 'Charm6'] });",
    );
    // The scene draws the runes, wornEquipment has no use for them.
    expect(paperdollCode({ ...NO_PICK, tattoos: true }, null, '1.0.0.5.2', {})).toContain('wornEquipment(data, equipment, { tattoos: true });');
    expect(paperdollCode({ ...NO_PICK, tattoos: true }, null, '1.0.0.5.2', {})).toContain('buildScene(data, equipment, 1, { tattoos: true, tattooedRunes: ["Metadata/Items/SoulCores/RuneSpecial11",');
    expect(paperdollCode({ ...NO_PICK, charm: true, show: ['charms'] }, null, '1.0.0.5.2', {})).toContain(
      "{ charmSlots: 1, slots: [...shownSlots(data, equipment, { charmSlots: 1 }), 'Charm4', 'Charm5', 'Charm6'] }",
    );
    expect(paperdollCode({ ...NO_PICK, slot: 'BodyArmour1', socket: null, set: 2 }, null, '1.0.0.5.2', {})).toContain('itemInstanceInput(data, picked.item)');
    expect(paperdollCode({ ...NO_PICK, slot: 'BodyArmour1', socket: 1, set: 1 }, RUNE.ward, '1.0.0.5.2', {})).toContain(
      `const augment = augments["${RUNE.ward}"]!;`,
    );
  });
});

describe('paper doll sheet', () => {
  it("draws the example's items the data has, its runes in their sockets, the charms the belt opens", async () => {
    const host = await open();

    expect(doll(host)).not.toBeNull();
    // Of the sample, the fixture has Tabula Rasa, the boots, the crossbow, the belt, two charms and two rings.
    expect(host.textContent).toContain('16 slots · 8 items in the example');
    expect(onDoll(host, 'Tabula Rasa')).not.toBeNull();
    expect(onDoll(host, 'Lesser Ward Rune')).not.toBeNull();
    expect(onDoll(host, 'Thawing Charm')).not.toBeNull();
    // The rune shows its kind's art in its socket.
    expect([...doll(host).querySelectorAll('img')].filter((img) => img.getAttribute('src')!.endsWith('RuneSocketFilled.png'))).toHaveLength(1);
    // Tabula Rasa's six jewel sockets: a Ruby's and an Emerald's fill, a Sapphire of no known fill, three empty.
    const jewels = [...doll(host).querySelectorAll('.poe2-paperdoll-jewel')];

    expect(jewels).toHaveLength(6);
    expect(jewels.map((jewel) => [...jewel.querySelectorAll('img')].map((img) => img.getAttribute('src')!.replace(/.*InGame\//, '')))).toEqual([
      ['JewelSocketEmpty.png', 'JewelSocketFilledRed.png'],
      ['JewelSocketEmpty.png', 'JewelSocketFilledGreen.png'],
      ['JewelSocketEmpty.png'],
      ['JewelSocketEmpty.png'],
      ['JewelSocketEmpty.png'],
      ['JewelSocketEmpty.png'],
    ]);
    expect(row(host, 'BodyArmour1').textContent).toContain('Tabula Rasa');
    expect(row(host, 'Offhand1').textContent).toContain('empty');
    // The belt rolled two charm slots: the third is locked.
    expect(row(host, 'Charm3').textContent).toContain('locked');
    expect(title(host)).toBe('No slot picked');
  });

  it('gives what the equipment does by stat id, the whole doll with its runes on the body, and one slot alone', async () => {
    const host = await open('&tattoos=1');
    const sources = () => [...host.querySelectorAll('.detail .stat-breakdown li span')].map((each) => each.textContent!);

    expect(sources().some((each) => each.startsWith('body '))).toBe(true);
    expect(sources().some((each) => each.startsWith('Belt1 · '))).toBe(true);
    expect(host.querySelector('.detail')?.textContent).toContain('"uncapped"');
    click(row(host, 'Belt1'));
    openTab(host, 'Core');
    expect(sources().length).toBeGreaterThan(0);
    expect(sources().every((each) => each.startsWith('Belt1 · '))).toBe(true);
  });

  it('keeps every slot in the list that scrolls, so a low window does not push them out of the panel', async () => {
    const host = await open();
    const rows = [...host.querySelectorAll('.sidebar .node-row:not(.bundle-row)')];

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((each) => each.closest('.slot-list') !== null)).toBe(true);
  });

  it('picks a slot in the list and shows its stages: the extractor, the core, React, the code and the docs', async () => {
    const host = await open();

    click(row(host, 'BodyArmour1'));
    expect(window.location.search).toContain('slot=BodyArmour1');
    expect(title(host)).toBe('Tabula Rasa');
    expect(host.querySelector('.detail')!.textContent).toContain('PaperdollSlot');

    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('SceneSlot');
    expect(host.querySelector('.detail')!.textContent).toContain('Tooltip');
    openTab(host, 'React');
    expect(host.querySelector('.detail')!.textContent).toContain('PaperdollView');
    openTab(host, 'Code');
    expect(host.querySelector('.detail')!.textContent).toContain('buildScene');

    click(row(host, 'The whole doll'));
    expect(title(host)).toBe('No slot picked');
  });

  it("picks an item or a rune on the doll: a rune's socket and its entry in runes.json", async () => {
    const host = await open();

    click(onDoll(host, 'Lesser Ward Rune'));
    expect(window.location.search).toContain('slot=Boots1&socket=0');
    expect(title(host)).toBe('Lesser Ward Rune');
    expect(host.querySelector('.detail')!.textContent).toContain('socketArtShown');
    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('SceneSocket');

    click(onDoll(host, 'Rough Greaves'));
    expect(window.location.search).not.toContain('socket=');
    expect(title(host)).toBe('Rough Greaves');
  });

  it("shows the images behind the JSON: the panel's before a pick, then the slot's, the item's and the rune's", async () => {
    const host = await open();

    expect(strip(host)).toEqual(expect.arrayContaining(['/d/paperdoll/icons/Art/Background.png', '/d/paperdoll/icons/Art/4K/Background.png']));
    click(row(host, 'Charm3'));
    expect(strip(host)).toEqual(['/d/paperdoll/icons/Art/CharmBlocker.png', '/d/paperdoll/icons/Art/4K/CharmBlocker.png']);
    // Two files of one name: each with its folder.
    expect([...host.querySelectorAll('.detail .art-strip span')].map((span) => span.textContent)).toEqual(['Art/CharmBlocker.png', '4K/CharmBlocker.png']);
    click(onDoll(host, 'Rough Greaves'));
    expect(strip(host)).toEqual(['/d/items/icons/Art/Greaves.png']);
    click(onDoll(host, 'Lesser Ward Rune'));
    expect(strip(host)).toEqual(['/d/items/icons/Art/Greaves.png', '/d/runes/icons/Art/WardRune.png', '/d/runes/icons/Art/2DArt/UIImages/InGame/RuneSocketFilled.png']);
    // A slot with no art of its own and nothing in it.
    click(row(host, 'Offhand1'));
    expect(host.querySelector('.detail .art-strip')).toBeNull();
  });

  it("shows an item's tooltip and a socketed rune's on hover", async () => {
    const host = await open();

    enter(onDoll(host, 'Tabula Rasa'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')!.textContent).toContain('Tabula Rasa');
    // Held by Alt: the advanced view, the belt's rolled prefix marked as one.
    enter(onDoll(host, 'Heavy Belt'));
    expect(host.querySelector('.poe2-paperdoll-tooltip .poe2-tooltip__edge')).toBeNull();
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' })));
    expect(host.querySelector('.poe2-paperdoll-tooltip .poe2-tooltip__edge')).not.toBeNull();
    act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' })));
    enter(onDoll(host, 'Lesser Ward Rune'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')!.textContent).toContain('Lesser Ward Rune');
    // A jewel in Tabula Rasa: its tooltip alone, as an augment's, not the unique's beside it.
    enter(onDoll(host, 'Ruby'));
    const shown = host.querySelector('.poe2-paperdoll-tooltip')!.textContent;

    expect(shown).toContain('Place into an allocated Jewel Socket');
    expect(shown).not.toContain('Tabula Rasa');
  });

  it('shows no tooltip before the tooltip data loads, and the panel without one', async () => {
    const host = await open('&slot=BodyArmour1', served(false));

    enter(onDoll(host, 'Tabula Rasa'));
    expect(host.querySelector('.poe2-paperdoll-tooltip')).toBeNull();
    expect(title(host)).toBe('Tabula Rasa');
  });

  it("switches the weapon set on the doll's tabs: the first set's crossbow goes to the small slot", async () => {
    const host = await open();

    click(onDoll(host, 'Weapon set 2'));
    expect(window.location.search).toContain('set=2');
    expect(doll(host).querySelector('img.poe2-paperdoll-other')!.getAttribute('alt')).toBe('Makeshift Crossbow');

    click(onDoll(host, 'Weapon set 1'));
    expect(window.location.search).not.toContain('set=');
  });

  it("opens the third charm slot with a passive's charm slot beside the belt's two, and closes it again", async () => {
    const host = await open();
    openFilters(host);
    const toggle = byText(host, '.sidebar .ui-chip', '+1 charm slot')!;
    const third = () => row(host, 'Charm3')!.textContent;

    expect(third()).toContain('locked');
    click(toggle);
    expect(window.location.search).toContain('charm=1');
    expect(third()).not.toContain('locked');
    click(toggle);
    expect(window.location.search).not.toContain('charm');
    expect(third()).toContain('locked');
  });

  it('shows all the charm slots and the limb slots on request, locked or empty, and hides them again', async () => {
    const host = await open();
    openFilters(host);
    const toggle = (label: string) => byText(host, '.sidebar .ui-chip', label)!;
    const drawn = (name: string) => [...doll(host).querySelectorAll('img')].some((img) => img.getAttribute('src')!.includes(name));

    expect(doll(host).querySelector('[data-slot="Charm4"]')).toBeNull();
    click(toggle('six charm slots'));
    expect(row(host, 'Charm4').textContent).toContain('locked');
    expect(drawn('LargeCharms')).toBe(true);
    click(toggle('four limb slots'));
    expect(window.location.search).toContain('show=charms%2Climbs');
    expect(row(host, 'IncursionArmRight').textContent).toContain('empty');
    expect(drawn('Hand2')).toBe(true);
    click(toggle('six charm slots'));
    click(toggle('four limb slots'));
    expect(window.location.search).not.toContain('show');
    expect(drawn('LargeCharms')).toBe(false);
  });

  it("opens the runes on the body over the doll, each with its tooltip, one the data lacks with none", async () => {
    const host = await open();
    openFilters(host);
    const toggle = byText(host, '.sidebar .ui-chip', 'runes on the body')!;

    expect(onDoll(host, 'Tattooed Runes')).toBeNull();
    click(toggle);
    expect(window.location.search).toContain('tattoos=1');
    click(onDoll(host, 'Tattooed Runes'));
    const runes = () => [...host.querySelectorAll('.poe2-tattoo')];

    expect(runes().map((each) => each.getAttribute('aria-label'))).toEqual([
      // The names of those the fixture has, the ids of the rest.
      'Metadata/Items/SoulCores/RuneSpecial11', 'Metadata/Items/SoulCores/RuneSpecial10', 'Greater Robust Rune', 'Greater Robust Rune', 'Metadata/Items/SoulCores/RuneSpecial9',
    ]);
    enter(runes()[0]!);
    expect(host.querySelector('.poe2-tattoos .poe2-paperdoll-tooltip')).toBeNull();
    enter(runes()[2]!);
    expect(host.querySelector('.poe2-tattoos .poe2-paperdoll-tooltip')!.textContent).toContain('Greater Robust Rune');
    // The click on the doll closed the options; the one that is on goes by its cross.
    click(host.querySelector('[aria-label="Turn off runes on the body"]'));
    expect(window.location.search).not.toContain('tattoos');
    expect(host.querySelector('.poe2-tattoos')).toBeNull();
  });

  it('turns on the third weapon set and the third ring, and off again, the third set shown going back to the first', async () => {
    const host = await open();
    openFilters(host);
    const toggle = (label: string) => byText(host, '.sidebar .ui-chip', label)!;

    expect(onDoll(host, 'Weapon set 3')).toBeNull();
    click(toggle('a third weapon set'));
    click(toggle('a third ring'));
    expect(window.location.search).toContain('sets=3');
    expect(window.location.search).toContain('ring3=1');
    expect(row(host, 'Ring3')).toBeDefined();
    // The third ring's own frame; two small slots a side for the two sets not shown.
    expect([...doll(host).querySelectorAll('img')].some((img) => img.getAttribute('src')!.includes('RingFrame'))).toBe(true);

    click(onDoll(host, 'Weapon set 3'));
    expect(window.location.search).toContain('set=3');
    expect(doll(host).querySelector('img.poe2-paperdoll-other')!.getAttribute('alt')).toBe('Makeshift Crossbow');

    click(toggle('a third weapon set'));
    click(toggle('a third ring'));
    expect(window.location.search).not.toContain('set');
    expect(window.location.search).not.toContain('ring3');
    // Off with the second set shown: it stays.
    click(onDoll(host, 'Weapon set 2'));
    click(toggle('a third weapon set'));
    click(toggle('a third weapon set'));
    expect(window.location.search).toContain('set=2');
  });

  it('rolls the mods again: other mods, the same items', async () => {
    const host = await open('&slot=Belt1');

    openTab(host, 'Code');
    const before = host.querySelector('.detail')!.textContent;

    click(byText(host, '.sidebar .ui-button', 'Roll the mods again'));
    expect(host.querySelector('.detail')!.textContent).not.toBe(before);
    expect(title(host)).toBe('Heavy Belt');
  });

  it("says a slot of the other weapon set is not in the scene, one the character has not that it has not, and a slot the panel lacks is none", async () => {
    const other = await open('&slot=Weapon2');

    expect(title(other)).toBe('Weapon2');
    expect(other.querySelector('.detail-head')!.textContent).toContain('other weapon set');
    expect(other.querySelector('.detail-head')!.textContent).toContain("Not in the scene: another weapon set's");

    const ring = await open('&slot=Ring3');

    expect(title(ring)).toBe('Ring3');
    expect(ring.querySelector('.detail-head')!.textContent).toContain('not unlocked');
    expect(ring.querySelector('.detail-head')!.textContent).toContain('Not in the scene: a slot only some characters have');

    expect(title(await open('&slot=Nope'))).toBe('No slot Nope');
  });

  it('shows a locked charm slot as such, and an item for a socket it does not have', async () => {
    const host = await open('&slot=Charm3');

    expect(host.querySelector('.detail-head')!.textContent).toContain('locked');
    expect(title(await open('&slot=BodyArmour1&socket=9'))).toBe('Tabula Rasa');
  });

  it('says what did not load', async () => {
    const files = served();

    delete files['/d/paperdoll/paperdoll.json'];
    const host = await open('', files);

    expect(host.textContent).toContain('missing /d/paperdoll/paperdoll.json');
  });

  it("draws the two-handed crossbow's ghost in its empty off hand, and lets a passive's off hand in", async () => {
    const host = await open();
    openFilters(host);
    const ghost = () => doll(host).querySelector('[data-slot="Offhand1"] img.poe2-paperdoll-ghost');
    const chip = (label: string) => byText(host, '.sidebar .ui-chip', label)!;

    expect(ghost()!.getAttribute('src')).toContain('Crossbow');
    // No passive lets anything beside a crossbow: the ghost stays.
    click(chip("Giant's Blood"));
    click(chip('Arcane Archery'));
    expect(window.location.search).toContain('rules=giantsBlood%2CarcaneArchery');
    expect(ghost()).not.toBeNull();
    click(chip("Giant's Blood"));
    expect(window.location.search).toContain('rules=arcaneArchery');
    expect(window.location.search).not.toContain('giantsBlood');
  });

  it('picks an empty slot on the doll, outlined, and says why a slot draws no item, over it', async () => {
    const host = await open();

    click(onDoll(host, 'Offhand1'));
    expect(window.location.search).toContain('slot=Offhand1');
    expect(doll(host).querySelector('[data-slot="Offhand1"] .poe2-paperdoll-highlight')).not.toBeNull();
    // The charm the second charm slot does not take.
    expect(doll(host).querySelector('[data-slot="Charm2"] .paperdoll-problem')!.textContent).toBe('slot');
  });

  it('lists the example\'s items the scene does not draw, until the character has the slot', async () => {
    const host = await open();
    openFilters(host);
    const unshown = () => host.querySelector('.sidebar .unshown')?.textContent ?? null;

    expect(unshown()).toBe('Not drawn: Ring3 (not unlocked), Ring1 (no such slot)');
    click(byText(host, '.sidebar .ui-chip', 'a third ring')!);
    expect(unshown()).toBe('Not drawn: Ring1 (no such slot)');
  });
});
