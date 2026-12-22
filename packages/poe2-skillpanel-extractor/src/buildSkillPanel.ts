/**
 * The skills window: its art, and where each piece sits. The art's sizes are the sprite index's. No file or table of the
 * game places a piece: every place is measured on the game's window (see {@link MEASURED}).
 */

import type { GgpkImageSource } from '@poe2-toolkit/ggpk';

import type { SkillPanelButton, SkillPanelData, SkillPanelPiece, SkillPanelPoint, SkillPanelSockets } from './types.js';

/** What the build reads: the sprite index alone, no table. */
export type SkillPanelSource = Pick<GgpkImageSource, 'resolveSprite'>;

const UI = 'Art/2DArt/UIImages/';
const PANEL = `${UI}InGame/SkillPanel/SkillPanel`;

/** The sprites, by what they are in the window. */
const ART = {
  // The console's gem crafting window has it too: the one image that matches what the rows lie on, not `SkillGemPanelBG`.
  background: `${UI}InGame/ConsoleNew/GemCrafting/BaseBg`,
  frame: `${PANEL}Frame`,
  titleBar: `${UI}Common/PanelTitleBar`,
  close: `${UI}Common/ButtonCloseNormal`,
  closeHover: `${UI}Common/ButtonCloseHover`,
  closePressed: `${UI}Common/ButtonCloseDown`,
  rowExpanded: `${PANEL}ExpandGem`,
  // Not `SkillPanelCollapseGem`, whose holes the game does not show.
  rowHead: `${PANEL}ExpandDefault`,
  rowSockets: `${PANEL}ExpandSockets`,
  command1: `${PANEL}Command1`,
  command2: `${PANEL}Command2`,
  command3: `${PANEL}Command3`,
  command4: `${PANEL}Command4`,
  collapse: `${UI}Common/ButtonCollapseNormal`,
  collapseHover: `${UI}Common/ButtonCollapseHover`,
  collapsePressed: `${UI}Common/ButtonCollapsePressed`,
  expand: `${UI}Common/ButtonExpandNormal`,
  expandHover: `${UI}Common/ButtonExpandHover`,
  expandPressed: `${UI}Common/ButtonExpandPressed`,
  iconFrame: `${PANEL}SkillIconFrame`,
  active: `${UI}InGame/SkillPanel/AuraCircle`,
  buff: `${UI}InGame/SkillPanel/AuraFrame`,
  warning: `${UI}Common/IconExclamationRed`,
  stat: `${PANEL}AmountBg`,
  arrow: `${UI}Common/FourIconArrowSmall`,
  minus: `${UI}InGame/SkillPanel/MinionMinus`,
  plus: `${UI}InGame/SkillPanel/MinionPlus`,
  weaponSet1: `${UI}InGame/SkillPanel/InventoryPanelWeaponSwap1Normal`,
  weaponSet2: `${UI}InGame/SkillPanel/InventoryPanelWeaponSwap2Normal`,
  weaponSet3: `${UI}InGame/SkillPanel/InventoryPanelWeaponSwap3Normal`,
  effect: `${UI}InGame/SkillPanel/SkillEffectRecommends/SkinRec`,
  effectIcon: `${UI}InGame/SkillPanel/SkillEffectRecommends/SkinRecIcon`,
  crown: `${UI}InGame/SkillPanel/MinionCommandIcon`,
  ringExpanded: `${PANEL}SocketActiveExpandWhite`,
  ringCollapsed: `${PANEL}SocketActiveCollapseWhite`,
  supportRing: `${PANEL}SocketSupportWhite`,
  supportRingTop: `${PANEL}SocketSupportWhiteTop`,
  metaRingExpanded: `${PANEL}SocketActiveExpandGold`,
  metaRingCollapsed: `${PANEL}SocketActiveCollapseGold`,
  metaSupportRing: `${PANEL}SocketSupportActiveWhite`,
  metaSupportRingTop: `${PANEL}SocketSupportActiveWhiteTop`,
  weapons: `${PANEL}ItemIcon`,
  clover: `${PANEL}AscendancyIcon`,
  scrollTrack: `${UI}Common/FourScrollbarTrack`,
  scrollThumb: `${UI}Common/FourScrollbarThumb`,
} as const;

type ArtName = keyof typeof ART;

/**
 * Every place, measured on three screenshots of the game's window at 1440 px (0.9 of the reference), 1.0.0.5.3: each
 * sprite, scaled by 0.9, put where it differs least from the shot, most of them to a pixel. `at` is a piece's top left
 * and `centre` its middle; `row` counts from a row's top left, `command` from its band's. `size` is a piece's drawn size
 * where it is not the sprite's own. The support sockets of an expanded row are the holes of the row's art.
 */
export const MEASURED = {
  height: 1266,
  background: { at: { x: -13, y: 24 } },
  frame: { at: { x: 0, y: 94 } },
  close: { at: { x: 903, y: 72 } },
  title: { x: 485, y: 96 },
  capacity: [{ x: 485, y: 157 }, { x: 485, y: 188 }],
  viewport: { x: 50, y: 233, width: 885, height: 1013 },
  rows: { x: 67, y: 258, gap: 30 },
  // On a screenshot of a skill being moved with two supports: the third to the fifth at the same step.
  carried: { size: 78, supports: [69, 129, 189, 249, 309] },
  scrollbar: { x: 946, y: 339, height: 907 },
  row: {
    toggle: { x: 30, y: 39 },
    icon: { centre: { x: 106, y: 39 }, size: 64 },
    warning: { x: 114, y: 0 },
    name: { x: 174, y: 40 },
    levelLabel: { x: 452, y: 44 },
    levelValue: { x: 546, y: 44 },
    stat: { x: 578, y: 20 },
    statText: { x: 667, y: 39 },
    arrow: { x: 740, y: 39 },
    minus: { x: 638, y: 39 },
    plus: { x: 700, y: 39 },
    weaponSet: { centre: { x: 596, y: 39 }, width: 31 },
    effect: { x: 795, y: 39 },
  },
  command: { icon: { centre: { x: 106, y: 34 }, size: 58, frame: 63 }, crown: { x: 115, y: 5 }, name: { x: 174, y: 34 }, stat: { x: 578, y: 15, width: 180, height: 37 }, statText: { x: 667, y: 34 } },
  expanded: { skill: { x: 105, y: 134 }, gemArt: 72, plate: 78, supports: { x: [243, 361, 479, 598, 716], y: 134 }, supportRing: 72, supportArt: 80, supportHole: 48 },
  collapsed: { skill: { x: 185, y: 38 }, gemArt: 46, plate: 50, supports: { x: [252, 311, 370, 429, 488], y: 39 }, supportRing: 50, supportArt: 55, supportHole: 33 },
} as const;

interface Size {
  width: number;
  height: number;
}

/** The size of every sprite of the window, off the sprite index. */
async function spriteSizes(source: SkillPanelSource): Promise<Record<ArtName, Size>> {
  const names = Object.keys(ART) as ArtName[];
  const refs = await Promise.all(names.map((name) => source.resolveSprite(ART[name])));
  const missing = names.filter((_, index) => refs[index] === null).map((name) => ART[name]);

  if (missing.length > 0) {
    throw new Error(`the skills window's art is not in the patch: ${missing.join(', ')}`);
  }

  return Object.fromEntries(names.map((name, index) => [name, { width: refs[index]!.width, height: refs[index]!.height }])) as Record<ArtName, Size>;
}

/** A box of a size round its middle, on whole pixels. */
function centred(centre: SkillPanelPoint, { width, height }: Size): { x: number; y: number; width: number; height: number } {
  return { x: Math.round(centre.x - width / 2), y: Math.round(centre.y - height / 2), width, height };
}

const button = (normal: ArtName, hover: ArtName, pressed: ArtName): SkillPanelButton => ({ normal: ART[normal], hover: ART[hover], pressed: ART[pressed] });

/** The skills window. */
export async function buildSkillPanel(source: SkillPanelSource): Promise<SkillPanelData> {
  const sizes = await spriteSizes(source);
  const at = (name: ArtName, point: SkillPanelPoint): SkillPanelPiece => ({ image: ART[name], x: point.x, y: point.y, ...sizes[name] });
  const middle = (name: ArtName, centre: SkillPanelPoint, size: Size = sizes[name]): SkillPanelPiece => ({ image: ART[name], ...centred(centre, size) });
  const square = (side: number): Size => ({ width: side, height: side });
  const { row, command } = MEASURED;

  const weaponSet = (name: ArtName): SkillPanelPiece => {
    const { width } = row.weaponSet;

    return middle(name, row.weaponSet.centre, { width, height: Math.round((width * sizes[name].height) / sizes[name].width) });
  };

  const sockets = (state: typeof MEASURED.expanded | typeof MEASURED.collapsed, ring: ArtName, metaRing: ArtName): SkillPanelSockets => ({
    skill: { ...state.skill },
    ring: { image: ART[ring], ...sizes[ring] },
    gemArt: state.gemArt,
    plate: state.plate,
    supports: state.supports.x.map((x) => ({ x, y: state.supports.y })),
    supportRing: { image: ART.supportRing, ...square(state.supportRing) },
    supportRingTop: ART.supportRingTop,
    meta: { ring: ART[metaRing], supportRing: ART.metaSupportRing, supportRingTop: ART.metaSupportRingTop },
    supportArt: state.supportArt,
    supportHole: state.supportHole,
  });

  return {
    width: sizes.titleBar.width,
    height: MEASURED.height,
    background: at('background', MEASURED.background.at),
    frame: at('frame', MEASURED.frame.at),
    titleBar: at('titleBar', { x: 0, y: 0 }),
    close: { ...at('close', MEASURED.close.at), hover: ART.closeHover, pressed: ART.closePressed },
    title: { ...MEASURED.title },
    capacity: MEASURED.capacity.map((line) => ({ ...line })),
    viewport: { ...MEASURED.viewport },
    rows: { ...MEASURED.rows },
    row: {
      width: sizes.rowExpanded.width,
      expanded: { image: ART.rowExpanded, height: sizes.rowExpanded.height },
      collapsed: { image: ART.rowHead, height: sizes.rowHead.height },
      commands: {
        images: [ART.command1, ART.command2, ART.command3, ART.command4],
        height: sizes.command1.height,
        sockets: { image: ART.rowSockets, height: sizes.rowSockets.height },
        // The game was seen with one command, whose band is the first; the others' order is a guess.
        source: 'inferred',
      },
      toggle: {
        ...centred(row.toggle, sizes.collapse),
        collapse: button('collapse', 'collapseHover', 'collapsePressed'),
        expand: button('expand', 'expandHover', 'expandPressed'),
      },
      icon: {
        ...centred(row.icon.centre, square(row.icon.size)),
        frame: middle('iconFrame', row.icon.centre),
        active: middle('active', row.icon.centre),
        buff: middle('buff', row.icon.centre),
        warning: at('warning', row.warning),
      },
      name: { ...row.name },
      level: { label: { ...row.levelLabel }, value: { ...row.levelValue } },
      stat: {
        ...at('stat', row.stat),
        text: { ...row.statText },
        arrow: middle('arrow', row.arrow),
        minus: middle('minus', row.minus),
        plus: middle('plus', row.plus),
        weaponSets: { 1: weaponSet('weaponSet1'), 2: weaponSet('weaponSet2'), 3: weaponSet('weaponSet3') },
      },
      effect: { ...middle('effect', row.effect), icon: middle('effectIcon', row.effect) },
    },
    command: {
      icon: { ...centred(command.icon.centre, square(command.icon.size)), frame: middle('iconFrame', command.icon.centre, square(command.icon.frame)) },
      crown: at('crown', command.crown),
      name: { ...command.name },
      stat: { ...command.stat, text: { ...command.statText } },
    },
    sockets: { expanded: sockets(MEASURED.expanded, 'ringExpanded', 'metaRingExpanded'), collapsed: sockets(MEASURED.collapsed, 'ringCollapsed', 'metaRingCollapsed') },
    granted: { item: ART.weapons, weapon: ART.weapons, passive: ART.clover },
    carried: { size: MEASURED.carried.size, supports: MEASURED.carried.supports.map((x) => ({ x, y: 0 })) },
    scrollbar: { ...MEASURED.scrollbar, width: sizes.scrollTrack.width, track: ART.scrollTrack, thumb: ART.scrollThumb },
    source: 'measured',
    // No screenshot with one yet: its art is taken to be sized as any support's.
    lineage: { source: 'inferred' },
  };
}

/** Every sprite of the window, each once: what {@link buildSkillPanelIcons} decodes. */
export function skillPanelArt(): string[] {
  return [...new Set<string>(Object.values(ART))];
}
