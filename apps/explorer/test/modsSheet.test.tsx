import type { ModData } from '@poe2-toolkit/mod-extractor';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadItemSource } from '../src/data/itemBundle';
import { fittingBases, modLines, modOnBase, rollOf } from '../src/mods/modBuild';
import { modCode } from '../src/mods/modCode';
import { findMods, generationTypes, modDomains, modEntries, modTags } from '../src/mods/modQuery';
import { NO_MOD, readModsPick, withModsPick } from '../src/mods/urlState';
import { byText, change, click, flush, openFilters, openTab, press, render, until } from './dom';
import { ID, itemSheetFiles } from './itemFixture';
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

async function open(search = '', files: Record<string, unknown> = itemSheetFiles()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=mods${search}`);
  const host = render(<App base="/d" fetchers={fetchers(files)} />);

  await flush();

  return host;
}

const source = () => loadItemSource('/d', fetchers(itemSheetFiles()));
const stage = (host: HTMLElement) => host.querySelector('.item-stage')!.textContent;

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('mods sheet URL state', () => {
  it('reads the mod, the base and the roll, a roll that does not read left out', () => {
    expect(readModsPick('?mod=Hybrid1&base=FourWand1&roll=7/-6')).toEqual({ mod: 'Hybrid1', base: ID.wand, roll: [7, -6] });
    expect(readModsPick('?mod=Hybrid1&roll=7/x')).toEqual({ mod: 'Hybrid1', base: null, roll: [] });
    expect(readModsPick('')).toEqual(NO_MOD);
  });

  it('writes the pick, and drops it all for no mod', () => {
    const href = withModsPick('http://x/?sheet=mods', { mod: 'Hybrid1', base: ID.wand, roll: [7, 6] });

    expect(href).toBe('http://x/?sheet=mods&mod=Hybrid1&base=FourWand1&roll=7%2F6');
    expect(withModsPick(href, { mod: 'Hybrid1', base: null, roll: [] })).toBe('http://x/?sheet=mods&mod=Hybrid1');
    expect(withModsPick(href, NO_MOD)).toBe('http://x/?sheet=mods');
  });
});

describe('mod list', () => {
  it('lists every mod by key, with the domains and generation types for the chips', async () => {
    const { mods, descriptions } = await source();
    const entries = modEntries(mods, descriptions, null);

    expect(entries[0]!.id).toBe('BeltImplicitCharmSlots3');
    expect(modDomains(entries)).toEqual(['Item']);
    expect(generationTypes(entries)).toEqual(['Prefix', 'Suffix', 'Unique']);
    expect(modTags(entries)).toEqual(['Caster', 'Damage', 'Mana', 'Speed']);
  });

  it('keeps the mods of the search (name, key, stat line), a picked domain and type', async () => {
    const { mods, descriptions } = await source();
    const entries = modEntries(mods, descriptions, null);
    const none = new Set<string>();
    const ids = (filter: Parameters<typeof findMods>[1]) => findMods(entries, filter).map(({ id }) => id);

    expect(ids({ query: 'castspeed 1', domains: none, types: none, tags: none })).toEqual(['CastSpeed1']);
    expect(ids({ query: 'hybrid1', domains: none, types: none, tags: none })).toEqual(['Hybrid1']);
    expect(ids({ query: 'spell damage', domains: none, types: none, tags: none })).toEqual(['Hybrid1']);
    expect(ids({ query: '', domains: none, types: new Set(['Suffix']), tags: none })).toEqual(['CastSpeed1']);
    expect(ids({ query: '', domains: new Set(['Monster']), types: none, tags: none })).toEqual([]);
    // A tag keeps a mod with it, any of the picked ones.
    expect(ids({ query: '', domains: none, types: none, tags: new Set(['Speed', 'Damage']) })).toEqual(['CastSpeed1', 'Hybrid1']);
  });
});

describe('the lines of the list', () => {
  const none = new Set<string>();
  const listed = async () => {
    const { mods, descriptions } = await source();
    const data = tooltipsJson();
    const belt = mods.BeltImplicitCharmSlots3!;
    const stun = mods.BeltImplicitIncreasedStunThreshold1!;

    data.strings.ModStatJewelAddToSmall = 'Small Passive Skills in Radius also grant {0}';

    // Its stats the other way round than the descriptions list them.
    const both = { ...stun, rolls: [...stun.rolls, ...belt.rolls], stats: [...stun.stats, ...belt.stats], statsMarkup: [...stun.statsMarkup!, ...belt.statsMarkup!] };

    return modEntries({ Both: both, Small: { ...stun, radiusPassives: 'small' }, Stun: stun }, descriptions, data);
  };

  it("are in the game's order, as on an item", async () => {
    expect((await listed())[0]!.texts).toEqual(['Has (1-3) Charm Slots', '(20-30)% increased Stun Threshold']);
  });

  it('are what the search reads', async () => {
    const ids = (await listed().then((entries) => findMods(entries, { query: 'small passive skills in radius', domains: none, types: none, tags: none }))).map(({ id }) => id);

    expect(ids).toEqual(['Small']);
  });
});

describe('a mod computed', () => {
  it('rolls at the picked values within range, else at the top', async () => {
    const { mods } = await source();

    expect(rollOf(mods.Hybrid1!, [7])).toEqual([7, 8]);
    expect(rollOf(mods.Hybrid1!, [99, 6])).toEqual([9, 6]);
  });

  it('renders its lines over its range and at a roll, and goes back to the raw values', async () => {
    const { mods, descriptions } = await source();

    expect(modLines(descriptions, mods.IncreasedMana1!, [12])).toEqual({
      range: ['+(10-14) to maximum Mana'],
      rolled: ['+12 to maximum Mana'],
      shown: [12],
      raw: [12],
      rangeMarkup: ['+(10-14) to maximum Mana'],
      rolledMarkup: ['+12 to maximum Mana'],
    });
  });

  it('gives the bases it rolls on, and on one its weight and tier', async () => {
    const { items, mods, ladders } = await source();

    expect(fittingBases({ items, mods }, mods.IncreasedMana1!)).toEqual([{ value: ID.wand, label: 'Withered Wand' }]);
    expect(fittingBases({ items, mods }, mods.Unused!)).toEqual([]);
    expect(fittingBases({ items: { 1: { ...items[ID.wand]!, name: 'B' }, 2: { ...items[ID.wand]!, name: 'A' } }, mods }, mods.IncreasedMana1!).map(({ value }) => value)).toEqual(['2', '1']);
    // A waystone's mods by the domain's number: it has no name (the waystone's modDomain is null, the mod's domain "6").
    const waystone = { ...items[ID.wand]!, modDomain: null, modDomainId: 6, tags: ['default'] };
    const mapMod = { ...mods.IncreasedMana1!, domain: '6', domainId: 6, spawnWeights: [{ tag: 'default', weight: 1 }] };

    expect(fittingBases({ items: { Waystone: waystone, [ID.wand]: items[ID.wand]! }, mods }, mapMod).map(({ value }) => value)).toEqual(['Waystone']);
    expect(modOnBase(ID.wand, items[ID.wand]!, ladders, 'IncreasedMana1', mods.IncreasedMana1!)).toEqual({
      base: ID.wand,
      spawnWeight: 1000,
      gameTier: 2,
    });
  });

  it('writes the code with or without a base', () => {
    expect(modCode('IncreasedMana1', [12], ID.wand, '1.0.0.3.3')).toContain('gameTier(item, ladders, "IncreasedMana1")');
    expect(modCode('Unused', [2], null, '1.0.0.3.3')).not.toContain('gameTier(item');
  });
});

describe('mods sheet', () => {
  it("draws the mods' lines in the game's text once the tooltip data loads, plain until then", async () => {
    const plain = await open();

    expect(plain.querySelector('.mod-row .poe2-tooltip-text')).toBeNull();
    expect(byText(plain, '.mod-row', 'Hybrid1')!.querySelector('.mod-text')!.textContent).toBe('(5-9)% increased Spell Damage+(5-8) to maximum Mana');

    const tooltips = tooltipsJson();

    tooltips.keywords.StunThreshold = { term: 'Stun Threshold', definition: 'How hard you are to stun.' };
    tooltips.strings.ModStatJewelAddToSmall = 'Small Passive Skills in Radius also grant {0}';
    const files = itemSheetFiles();
    const mods = files['/d/mods/mods.json'] as ModData;
    const host = await open('', {
      ...files,
      '/d/mods/mods.json': { ...mods, Rarity1: { ...mods.Rarity1!, radiusPassives: 'small' } },
      '/d/tooltips/meta.json': { patch: '1.0.0.3.3' },
      '/d/tooltips/tooltips.json': tooltips,
    });
    const row = byText(host, '.mod-row', 'BeltImplicitIncreasedStunThreshold1')!;

    // Each line through TooltipText, its keyword a link with its popup.
    // Its numbers picked out in the values' colour, a range's dash muted, as a reading aid.
    expect([...row.querySelectorAll('.poe2-tooltip__line')].map((line) => line.textContent)).toEqual(['(20—30)% increased Stun Threshold']);
    expect(byText(row, '.poe2-tooltip__line span', '(20')!.style.color).toContain('--poe2-tooltip-number-colour');
    expect(row.querySelector('.poe2-tooltip__keyword')).not.toBeNull();
    expect(row.querySelector('.mod-level')!.textContent).toBe('level 1');
    expect(byText(host, '.mod-row', 'Hybrid1')!.querySelector('.mod-level')!.textContent).toBe('level 10 · tier 1');
    // Its tags as the game names them, at the end of its name line; none for a mod without.
    expect([...byText(host, '.mod-row', 'Hybrid1')!.querySelectorAll('.mod-tag')].map((tag) => tag.textContent)).toEqual(['Caster', 'Damage', 'Mana']);
    expect(row.querySelector('.mod-tags')).toBeNull();
    // Whom a radius jewel's mod gives its stats to.
    expect([...byText(host, '.mod-row', 'Rarity1')!.querySelectorAll('.mod-tag')].map((tag) => tag.textContent)).toEqual(['small passives in radius']);
    expect(byText(host, '.mod-row', 'Rarity1')!.querySelector('.mod-text')!.textContent).toMatch(/^Small Passive Skills in Radius also grant /);

    click(byText(host, '.mod-row', 'IncreasedMana1'));
    expect(host.querySelector('.mod-card .mod-tags')!.textContent).toBe('Mana');
    expect([...host.querySelectorAll('.mod-card .poe2-tooltip-text')].map((text) => text.textContent)).toEqual(['+(10—14) to maximum Mana', '+14 to maximum Mana', '+14 to maximum Mana']);

    // At the roll, the stat's line alone, then as an item shows it.
    click(host.querySelector('.item-head button'));
    click(byText(host, '.mod-row', 'Rarity1'));
    const [, rolled, onItem] = [...host.querySelectorAll('.mod-card .poe2-tooltip-text')].map((text) => text.textContent);

    expect(onItem).toBe(`Small Passive Skills in Radius also grant ${rolled}`);
    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain("As an item shows it · tooltip-core's modLines at the roll");
  });

  it('lists the mods with their lines, filters them, and picks one', async () => {
    const host = await open();

    expect(host.querySelector('.top-bar')!.textContent).toContain('8 mods');
    expect(host.querySelector('.detail')!.textContent).toContain('mod-extractor reads every mod');
    expect(byText(host, '.mod-row', 'Hybrid1')!.querySelector('.mod-text')!.textContent).toBe('(5-9)% increased Spell Damage+(5-8) to maximum Mana');
    // A mod without a name: its key once, as its name.
    expect(byText(host, '.mod-row', 'Unused')!.querySelector('.mod-head')!.textContent).toBe('UnusedUnique');

    openFilters(host);
    const [domain, generation, tag] = host.querySelectorAll<HTMLElement>('.ui-multi-toggle');

    click(generation);
    await until(() => host.querySelector('.ui-multi-list') !== null);
    press(byText(host, '.ui-multi-option', 'Suffix'));
    await flush();
    expect([...host.querySelectorAll('.mod-row')]).toHaveLength(1);
    click(host.querySelector('[aria-label="Turn off generation Suffix"]'));
    act(() => host.querySelectorAll('.ui-multi-box')[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await until(() => host.querySelector('.ui-multi-list') === null);
    click(domain);
    await until(() => host.querySelector('.ui-multi-list') !== null);
    press(byText(host, '.ui-multi-option', 'Item'));
    await flush();
    expect([...host.querySelectorAll('.mod-row')]).toHaveLength(8);
    click(host.querySelector('[aria-label="Turn off domain Item"]'));
    act(() => host.querySelectorAll('.ui-multi-box')[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await until(() => host.querySelector('.ui-multi-list') === null);
    click(tag);
    await until(() => host.querySelector('.ui-multi-list') !== null);
    const option = host.querySelector('.ui-multi-option')!;
    const name = option.textContent;

    press(option);
    await flush();
    click(host.querySelector(`[aria-label="Turn off tag ${name}"]`));
    expect([...host.querySelectorAll('.mod-row')]).toHaveLength(8);
    expect(host.querySelector('.ui-active-filters')).toBeNull();

    click(byText(host, '.mod-row', 'IncreasedMana1'));
    expect(window.location.search).toBe('?sheet=mods&mod=IncreasedMana1');
    expect(stage(host)).toContain('+(10-14) to maximum Mana');
    expect(stage(host)).toContain('+14 to maximum Mana');
    expect(stage(host)).toContain('spawnWeight 1000 · gameTier T2');
  });

  it('sets a roll and a base, and shows the tabs', async () => {
    const host = await open('&mod=Hybrid1&roll=6/5');

    expect(stage(host)).toContain('6% increased Spell Damage');
    change(host.querySelector('.mod-rolls input'), '8');
    expect(window.location.search).toContain('roll=8%2F5');
    expect(stage(host)).toContain('8% increased Spell Damage');
    change(host.querySelector('.mod-card .ui-select'), ID.wand);
    expect(window.location.search).toContain('base=FourWand1');

    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('"spawnWeight": 1000');
    openTab(host, 'Code');
    expect(host.querySelector('.detail')!.textContent).toContain('const values = [8, 5];');

    click(host.querySelector('.item-head button'));
    expect(window.location.search).toBe('?sheet=mods');
    expect(host.querySelector('.mod-list')).not.toBeNull();
  });

  it('lists every mod in the sidebar, searched with a mod open, and picks another there', async () => {
    const host = await open('&mod=Hybrid1');
    const listed = () => [...host.querySelectorAll('.sidebar .item-row .name')].map((row) => row.textContent);

    expect(listed()).toHaveLength(8);
    expect(host.querySelector('.sidebar .item-row[aria-current=true]')!.textContent).toBe('SpellAndMana 1Prefix · Hybrid1');
    vi.useFakeTimers();
    change(host.querySelector('.ui-search'), 'cast');
    act(() => vi.advanceTimersByTime(300));
    vi.useRealTimers();
    // The open mod stays open while the list follows the search.
    expect(listed()).toEqual(['CastSpeed 1']);
    expect(host.querySelector('.item-head h2')!.textContent).toBe('SpellAndMana 1');

    click(byText(host, '.sidebar .item-row', 'CastSpeed 1'));
    expect(window.location.search).toBe('?sheet=mods&mod=CastSpeed1');
    expect(host.querySelector('.item-head h2')!.textContent).toBe('CastSpeed 1');
    click(byText(host, '.bundle-row', 'All mods'));
    expect(window.location.search).toBe('?sheet=mods');
    expect([...host.querySelectorAll('.mod-row')].map((row) => row.querySelector('.name')!.textContent)).toEqual(['CastSpeed 1']);
  });

  it('says a mod rolls on no base, writes no line, or is not in the data', async () => {
    const host = await open('&mod=Unused');

    expect(stage(host)).toContain('It rolls on no base of the data');
    openTab(host, 'Core');
    expect(host.querySelector('.detail')!.textContent).toContain('It rolls on no base: no weight or tier to read.');

    const files = itemSheetFiles();

    (files['/d/mods/mods.json'] as Record<string, unknown>).Empty = { ...(files['/d/mods/mods.json'] as Record<string, object>).Unused, rolls: [], stats: [] };
    const empty = await open('&mod=Empty', files);

    expect(stage(empty)).toContain('No line: the stat descriptions write none.');

    (files['/d/mods/mods.json'] as Record<string, unknown>).Loose = { ...(files['/d/mods/mods.json'] as Record<string, object>).IncreasedMana1, group: null };
    const loose = await open('&mod=Loose', files);

    // On the wand, but of no ladder: no tier.
    expect(stage(loose)).toContain('gameTier none');
    expect(empty.querySelector('.mod-rolls')).toBeNull();

    const missing = await open('&mod=Nope');

    expect(stage(missing)).toBe('The data has no mod Nope.');
    expect(missing.querySelector('.detail-head h2')!.textContent).toBe('No mod Nope');
  });

  it("shows a roll's range as its line shows it, a desecrated mod and the item classes of an essence's mod", async () => {
    const host = await open('&mod=IncreasedMana1');

    expect(stage(host)).toContain('Shown over its range [[10,14]] · displayMin, displayMax');
    expect(stage(host)).not.toContain('Desecrated');
    expect(stage(host)).not.toContain('From an essence');

    const files = itemSheetFiles();
    const mods = files['/d/mods/mods.json'] as Record<string, object>;

    mods.Desecrated = { ...mods.IncreasedMana1, domain: 'Unveiled', domainId: 28, desecrated: true, essenceItemClasses: ['Wand', 'Ring'] };
    mods.Essence = { ...mods.IncreasedMana1, essenceItemClasses: [] };

    mods.Blood = { ...mods.IncreasedMana1, domain: 'Sentinel', domainId: 30, bloodforged: true };
    const desecrated = await open('&mod=Desecrated', files);

    expect(stage(desecrated)).toContain('Desecrated · of the desecrated pool, never rolled naturally (desecrated)');
    expect(stage(desecrated)).not.toContain('Bloodforged');
    expect(stage(await open('&mod=Blood', files))).toContain('Bloodforged · from a Bloodmark, always fractured, one on an item (bloodforged)');
    expect(stage(desecrated)).toContain('From an essence · on Wand, Ring (essenceItemClasses)');
    expect(stage(await open('&mod=Essence', files))).toContain('From an essence · on no item class the data names (essenceItemClasses)');
    expect(stage(desecrated)).not.toContain('grantedSkills');
    expect(stage(desecrated)).not.toContain('Liquid Emotion');
    mods.Emotion = { ...mods.IncreasedMana1, liquidEmotionBases: ['Ruby', 'Time-Lost Ruby'] };
    expect(stage(await open('&mod=Emotion', files))).toContain('From a Liquid Emotion · on Ruby, Time-Lost Ruby (liquidEmotionBases)');
    expect(stage(desecrated)).not.toContain('Raises');
    mods.Magnitudes = { ...mods.IncreasedMana1, rolls: [{ stat: 'effect_+%', min: 20, max: 30, displayMin: 20, displayMax: 30, unit: { divisor: 100 }, raises: { tags: ['resistance'], implicits: false, explicits: true } }] };
    expect(stage(await open('&mod=Magnitudes', files))).toContain('Raises the item\'s other mods · {"tags":["resistance"],"implicits":false,"explicits":true} (raises)');
    expect(stage(await open('&mod=Magnitudes', files))).toContain('Written in its unit {"divisor":100} · unit');
    expect(stage(desecrated)).not.toContain('Written in its unit');
    expect(stage(desecrated)).not.toContain('stands for a name');
    mods.Legacy = { ...mods.IncreasedMana1, rolls: [{ stat: 'legacy', min: 1, max: 14, displayMin: 1, displayMax: 14, named: true }] };
    expect(stage(await open('&mod=Legacy', files))).toContain('Its value stands for a name, no amount · legacy (named)');
    mods.Herald = { ...mods.IncreasedMana1, grantedSkills: [{ gem: 'Metadata/Items/Gems/UniqueSkillGemHeraldOfAsh', name: 'Herald of Ash', icon: null, maxLevel: 20 }, { gem: 'Metadata/Items/Gem/SkillGemPinnacleOfPower', name: 'Pinnacle of Power', icon: null, minLevel: 20, maxLevel: 20 }] };
    expect(stage(await open('&mod=Herald', files))).toContain(
      'Grants Skill · Herald of Ash (Metadata/Items/Gems/UniqueSkillGemHeraldOfAsh, level 1 to 20), Pinnacle of Power (Metadata/Items/Gem/SkillGemPinnacleOfPower, level 20) (grantedSkills)',
    );
  });

  it('writes the new fields of a mod in its code', () => {
    const code = modCode('IncreasedMana1', [12], null, '1.0.0.3.3');

    expect(code).toContain('roll.displayMin, roll.displayMax');
    expect(code).toContain('mod.desecrated');
    expect(code).toContain('mod.essenceItemClasses');
    expect(code).toContain('mod.liquidEmotionBases');
    expect(code).toContain('mod.grantedSkills');
    expect(code).toContain('roll.raises');
    expect(code).toContain('roll.named');
    expect(code).toContain('roll.unit');
  });

  it('says what did not load', async () => {
    const files = itemSheetFiles();

    delete files['/d/mods/mods.json'];
    const host = await open('', files);

    expect(host.textContent).toContain('missing /d/mods/mods.json');
  });
});
