/**
 * The skills window as a scene: skillpanel-extractor's window with a character's skills in it, a row a skill, expanded or
 * collapsed, each with its icon, name and level, its own socket and its support sockets, and what is drawn in them.
 */

import { characterSupportProblem, fixedLevel, supportCapacity, supportProblem } from '@poe2-toolkit/gem-core';
import type { SkillInstance, SkillSlot } from '@poe2-toolkit/gem-core';

import type {
  PanelBox,
  PanelGem,
  PanelLayoutSockets,
  PanelPiece,
  PanelPoint,
  PanelSkill,
  PanelSlot,
  SceneCommand,
  SceneOptions,
  SceneRow,
  SceneStat,
  SceneSupportSocket,
  SceneText,
  SkillPanelScene,
  SkillPanelSceneData,
} from './types.js';

/** The entry of a key, own keys only: a key such as `constructor` must not find the prototype. */
function gemOf(data: SkillPanelSceneData, key: string): PanelGem | undefined {
  return Object.hasOwn(data.gems, key) ? data.gems[key] : undefined;
}

/** A box, or a piece, moved from its row's (or band's) top left to the content's. */
function moved<T extends PanelPoint>(box: T, origin: PanelPoint): T {
  return { ...box, x: origin.x + box.x, y: origin.y + box.y };
}

/** A piece of a size round a middle. */
function centred(image: string, centre: PanelPoint, width: number, height = width): PanelPiece {
  return { image, x: centre.x - width / 2, y: centre.y - height / 2, width, height };
}

const boxOf = ({ x, y, width, height }: PanelBox): PanelBox => ({ x, y, width, height });

const label = (text: string, at: PanelPoint, origin: PanelPoint, align: SceneText['align']): SceneText => ({ text, at: moved({ x: at.x, y: at.y }, origin), align });

/** What a support shows in its socket: its item, or a lineage support its own art, the backing first. */
function supportArt(gem: PanelGem, centre: PanelPoint, { supportArt: size, supportHole }: PanelLayoutSockets): PanelPiece[] {
  const images = gem.socketArt === null ? [gem.itemArt] : [gem.socketArt.backing, gem.socketArt.item];

  return images.flatMap((image) => (image === null ? [] : [{ ...centred(image, centre, size), hole: boxOf(centred(image, centre, supportHole)) }]));
}

/** A gem on the pointer: its item, as in the inventory, or the ring of its socket where there is no art of it. */
function carriedGem(data: SkillPanelSceneData, key: string, centre: PanelPoint, ring: PanelLayoutSockets['ring']): PanelPiece {
  const image = gemOf(data, key)?.itemArt ?? null;

  return image === null ? centred(ring.image, centre, ring.width, ring.height) : centred(image, centre, data.layout.carried.size);
}

/** A skill on the pointer, one that is no gem as the plate its socket shows, its supports beside it with no room left between them. */
function carriedSkill(data: SkillPanelSceneData, skill: SkillInstance, sockets: PanelLayoutSockets, { moveGranted = false }: SceneOptions): PanelPiece[] {
  if (skill.source !== undefined && !moveGranted) {
    return [];
  }

  const supports = skill.supports.filter((support) => support !== null).slice(0, data.layout.carried.supports.length);

  return [
    skill.source === undefined ? carriedGem(data, skill.gem, { x: 0, y: 0 }, sockets.ring) : centred(data.layout.granted[skill.source], { x: 0, y: 0 }, data.layout.carried.size),
    ...supports.map((support, at) => carriedGem(data, support, data.layout.carried.supports[at]!, sockets.supportRing)),
  ];
}

/** Why the support in a socket should not be there. */
function problemOf(data: SkillPanelSceneData, skills: readonly SkillSlot[], at: number, index: number, support: string, options: SceneOptions) {
  // The socket is a skill's.
  return options.character === undefined
    ? supportProblem(data, skills[at]!, index, support)
    : characterSupportProblem(data, options.character, skills, at, index, support);
}

/** The sockets of a skill's row: a meta gem has rings of its own. */
function socketsOf(data: SkillPanelSceneData, skill: SkillInstance, collapsed: boolean): PanelLayoutSockets {
  const sockets = data.layout.sockets[collapsed ? 'collapsed' : 'expanded'];
  const { ring, supportRing, supportRingTop } = sockets.meta;

  return gemOf(data, skill.gem)?.type === 'meta'
    ? { ...sockets, ring: { ...sockets.ring, image: ring }, supportRing: { ...sockets.supportRing, image: supportRing }, supportRingTop }
    : sockets;
}

/** The skill's own socket: its gem, or the plate of what gives the skill. */
function ownSocket(data: SkillPanelSceneData, skill: SkillInstance, sockets: PanelLayoutSockets, origin: PanelPoint): SceneRow['socket'] {
  const centre = moved(sockets.skill, origin);
  const ring = centred(sockets.ring.image, centre, sockets.ring.width, sockets.ring.height);
  const art = gemOf(data, skill.gem)?.itemArt ?? null;
  const inside =
    skill.source !== undefined
      ? [centred(data.layout.granted[skill.source], centre, sockets.plate)]
      : art === null
        ? []
        : [centred(art, centre, sockets.gemArt)];

  return { ...boxOf(ring), pieces: [ring, ...inside] };
}

function supportSockets(
  data: SkillPanelSceneData,
  skills: readonly SkillSlot[],
  at: number,
  sockets: PanelLayoutSockets,
  origin: PanelPoint,
  options: SceneOptions,
): SceneSupportSocket[] {
  const { supportRing } = sockets;

  // The art has as many holes as a gem has sockets at most: one past them has no place.
  return skills[at]!.supports.slice(0, sockets.supports.length).map((support, index) => {
    const centre = moved(sockets.supports[index]!, origin);
    const ring = centred(supportRing.image, centre, supportRing.width, supportRing.height);
    const gem = support === null ? undefined : gemOf(data, support);
    const inside = gem === undefined ? [] : [...supportArt(gem, centre, sockets), { ...ring, image: sockets.supportRingTop }];

    return {
      ...boxOf(ring),
      index,
      support,
      skill: gem?.type === 'active',
      label: support === null ? null : (gem?.name ?? support),
      pieces: [ring, ...inside],
      carried: support === null ? [] : [carriedGem(data, support, { x: 0, y: 0 }, supportRing)],
      problem: support === null ? null : problemOf(data, skills, at, index, support, options),
    };
  });
}

/** The box at the row's end. */
function statOf(data: SkillPanelSceneData, { stat, minions, weaponSet }: PanelSkill, origin: PanelPoint): SceneStat {
  const { stat: box } = data.layout.row;
  const text = minions === undefined ? stat : String(minions);

  return {
    image: box.image,
    ...moved(boxOf(box), origin),
    text: text === undefined ? null : label(text, box.text, origin, 'middle'),
    arrow: moved(box.arrow, origin),
    weaponSet: weaponSet === undefined ? null : moved(box.weaponSets[weaponSet], origin),
    minions: minions === undefined ? null : { minus: moved(box.minus, origin), plus: moved(box.plus, origin) },
  };
}

/** The icon and what goes over it: the frame, the light of a skill that is on, a buff's ornate frame, the warning. */
function iconOf(data: SkillPanelSceneData, { skill, active, warning }: PanelSkill, origin: PanelPoint): SceneRow['icon'] {
  const { icon } = data.layout.row;
  const gem = gemOf(data, skill.gem);
  const box = moved(boxOf(icon), origin);
  const pieces = [
    ...(gem?.icon ? [{ image: gem.icon, ...box }] : []),
    moved(icon.frame, origin),
    ...(active === true && gem?.skillTypes?.types.includes('Buff') ? [moved(icon.buff, origin)] : []),
    ...(active === true ? [moved(icon.active, origin)] : []),
    ...(warning === true ? [moved(icon.warning, origin)] : []),
  ];

  return { ...box, pieces };
}

/** The free space between a name and the place of the level. */
const NAME_GAP = 8;

/**
 * A name in the column before the level, a command's too, though its band has none: the game breaks "Command: Ruzhan's
 * Trap" there (a screenshot of 1.0.1.2.2, which puts the column's width between 242 and 294).
 */
function nameLabel(data: SkillPanelSceneData, text: string, at: PanelPoint, origin: PanelPoint): SceneText {
  const { name, level } = data.layout.row;

  return { ...label(text, at, origin, 'left'), width: level.label.x - name.x - NAME_GAP };
}

/** A command's band, under the row's head. */
function commandOf(data: SkillPanelSceneData, command: NonNullable<PanelSkill['commands']>[number], band: PanelPiece): SceneCommand {
  const { command: layout } = data.layout;

  return {
    ...boxOf(band),
    icon: command.icon === null ? null : { image: command.icon, ...moved(boxOf(layout.icon), band) },
    frame: moved(layout.icon.frame, band),
    crown: moved(layout.crown, band),
    name: nameLabel(data, command.name, layout.name, band),
    stat: { ...moved(boxOf(layout.stat), band), text: command.stat === undefined ? null : label(command.stat, layout.stat.text, band, 'middle') },
  };
}

/** The row's art, its bands down one under another: one piece, or a head, a band a command and the sockets' band. */
function bandsOf(data: SkillPanelSceneData, collapsed: boolean, commands: number, origin: PanelPoint): PanelPiece[] {
  const { row } = data.layout;
  const { images, height, sockets } = row.commands;
  const arts = collapsed
    ? [row.collapsed]
    : commands === 0
      ? [row.expanded]
      : [row.collapsed, ...Array.from({ length: commands }, (_, index) => ({ image: images[index % images.length]!, height })), sockets];
  let y = origin.y;

  return arts.map((art) => {
    const band = { image: art.image, x: origin.x, y, width: row.width, height: art.height };

    y += art.height;

    return band;
  });
}

/** What every row has, a skill in it or none: its art, its button and the ring of its socket. */
function slotOf(data: SkillPanelSceneData, index: number, collapsed: boolean, commands: number, origin: PanelPoint): Pick<SceneRow, 'index' | 'collapsed' | 'bands' | 'toggle' | keyof PanelBox> {
  const { row } = data.layout;
  const bands = bandsOf(data, collapsed, commands, origin);
  const last = bands.at(-1)!;

  return {
    index,
    collapsed,
    x: origin.x,
    y: origin.y,
    width: row.width,
    height: last.y + last.height - origin.y,
    bands,
    toggle: { ...moved(boxOf(row.toggle), origin), art: collapsed ? row.toggle.expand : row.toggle.collapse },
  };
}

function emptyRow(data: SkillPanelSceneData, index: number, collapsed: boolean, origin: PanelPoint): SceneRow {
  const { skill: centre, ring: art } = data.layout.sockets[collapsed ? 'collapsed' : 'expanded'];
  const ring = centred(art.image, moved(centre, origin), art.width, art.height);

  return {
    ...slotOf(data, index, collapsed, 0, origin),
    skill: null,
    meta: false,
    label: null,
    icon: { ...moved(boxOf(data.layout.row.icon), origin), pieces: [] },
    name: null,
    level: null,
    stat: null,
    effect: null,
    socket: { ...boxOf(ring), pieces: [ring] },
    carried: [],
    supports: [],
    commands: [],
  };
}

/** The level the skill works at: its own, and what corruption and the character's modifiers change of it. `null` where the app gives none, and for a skill of one fixed level (Pinnacle of Power), as in the game. */
function levelOf(data: SkillPanelSceneData, { gem, level, levelFromCorruption = 0, levelFromGlobalModifiers = 0 }: SkillInstance, origin: PanelPoint): SceneRow['level'] {
  if (level === undefined || fixedLevel(gemOf(data, gem) ?? {}) !== undefined) {
    return null;
  }

  const places = data.layout.row.level;
  const change = levelFromCorruption + levelFromGlobalModifiers;

  return {
    label: label('Level:', places.label, origin, 'left'),
    value: label(String(level + change), places.value, origin, 'middle'),
    changed: change !== 0,
  };
}

function skillRow(data: SkillPanelSceneData, panelSkill: PanelSkill, skills: readonly SkillSlot[], index: number, origin: PanelPoint, options: SceneOptions): SceneRow {
  const { row } = data.layout;
  const { skill } = panelSkill;
  const collapsed = panelSkill.collapsed === true;
  const commands = collapsed ? [] : (panelSkill.commands ?? []);
  const slot = slotOf(data, index, collapsed, commands.length, origin);
  // The sockets' places count from the top of a row without commands: the commands move them down.
  const socketOrigin = { x: origin.x, y: origin.y + commands.length * row.commands.height };
  const sockets = socketsOf(data, skill, collapsed);
  const name = gemOf(data, skill.gem)?.name ?? skill.gem;

  return {
    ...slot,
    skill,
    meta: gemOf(data, skill.gem)?.type === 'meta',
    label: name,
    icon: iconOf(data, panelSkill, origin),
    name: collapsed ? null : nameLabel(data, name, row.name, origin),
    level: collapsed ? null : levelOf(data, skill, origin),
    stat: statOf(data, panelSkill, origin),
    effect:
      panelSkill.effect === true
        ? { pieces: [{ image: row.effect.image, ...moved(boxOf(row.effect), origin) }, moved(row.effect.icon, origin)] }
        : null,
    socket: ownSocket(data, skill, sockets, socketOrigin),
    carried: carriedSkill(data, skill, sockets, options),
    supports: supportSockets(data, skills, index, sockets, socketOrigin, options),
    commands: commands.map((command, at) => commandOf(data, command, slot.bands[at + 1]!)),
  };
}

/**
 * The skills window with the character's skills in it, a row each in the order given, a slot
 * without one a row with nothing in it. The rows are the scrolled content's:
 * draw them at `viewport`, moved up by the scroll and cut at its edges, then the frame and the title bar over them.
 */
export function buildScene(data: SkillPanelSceneData, shown: readonly PanelSlot[], options: SceneOptions = {}): SkillPanelScene {
  const { layout } = data;
  const skills = shown.map(({ skill }) => skill);
  const x = layout.rows.x - layout.viewport.x;
  const rows: SceneRow[] = [];
  let y = layout.rows.y - layout.viewport.y;

  shown.forEach((slot, index) => {
    const origin = { x, y };
    const row = slot.skill === null ? emptyRow(data, index, slot.collapsed === true, origin) : skillRow(data, slot, skills, index, origin, options);

    rows.push(row);
    y += row.height + layout.rows.gap;
  });

  const { hover, pressed, image: normal } = layout.close;

  return {
    width: layout.width,
    height: layout.height,
    background: layout.background,
    frame: layout.frame,
    titleBar: layout.titleBar,
    close: { ...boxOf(layout.close), art: { normal, hover, pressed } },
    title: layout.title,
    capacity: { lines: layout.capacity, counts: options.character === undefined ? null : supportCapacity(data, options.character, skills) },
    viewport: layout.viewport,
    contentHeight: y,
    rows,
    scrollbar: layout.scrollbar,
  };
}
