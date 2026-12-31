import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadSkillpanelSource } from '../src/data/skillpanelBundle';
import { NO_SKILL, readSkillPick, withSkillPick } from '../src/skillpanel/urlState';
import { byText, click, flush, render } from './dom';
import { skillpanelSheetFiles } from './skillpanelFixture';
import { tooltipsJson } from './tooltipFixture';

const fetchers = (served: Record<string, unknown>): Fetchers => ({
  json: async (url) => {
    if (!(url in served)) {
      throw new Error(`missing ${url}`);
    }

    return served[url];
  },
  image: async () => ({}) as CanvasImageSource,
});

async function open(search = '', { tooltips = true, files = {} }: { tooltips?: boolean; files?: Record<string, unknown> } = {}): Promise<HTMLElement> {
  const served = {
    ...(await skillpanelSheetFiles()),
    ...(tooltips && { '/d/tooltips/meta.json': { patch: '1.0.0.5.3' }, '/d/tooltips/tooltips.json': tooltipsJson() }),
    ...files,
  };

  window.history.replaceState(null, '', `/?sheet=skills${search}`);
  const host = render(<App base="/d" fetchers={fetchers(served)} />);
  await flush();

  return host;
}

const view = (host: HTMLElement) => host.querySelector<HTMLElement>('.poe2-skillpanel')!;
const inView = (host: HTMLElement, label: string) => view(host).querySelector<HTMLElement>(`button[aria-label="${label}"]`);
const row = (host: HTMLElement, text: string) => byText(host, '.sidebar .node-row', text);
const title = (host: HTMLElement) => host.querySelector('.detail-head h2')?.textContent;
const tab = (host: HTMLElement, label: string) => byText(host, '[role="tab"]', label);
const strip = (host: HTMLElement) => [...host.querySelectorAll('.detail .art-strip img')].map((img) => img.getAttribute('src'));
const enter = (element: Element) => act(() => void element.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));
const tooltip = (host: HTMLElement) => host.querySelector('.poe2-skillpanel-tooltip');

const slots = (host: HTMLElement) => [...host.querySelectorAll('.sidebar .slot-list > .node-row .name')].map((name) => name.textContent);

/** Drags a gem by its button to the middle of another; what the window says against it on the way. */
function drag(host: HTMLElement, from: string, to: string): string | null | undefined {
  const scale = parseFloat(view(host).style.width) / 970;
  const point = (label: string) => {
    const { left, top, width, height } = inView(host, label)!.style;

    return { clientX: (parseFloat(left) + parseFloat(width) / 2 + 50) * scale, clientY: (parseFloat(top) + parseFloat(height) / 2 + 233) * scale, bubbles: true, buttons: 1 };
  };
  const [start, end] = [point(from), point(to)];

  act(() => void inView(host, from)!.dispatchEvent(new MouseEvent('pointerdown', start)));
  act(() => void window.dispatchEvent(new MouseEvent('pointermove', end)));
  const why = view(host).querySelector('.poe2-skillpanel-refused')?.textContent;
  act(() => void window.dispatchEvent(new MouseEvent('pointerup', end)));

  return why;
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('skills URL state', () => {
  it('reads the skill and its socket, and writes them back', () => {
    expect(readSkillPick('?skill=3&socket=1')).toEqual({ skill: 3, socket: 1 });
    // A socket without a skill, or no place at all.
    expect([readSkillPick('?socket=1'), readSkillPick('?skill=-1'), readSkillPick('?skill=x')]).toEqual([NO_SKILL, NO_SKILL, NO_SKILL]);

    const href = withSkillPick('http://x/?sheet=skills', { skill: 3, socket: 0 });

    expect(href).toBe('http://x/?sheet=skills&skill=3&socket=0');
    expect(withSkillPick(href, NO_SKILL)).toBe('http://x/?sheet=skills');
  });
});

describe('loadSkillpanelSource', () => {
  it('says what is wrong with a file', async () => {
    const files = await skillpanelSheetFiles();
    const load = (more: Record<string, unknown>) => loadSkillpanelSource('/d', fetchers({ ...files, ...more }));

    expect((await load({})).patch).toBe('1.0.0.5.3');
    await expect(load({ '/d/skillpanel/meta.json': {} })).rejects.toThrow('skillpanel meta.json has no patch');
    await expect(load({ '/d/skillpanel/skillpanel.json': {} })).rejects.toThrow('skillpanel.json is not a window');
    await expect(load({ '/d/gems/kalguuran_support_limits.json': {} })).rejects.toThrow('kalguuran_support_limits.json is not a list');
    await expect(load({ '/d/gems/granted_skill_sockets.json': {} })).rejects.toThrow('granted_skill_sockets.json is not a list');
  });
});

describe('the skills sheet', () => {
  it("draws the example's skills the data has, each image from its extractor's folder", async () => {
    const host = await open();

    expect(byText(host, '.top-bar', '3 skills in the example')).toBeDefined();
    expect(row(host, 'Skeletal Warrior')?.textContent).toContain('item · 0/2');
    expect(row(host, 'Bonestorm')?.textContent).toContain('gem · 2/3');
    const sources = [...view(host).querySelectorAll('img')].map((img) => img.getAttribute('src'));
    expect(sources).toContain('/d/gems/icons/Art/BonestormItem.png');
    expect(sources).toContain('/d/skillpanel/icons/Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelFrame.png');
    expect(view(host).textContent).toContain('Command: Gas Arrow');
    // The toolkit computes no damage: nothing here may look as if it did.
    expect(host.textContent).not.toMatch(/\bDPS\b/);
    expect([...host.querySelectorAll('.sidebar .node-row')].filter((each) => each.textContent?.includes('Empty slot'))).toHaveLength(2);
    expect(view(host).querySelectorAll('.poe2-skillpanel-capacity')[1]!.textContent).toBe('Str (1/4), Dex (0/9), Int (1/8)');
    // The tour, before a pick.
    expect(title(host)).toBe('No skill picked');
    expect(host.querySelector('.detail')?.textContent).toContain('SupportCapacity');
    expect(strip(host)).toContain('/d/skillpanel/icons/Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelFrame.png');
  });

  it('collapses a row and changes the minions, never under none', async () => {
    const host = await open();

    click(inView(host, 'Collapse Bonestorm'));
    expect(inView(host, 'Expand Bonestorm')).not.toBeNull();
    // A collapsed row's sockets are laid out apart.
    click(row(host, 'Bonestorm'));
    expect(host.querySelector('.detail')?.textContent).toContain('SkillPanelData.sockets.collapsed');
    click(inView(host, 'Expand Bonestorm'));
    expect(inView(host, 'Collapse Bonestorm')).not.toBeNull();

    const stats = () => [...view(host).querySelectorAll('.poe2-skillpanel-stat')].map((stat) => stat.textContent);

    click(inView(host, 'One Skeletal Warrior more'));
    click(inView(host, 'One Skeletal Sniper less'));
    expect(stats()).toEqual(['7', '0']);
  });

  it('shows a skill picked in the window, its tabs and its code, and keeps it in the URL', async () => {
    const host = await open();

    click(inView(host, 'Bonestorm'));
    expect(title(host)).toBe('Bonestorm');
    expect(window.location.search).toBe('?sheet=skills&skill=1');
    expect(view(host).querySelector('.poe2-skillpanel-highlight')).not.toBeNull();
    // The images under the JSON: the gem's first, then the row's, not the whole window's.
    expect(strip(host)[0]).toBe('/d/gems/icons/Art/Bonestorm.png');
    expect(strip(host)).toContain('/d/skillpanel/icons/Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelExpandGem.png');
    expect(strip(host)).not.toContain('/d/skillpanel/icons/Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelFrame.png');
    expect(strip(host)).toEqual(expect.arrayContaining(['/d/gems/icons/Art/Bonestorm.png', '/d/gems/icons/Art/BonestormItem.png']));
    click(tab(host, 'Core'));
    expect(host.querySelector('.detail')?.textContent).toContain('SkillInstance');
    click(tab(host, 'Scene'));
    expect(host.querySelector('.detail')?.textContent).toContain('SceneRow');
    click(tab(host, 'Code'));
    expect(host.querySelector('.detail pre')?.textContent).toContain('const row = scene.rows[1]!');
    click(tab(host, 'Docs'));
    expect(host.querySelectorAll('.how-it-works')).toHaveLength(6);
    click(byText(host, '.sidebar .bundle-row', 'The whole window'));
    expect(title(host)).toBe('No skill picked');
  });

  it("says the level and the sockets of a granted skill, and of no gem of the character's own", async () => {
    const files = await skillpanelSheetFiles();
    const gems = files['/d/gems/gems.json'] as Record<string, object>;
    const host = await open('&skill=0', {
      files: {
        '/d/gems/gems.json': { ...gems, 'Metadata/Items/Gems/SkillGemExsanguinate': { ...gems['Metadata/Items/Gem/SkillGemBonestorm'], name: 'Exsanguinate' } },
        '/d/gems/gem_requirements.json': { 'Metadata/Items/Gems/SkillGemExsanguinate': { name: 'Exsanguinate', levels: { 7: { requiredLevel: 22 }, 8: { requiredLevel: 26 } } } },
      },
    });
    const detail = () => host.querySelector('.detail')?.textContent;

    // Its own 7 and the 3 of the character's modifiers.
    expect(view(host).textContent).toContain('Level:10');
    click(tab(host, 'Core'));
    expect(title(host)).toBe('Exsanguinate');
    expect(detail()).toMatch(/grantedSkillLevel · the skill's level for a level 22 character\D*7/);
    expect(detail()).toMatch(/grantedSocketCount · the support sockets of a granted skill at level 7\D*2/);
    click(tab(host, 'Code'));
    expect(host.querySelector('.detail pre')?.textContent).toContain("import { grantedSkillLevel, grantedSocketCount } from '@poe2-toolkit/gem-core';");
    // An item says the level of its skill.
    click(row(host, 'Skeletal Warrior'));
    click(tab(host, 'Core'));
    expect(detail()).toContain('grantedSocketCount');
    expect(detail()).not.toContain('grantedSkillLevel');
    click(tab(host, 'Code'));
    expect(host.querySelector('.detail pre')?.textContent).toContain("import { grantedSocketCount } from '@poe2-toolkit/gem-core';");
    click(row(host, 'Bonestorm'));
    click(tab(host, 'Core'));
    expect(detail()).not.toContain('grantedSocketCount');
  });

  it('lists the supports that go in the socket picked, puts one in and empties it', async () => {
    const host = await open('&skill=1&socket=2');
    const list = () => [...host.querySelectorAll('.fitting-supports .name')].map((name) => name.textContent);

    expect(title(host)).toBe('Empty support socket');
    // Burgeon and Brutality are in the other sockets; Minion Mastery supports no spell.
    expect(list()).toEqual(['Acrimony']);
    click(row(host, 'Acrimony'));
    expect(title(host)).toBe('Acrimony');
    expect(view(host).textContent).toContain('Int (2/8)');
    click(row(host, 'Empty the socket'));
    expect(title(host)).toBe('Empty support socket');
    click(inView(host, 'Burgeon'));
    expect(window.location.search).toBe('?sheet=skills&skill=1&socket=0');
    expect(title(host)).toBe('Burgeon');
    click(row(host, 'Skeletal Sniper'));
    expect(host.querySelector('.fitting-supports')).toBeNull();
  });

  it('moves a support dragged to another socket, and picks it there', async () => {
    const host = await open();
    const at = (label: string) => {
      const { left, top, width, height } = inView(host, label)!.style;

      return { x: parseFloat(left) + parseFloat(width) / 2, y: parseFloat(top) + parseFloat(height) / 2 };
    };
    // The window at half its size: the rows' places from the viewport's (50, 233).
    const point = ({ x, y }: { x: number; y: number }, scale: number) => ({ clientX: (x + 50) * scale, clientY: (y + 233) * scale, bubbles: true, buttons: 1 });
    const scale = parseFloat(view(host).style.width) / 970;
    const from = at('Burgeon');
    const to = at('Empty support socket 3 of Bonestorm');

    act(() => void inView(host, 'Burgeon')!.dispatchEvent(new MouseEvent('pointerdown', point(from, scale))));
    act(() => void window.dispatchEvent(new MouseEvent('pointermove', point(to, scale))));
    // Burgeon supports no minion skill: the two sockets beside it are marked.
    expect(view(host).querySelectorAll('.poe2-skillpanel-drop')).toHaveLength(2);
    act(() => void window.dispatchEvent(new MouseEvent('pointerup', point(to, scale))));
    expect(window.location.search).toBe('?sheet=skills&skill=1&socket=2');
    expect(title(host)).toBe('Burgeon');
    expect(inView(host, 'Empty support socket 1 of Bonestorm')).not.toBeNull();
  });

  it('moves a skill dragged to a free slot with its supports, and not a granted one', async () => {
    const host = await open();

    expect(slots(host)).toEqual(['Skeletal Warrior', 'Bonestorm', 'Empty slot', 'Skeletal Sniper', 'Empty slot']);
    expect(drag(host, 'Bonestorm, socketed', 'Empty skill slot 3')).toBeUndefined();
    expect(slots(host)).toEqual(['Skeletal Warrior', 'Empty slot', 'Bonestorm', 'Skeletal Sniper', 'Empty slot']);
    expect([window.location.search, title(host)]).toEqual(['?sheet=skills&skill=2', 'Bonestorm']);
    expect(inView(host, 'Burgeon')).not.toBeNull();
    expect(drag(host, 'Bonestorm, socketed', 'Skeletal Warrior, socketed')).toBe('Warning:- A granted Skill cannot be moved');
    expect(slots(host)[2]).toBe('Bonestorm');
  });

  it('moves a skill out of a meta gem and another into it', async () => {
    const files = await skillpanelSheetFiles();
    const gems = files['/d/gems/gems.json'] as Record<string, object>;
    const scaling = files['/d/gems/gem_scaling.json'] as Record<string, object>;
    const spell = { requires: ['Spell'], excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false };
    const host = await open('', {
      files: {
        '/d/gems/gems.json': { ...gems, 'Metadata/Items/Gems/SkillGemSpellTotem': { ...gems['Metadata/Items/Gem/SkillGemBonestorm'], name: 'Spell Totem', type: 'meta' }, 'Metadata/Items/Gems/SkillGemContagion': { ...gems['Metadata/Items/Gem/SkillGemBonestorm'], name: 'Contagion' } },
        '/d/gems/gem_scaling.json': { ...scaling, 'Metadata/Items/Gems/SkillGemSpellTotem': { ...scaling['Metadata/Items/Gem/SkillGemBonestorm'], grantedSkills: [{ name: null, skillTypes: null, supportRule: spell }] } },
      },
    });

    expect(slots(host)).toEqual(['Skeletal Warrior', 'Bonestorm', 'Empty slot', 'Skeletal Sniper', 'Spell Totem', 'Empty slot']);
    // So that all of them are in view.
    ['Skeletal Warrior', 'Skeletal Sniper'].forEach((name) => click(inView(host, `Collapse ${name}`)));
    expect(drag(host, 'Contagion', 'Empty skill slot 3')).toBeUndefined();
    expect(slots(host)[2]).toBe('Contagion');
    expect(title(host)).toBe('Empty support socket');
    expect(drag(host, 'Bonestorm, socketed', 'Empty support socket 1 of Spell Totem')).toBeUndefined();
    expect(slots(host)).toEqual(['Skeletal Warrior', 'Empty slot', 'Contagion', 'Skeletal Sniper', 'Spell Totem', 'Empty slot']);
    expect([window.location.search, title(host)]).toEqual(['?sheet=skills&skill=4&socket=0', 'Bonestorm']);
  });

  it('shows a free slot picked, collapsed and with no tooltip', async () => {
    const host = await open('&skill=2&socket=0');

    expect(title(host)).toBe('Empty skill slot');
    expect(host.querySelector('.fitting-supports')).toBeNull();
    click(inView(host, 'Collapse slot 3'));
    expect(inView(host, 'Expand slot 3')).not.toBeNull();
    enter(inView(host, 'Empty skill slot 3')!);
    expect(tooltip(host)).toBeNull();
  });

  it("shows a skill's, its command's and a support's tooltip, their images from their folders", async () => {
    const host = await open();

    enter(inView(host, 'Bonestorm')!);
    expect(tooltip(host)?.textContent).toContain('Bonestorm');
    const sources = [...tooltip(host)!.querySelectorAll('img')].map((img) => img.getAttribute('src')!);
    expect(sources).toContain('/d/gems/icons/Art/Bonestorm.png');
    expect(sources.some((source) => source.startsWith('/d/tooltips/icons/'))).toBe(true);
    enter(inView(host, 'Command: Gas Arrow')!);
    expect(tooltip(host)?.textContent).toContain('Skeletal Sniper');
    enter(inView(host, 'Burgeon')!);
    expect(tooltip(host)?.textContent).toContain('Burgeon');
    // Its boxes list this window's skills.
    expect(tooltip(host)?.textContent).toContain('Skeletal Warrior');
    expect(tooltip(host)?.textContent).not.toContain('Oil Grenade');
  });

  it('works without the tooltip data, and says which place the example lacks', async () => {
    const host = await open('&skill=1', { tooltips: false });

    expect(title(host)).toBe('Bonestorm');
    enter(inView(host, 'Bonestorm')!);
    expect(tooltip(host)).toBeNull();

    const far = await open('&skill=9&socket=0');

    expect(title(far)).toBe('No skill 10');
    expect(far.querySelector('.fitting-supports')).toBeNull();
  });

  it('picks the skill for a socket it does not have, and marks a support that should not be there', async () => {
    const host = await open('&skill=1&socket=7');

    expect(title(host)).toBe('Bonestorm');
    expect(host.querySelector('.fitting-supports')).toBeNull();

    // The example's support gone from the data: its key for a name, and why it should not be there.
    const files = await skillpanelSheetFiles();
    const gems = { ...(files['/d/gems/gems.json'] as Record<string, unknown>) };

    delete gems['Metadata/Items/Gem/SupportGemBurgeon'];
    const lacking = await open('&skill=1&socket=0', { files: { '/d/gems/gems.json': gems } });

    expect(title(lacking)).toBe('Metadata/Items/Gem/SupportGemBurgeon');
    expect(lacking.querySelector('.detail-head .badges')?.textContent).toContain('unknown');
  });

  it('says what did not load', async () => {
    const host = await open('', { files: { '/d/skillpanel/skillpanel.json': [] } });

    expect(host.textContent).toContain('skillpanel.json is not a window');
  });
});
