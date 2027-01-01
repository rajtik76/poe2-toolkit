/** The scene of a few skills on skillpanel-extractor's window, its sprites' sizes made up. */

import { buildSkillPanel } from '@poe2-toolkit/skillpanel-extractor';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildScene } from '../src/index';
import type { PanelGem, PanelLayout, PanelSkill, SkillPanelSceneData } from '../src/index';

const SIZES: Record<string, [number, number]> = {
  SkillPanelExpandGem: [840, 190],
  SkillPanelExpandDefault: [840, 80],
  SkillPanelExpandSockets: [840, 110],
  SkillPanelCommand1: [840, 68],
  SkillPanelSocketActiveExpandWhite: [98, 98],
};

const gem = (name: string, more: Partial<PanelGem> = {}): PanelGem => ({
  name,
  type: 'active',
  skillTypes: { types: ['Spell'], minionTypes: [], cannotBeSupported: false },
  supportRule: null,
  families: [],
  lineage: false,
  supportRequirement: null,
  origins: ['uncut'],
  maxSupportSockets: 5,
  icon: `${name}Icon.dds`,
  itemArt: `${name}Item.dds`,
  socketArt: null,
  ...more,
});

const support = (name: string, family: string, more: Partial<PanelGem> = {}): PanelGem =>
  gem(name, {
    type: 'support',
    skillTypes: null,
    supportRule: { requires: [], excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false },
    families: [{ id: family }],
    supportRequirement: { str: 0, dex: 0, int: 5 },
    maxSupportSockets: 0,
    ...more,
  });

const GEMS: Record<string, PanelGem> = {
  Nova: gem('Ice Nova'),
  Swarm: gem('Swarm', { skillTypes: { types: ['Buff', 'Persistent'], minionTypes: [], cannotBeSupported: false } }),
  Bare: gem('Bare', { icon: null, itemArt: null }),
  Totem: gem('Totem', { type: 'meta' }),
  Tempo: support('Tempo', 'Speed'),
  TempoTwo: support('Tempo II', 'Speed'),
  Zarokh: support('Zarokh', 'Zarokh', { lineage: true, supportRequirement: null, socketArt: { backing: 'ZarokhBacking', item: 'ZarokhItem' } }),
  Artless: support('Artless', 'Artless', { itemArt: null }),
};

let layout: PanelLayout;
let data: SkillPanelSceneData;

beforeAll(async () => {
  layout = await buildSkillPanel({
    resolveSprite: (name) => {
      const [width, height] = SIZES[name.slice(name.lastIndexOf('/') + 1)] ?? [40, 68];

      return Promise.resolve({ path: `${name}.dds`, top: 0, left: 0, width, height });
    },
  });
  data = { layout, gems: GEMS, scaling: { Totem: { grantedSkills: [{ name: null, skillTypes: null, supportRule: { requires: ['Spell'], excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false } }] } }, kalguuranSupportLimits: [{ level: 1, count: 1 }] };
});

const shown = (key: string, supports: (string | null)[] = [], more: Partial<PanelSkill> = {}): PanelSkill => ({ skill: { gem: key, level: 7, supports }, ...more });
const images = (pieces: readonly { image: string }[]) => pieces.map(({ image }) => image.slice(image.lastIndexOf('/') + 1));

describe('buildScene', () => {
  it('gives the window without skills', () => {
    const scene = buildScene(data, []);

    expect(scene).toMatchObject({ width: 40, height: 1266, rows: [], capacity: { counts: null } });
    expect(scene.close.art.normal).toBe(layout.close.image);
  });

  it('puts the rows one under another in the viewport, a collapsed one lower', () => {
    const { rows, contentHeight } = buildScene(data, [shown('Nova'), shown('Nova', [], { collapsed: true }), shown('Nova')]);

    // (67, 258) of the window, its viewport from (50, 233).
    expect(rows.map(({ x, y, height }) => [x, y, height])).toEqual([[17, 25, 190], [17, 245, 80], [17, 355, 190]]);
    expect(contentHeight).toBe(575);
    expect(rows.map((row) => images(row.bands))).toEqual([['SkillPanelExpandGem'], ['SkillPanelExpandDefault'], ['SkillPanelExpandGem']]);
  });

  it('shows the name and the level on an expanded row only, the button that changes it on both', () => {
    const [open, closed] = buildScene(data, [shown('Nova'), shown('Nova', [], { collapsed: true })]).rows;

    expect(open!.name).toEqual({ text: 'Ice Nova', at: { x: 17 + 174, y: 25 + 40 }, align: 'left', width: 270 });
    expect(open!.level).toMatchObject({ label: { text: 'Level:' }, value: { text: '7', align: 'middle' } });
    expect([closed!.name, closed!.level]).toEqual([null, null]);
    expect([open!.toggle.art, closed!.toggle.art]).toEqual([layout.row.toggle.collapse, layout.row.toggle.expand]);
  });

  it("draws the skill's gem in its own socket, or the plate of what gives the skill", () => {
    const from = (source: 'item' | 'passive' | 'weapon') => ({ skill: { gem: 'Nova', level: 1, supports: [], source } });
    const { rows } = buildScene(data, [shown('Nova'), from('item'), from('passive'), from('weapon'), shown('Bare')]);

    expect(rows.map((row) => images(row.socket.pieces))).toEqual([
      ['SkillPanelSocketActiveExpandWhite', 'Ice NovaItem.dds'],
      ['SkillPanelSocketActiveExpandWhite', 'SkillPanelItemIcon'],
      ['SkillPanelSocketActiveExpandWhite', 'SkillPanelAscendancyIcon'],
      ['SkillPanelSocketActiveExpandWhite', 'SkillPanelItemIcon'],
      ['SkillPanelSocketActiveExpandWhite'],
    ]);
    // The ring 98 px and the gem 72 px round (105, 134) of the row.
    expect(rows[0]!.socket).toMatchObject({ x: 17 + 56, y: 25 + 85, width: 98 });
    expect(rows[0]!.socket.pieces[1]).toMatchObject({ x: 17 + 69, y: 25 + 98, width: 72 });
  });

  it('draws a support between the two rings, a lineage one its own art, an empty socket the ring alone', () => {
    const [row] = buildScene(data, [shown('Nova', ['Tempo', 'Zarokh', null, 'Gone', 'Artless', 'Tempo'])]).rows;

    expect(row!.supports.map((socket) => images(socket.pieces))).toEqual([
      ['SkillPanelSocketSupportWhite', 'TempoItem.dds', 'SkillPanelSocketSupportWhiteTop'],
      ['SkillPanelSocketSupportWhite', 'ZarokhBacking', 'ZarokhItem', 'SkillPanelSocketSupportWhiteTop'],
      ['SkillPanelSocketSupportWhite'],
      ['SkillPanelSocketSupportWhite'],
      ['SkillPanelSocketSupportWhite', 'SkillPanelSocketSupportWhiteTop'],
    ]);
    expect(row!.supports.map(({ index, support: key }) => [index, key])).toEqual([[0, 'Tempo'], [1, 'Zarokh'], [2, null], [3, 'Gone'], [4, 'Artless']]);
    expect(row!.supports[1]).toMatchObject({ x: 17 + 361 - 36, y: 25 + 134 - 36, width: 72 });
    // The art 80 px, seen through a hole of 48.
    expect(row!.supports[0]!.pieces[1]).toMatchObject({ width: 80, hole: { x: 17 + 243 - 24, y: 25 + 134 - 24, width: 48, height: 48 } });
  });

  it("says why a support should not be there, by the character's limits where it is given", () => {
    const skills = [shown('Nova', ['Tempo', 'TempoTwo', 'Zarokh']), shown('Nova', ['Zarokh'])];
    const problems = (scene: ReturnType<typeof buildScene>) => scene.rows.map((row) => row.supports.map((socket) => socket.problem));
    const character = { level: 1, attributes: { str: 5, dex: 9, int: 5 } };

    expect(problems(buildScene(data, skills))).toEqual([['category', 'category', null], [null]]);
    expect(problems(buildScene(data, skills, { character }))).toEqual([['category', 'category', 'lineage'], ['lineage']]);
    expect(buildScene(data, skills, { character }).capacity.counts).toMatchObject({ dex: { used: 0, limit: 1 }, int: { used: 2, limit: 1, over: true } });
  });

  it('puts the light round the icon of a skill that is on, the ornate frame of a buff too, and the warning', () => {
    const { rows } = buildScene(data, [shown('Nova', [], { active: true }), shown('Swarm', [], { active: true }), shown('Swarm', [], { warning: true }), shown('constructor', [], { active: true })]);

    expect(rows.map((row) => images(row.icon.pieces))).toEqual([
      ['Ice NovaIcon.dds', 'SkillPanelSkillIconFrame', 'AuraCircle'],
      ['SwarmIcon.dds', 'SkillPanelSkillIconFrame', 'AuraFrame', 'AuraCircle'],
      ['SwarmIcon.dds', 'SkillPanelSkillIconFrame', 'IconExclamationRed'],
      ['SkillPanelSkillIconFrame', 'AuraCircle'],
    ]);
    // A gem the data lacks goes by its key.
    expect(rows[3]!.name?.text).toBe('constructor');
  });

  it("fills the stat box with the skill's text or its minions, the weapon set and the effect button where given", () => {
    const [none, stat, minions] = buildScene(data, [shown('Nova'), shown('Nova', [], { stat: 'text', weaponSet: 2, effect: true }), shown('Nova', [], { minions: 6 })]).rows;

    expect([none!.stat!.text, none!.stat!.weaponSet, none!.stat!.minions, none!.effect]).toEqual([null, null, null, null]);
    expect(stat!.stat!.text).toMatchObject({ text: 'text', align: 'middle' });
    expect(images([stat!.stat!.weaponSet!, ...stat!.effect!.pieces])).toEqual(['InventoryPanelWeaponSwap2Normal', 'SkinRec', 'SkinRecIcon']);
    expect(minions!.stat!.text?.text).toBe('6');
    expect(images([minions!.stat!.minions!.minus, minions!.stat!.minions!.plus])).toEqual(['MinionMinus', 'MinionPlus']);
  });

  it("puts a minion skill's commands between its head and its sockets, none on a collapsed row", () => {
    const commands = [{ name: 'Command: Gas Arrow', icon: 'Gas.dds', stat: '-' }, { name: 'Command: Halt', icon: null }];
    const [row, collapsed] = buildScene(data, [shown('Nova', ['Tempo'], { commands }), shown('Nova', [], { commands, collapsed: true })]).rows;

    expect(images(row!.bands)).toEqual(['SkillPanelExpandDefault', 'SkillPanelCommand1', 'SkillPanelCommand2', 'SkillPanelExpandSockets']);
    expect(row!.bands.map((band) => band.y - 25)).toEqual([0, 80, 148, 216]);
    expect(row!.height).toBe(326);
    expect(row!.commands[0]).toMatchObject({ y: 25 + 80, icon: { image: 'Gas.dds', width: 58 }, name: { text: 'Command: Gas Arrow' }, stat: { x: 17 + 578, width: 180, text: { text: '-' } } });
    expect([row!.commands[1]!.icon, row!.commands[1]!.stat.text]).toEqual([null, null]);
    // The sockets two bands lower.
    expect(row!.supports[0]!.y).toBe(25 + 134 - 36 + 136);
    expect([collapsed!.commands, collapsed!.height]).toEqual([[], 80]);
  });

  it("gives a skill's name and a command's the width before the level, where the game breaks a long one", () => {
    const [row] = buildScene(data, [shown('Nova', [], { commands: [{ name: "Command: Ruzhan's Trap", icon: null }] })]).rows;
    const { name, level } = data.layout.row;

    expect([row!.name!.width, row!.commands[0]!.name.width]).toEqual([level.label.x - name.x - 8, level.label.x - name.x - 8]);
    expect(row!.level!.label).not.toHaveProperty('width');
  });

  it("draws a meta gem's rings, a skill in its socket", () => {
    const [open, closed] = buildScene(data, [shown('Totem', ['Nova', null]), shown('Totem', [], { collapsed: true })]).rows;

    expect(images(open!.socket.pieces)).toEqual(['SkillPanelSocketActiveExpandGold', 'TotemItem.dds']);
    expect(open!.supports.map((socket) => [images(socket.pieces), socket.label, socket.problem])).toEqual([
      [['SkillPanelSocketSupportActiveWhite', 'Ice NovaItem.dds', 'SkillPanelSocketSupportActiveWhiteTop'], 'Ice Nova', null],
      [['SkillPanelSocketSupportActiveWhite'], null, null],
    ]);
    expect(images(closed!.socket.pieces)[0]).toBe('SkillPanelSocketActiveCollapseGold');
    expect([open!.meta, open!.supports.map((socket) => socket.skill)]).toEqual([true, [true, false]]);
    expect(buildScene(data, [shown('Nova', ['Tempo'])]).rows[0]).toMatchObject({ meta: false, supports: [{ skill: false }] });
  });

  it('shows the level corruption changed, as the game does: Arctic Armour 13 with -1 level is 12', () => {
    const [row] = buildScene(data, [{ skill: { gem: 'Nova', level: 13, corrupted: true, levelFromCorruption: -1, supports: [] } }], { character: { level: 1, attributes: { str: 0, dex: 0, int: 0 } } }).rows;

    expect([row!.level?.value.text, row!.level?.changed]).toEqual(['12', true]);
    expect(buildScene(data, [{ skill: { gem: 'Nova', level: 13, supports: [] } }]).rows[0]!.level).toMatchObject({ value: { text: '13' }, changed: false });
  });

  it("shows the level the character's modifiers change, as the game does: Exsanguinate 13 with 3 levels more is 16", () => {
    const level = (skill: object) => buildScene(data, [{ skill: { gem: 'Nova', level: 13, supports: [], ...skill } }]).rows[0]!.level;

    expect(level({ levelFromGlobalModifiers: 3 })).toMatchObject({ value: { text: '16' }, changed: true });
    expect(level({ levelFromGlobalModifiers: 3, levelFromCorruption: -1 })).toMatchObject({ value: { text: '15' }, changed: true });
    expect(level({ levelFromGlobalModifiers: 1, levelFromCorruption: -1 })).toMatchObject({ value: { text: '13' }, changed: false });
  });

  it('shows no level of a skill of one fixed level, as the game on Pinnacle of Power with 3 levels more', () => {
    const fixed = { ...data, gems: { ...data.gems, Pinnacle: { ...data.gems.Nova!, minLevel: 20, maxLevel: 20 }, Nova: { ...data.gems.Nova!, maxLevel: 20 } } };
    const level = (gem: string) => buildScene(fixed, [{ skill: { gem, level: 20, levelFromGlobalModifiers: 3, supports: [] } }]).rows[0]!.level;

    expect(level('Pinnacle')).toBeNull();
    expect(level('Nova')).toMatchObject({ value: { text: '23' } });
  });

  it('shows no level where the app gives none, and marks a support the data lacks', () => {
    const [row] = buildScene(data, [{ skill: { gem: 'Nova', supports: ['Gone'] } }], { character: { level: 1, attributes: { str: 0, dex: 0, int: 0 } } }).rows;

    expect([row!.name?.text, row!.level]).toEqual(['Ice Nova', null]);
    expect([row!.supports[0]!.label, row!.supports[0]!.problem]).toEqual(['Gone', 'unknown']);
  });

  it('gives an empty slot its row, its button and the ring of its socket alone', () => {
    const [open, closed, next] = buildScene(data, [{ skill: null }, { skill: null, collapsed: true }, shown('Nova')]).rows;

    expect([images(open!.bands), images(open!.socket.pieces)]).toEqual([['SkillPanelExpandGem'], ['SkillPanelSocketActiveExpandWhite']]);
    expect(open).toMatchObject({ skill: null, label: null, name: null, level: null, stat: null, effect: null, supports: [], commands: [], carried: [], icon: { pieces: [] } });
    expect([closed!.collapsed, closed!.height, images(closed!.socket.pieces)]).toEqual([true, 80, ['SkillPanelSocketActiveCollapseWhite']]);
    // The next row where it would be after any other.
    expect(next!.y).toBe(25 + 220 + 110);
  });

  it('gives what is on the pointer while a skill or a support is moved: their items, the supports beside the skill', () => {
    const [own, granted, bare] = buildScene(data, [
      shown('Nova', [null, 'Tempo', null, 'Zarokh', 'Artless']),
      { skill: { gem: 'Nova', level: 1, supports: ['Tempo'], source: 'item' } },
      shown('Gone', ['Tempo', 'Gone']),
    ]).rows;

    expect(own!.carried.map(({ image, x, y, width }) => [image, x + width / 2, y + width / 2, width])).toEqual([
      ['Ice NovaItem.dds', 0, 0, 78],
      ['TempoItem.dds', 69, 0, 78],
      ['ZarokhItem.dds', 129, 0, 78],
      // No art of it: the ring of a socket.
      ['Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelSocketSupportWhite', 189, 0, 72],
    ]);
    // An item's skill does not move, its supports do.
    expect([granted!.carried, images(granted!.supports[0]!.carried)]).toEqual([[], ['TempoItem.dds']]);
    expect([images(bare!.carried), images(bare!.supports[1]!.carried)]).toEqual([['SkillPanelSocketActiveExpandWhite', 'TempoItem.dds', 'SkillPanelSocketSupportWhite'], ['SkillPanelSocketSupportWhite']]);
    expect(own!.supports[0]!.carried).toEqual([]);
  });

  it('gives a granted skill its plate to carry where the app lets it move, its supports beside it', () => {
    const rows = buildScene(data, [
      { skill: { gem: 'Nova', level: 1, supports: ['Tempo'], source: 'item' } },
      { skill: { gem: 'Nova', level: 1, supports: [], source: 'passive' } },
      shown('Nova'),
    ], { moveGranted: true }).rows;

    expect(rows.map((row) => images(row.carried))).toEqual([['SkillPanelItemIcon', 'TempoItem.dds'], ['SkillPanelAscendancyIcon'], ['Ice NovaItem.dds']]);
    expect(rows[0]!.carried[0]).toMatchObject({ x: -39, y: -39, width: 78, height: 78 });
    // Its own socket is as ever.
    expect(images(rows[0]!.socket.pieces)).toEqual(['SkillPanelSocketActiveExpandWhite', 'SkillPanelItemIcon']);
  });
});
