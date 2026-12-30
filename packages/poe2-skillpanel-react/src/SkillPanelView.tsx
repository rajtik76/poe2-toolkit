/**
 * Draws a {@link SkillPanelScene} from `@poe2-toolkit/skillpanel-scene`: the skills window's art, a row a skill, its icon,
 * name and level, its own socket and its support sockets, the rows scrolled under the window's frame. While the
 * pointer or the focus is on a skill, a command or a support, its tooltip shows beside it, drawn by
 * `@poe2-toolkit/tooltip-react`. It lays out nothing: every box is the scene's.
 *
 * Every box is in the scene's reference pixels; the window is drawn `width` wide and every box scaled alike. Restyle from
 * the app's stylesheet: `.poe2-skillpanel` and its `-row`, `-name`, `-level`, `-stat`, `-skill`, `-support`, `-command`,
 * `-toggle`, `-capacity`, `-drop`, `-dragged`, `-refused` and `-tooltip` parts, and the `--poe2-skillpanel-...` colours.
 */

import type { CapacityUse, PanelBox, PanelButton, PanelPiece, SceneCommand, SceneRow, SceneSupportSocket, SceneText, SkillMoveProblem, SkillPanelScene, SocketedSkillProblem, SupportPlace, SupportProblem } from '@poe2-toolkit/skillpanel-scene';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { useHoverTooltip } from '@poe2-toolkit/tooltip-react';
import type { HoverTooltipLook, HoverTooltipProps } from '@poe2-toolkit/tooltip-react';
import { useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';

import { aimsAt, samePlace, useGemDrag } from './useGemDrag.js';
import type { GemDrag, GemMoves, GemPlace } from './useGemDrag.js';

/** What a tooltip is asked for and a click picks: a skill (an empty slot too, for a click), a command of a minion skill, or a support socket, empty too for a click. */
export type SkillPanelTarget =
  | { kind: 'skill'; row: SceneRow }
  | { kind: 'command'; row: SceneRow; command: SceneCommand; index: number }
  | { kind: 'support'; row: SceneRow; socket: SceneSupportSocket };

export interface SkillPanelTooltips extends HoverTooltipLook {
  /**
   * The tooltip of a skill, of a command or of a socketed support (tooltip-core's `buildTooltip`), or null for none.
   * `alt`: Alt is down. `held`: the tooltip is held, by Alt or by its pin.
   */
  tooltip: (target: SkillPanelTarget, state: { held: boolean; alt: boolean }) => Tooltip | null;
}

/** The window's own texts. */
export interface SkillPanelTexts {
  title: string;
  capacity: string;
  str: string;
  dex: string;
  int: string;
  kalguuran: string;
  /** The head of what says why a gem cannot go where it is dragged, over the pointer. */
  warning: string;
  /** Why a support or a skill cannot go there. */
  problems: Readonly<Record<SocketedSkillProblem, string>>;
}

/** The texts as the English client words them. */
export const DEFAULT_TEXTS: SkillPanelTexts = {
  title: 'Skills',
  capacity: 'Support Gem Capacity:',
  str: 'Str',
  dex: 'Dex',
  int: 'Int',
  kalguuran: 'Kal',
  warning: 'Warning:',
  // The game's own words where it has some.
  problems: {
    unknown: 'Unknown gem',
    'not-support': 'Not a Support Gem',
    'no-socket': 'No such socket',
    unsupported: "This support can't be socketed into this skill",
    category: 'You already have 1 support of this category socketed in this skill.',
    lineage: 'Your character already has this Support Gem equipped.',
    kalguuran: 'You have reached the Kalguuran Support Gem Limit',
    'no-slot': 'No such slot',
    empty: 'No skill to move',
    granted: 'A granted Skill cannot be moved',
    taken: 'A Support Gem is socketed there',
  },
};

export interface SkillPanelViewProps {
  scene: SkillPanelScene;
  /** The URL of an image's PNG, given a UIImages sprite name or a DDS path (the extractors name each file `iconFile(reference)`). */
  artUrl: (reference: string) => string;
  /** The window's width on the page, in CSS pixels; the scene's own when unset. */
  width?: number;
  /** Called with a row's place among the skills to expand or collapse it. Without it, the buttons are drawn but do nothing. */
  onToggle?: (index: number) => void;
  /** Called with what a click or Enter picks, and the button it is on: what an app's own menu or picker opens beside. */
  onSelect?: (target: SkillPanelTarget, element: HTMLElement) => void;
  /**
   * Called with the socket a support is dragged from and the one it is let go on, another support in it or not: move it
   * with gem-core's `moveSupport`. With it, supports can be dragged.
   */
  onMoveSupport?: (from: SupportPlace, to: SupportPlace) => void;
  /** Why a support cannot go there, or `null` (gem-core's `moveProblem`): the sockets it can are marked while it is dragged, any other says why not and does not take it. */
  supportMoveProblem?: (from: SupportPlace, to: SupportPlace) => SupportProblem | null;
  /**
   * Called with the slot a skill is dragged from and the one it is let go on, another skill in it or not: change them over
   * with gem-core's `moveSkill`. With it, the character's own skills can be dragged, their supports with them.
   */
  onMoveSkill?: (from: number, to: number) => void;
  /** Why a skill cannot go there, or `null` (gem-core's `skillMoveProblem`). */
  skillMoveProblem?: (from: number, to: number) => SkillMoveProblem | null;
  /**
   * Called with a meta gem's socket and a slot, a skill dragged from one to the other: change them over with gem-core's
   * `swapSocketedSkill`. With it, skills can be dragged into meta gems and out of them.
   */
  onSwapSocketedSkill?: (socket: SupportPlace, slot: number) => void;
  /** Why the two do not change over, or `null` (gem-core's `socketedSkillProblem`). */
  socketedSkillProblem?: (socket: SupportPlace, slot: number) => SocketedSkillProblem | null;
  /** Called with a row's place and one minion more or less. */
  onMinions?: (index: number, change: 1 | -1) => void;
  /** Called by the window's close button. Without it, no button is drawn. */
  onClose?: () => void;
  /** Without it, no tooltips. */
  tooltips?: SkillPanelTooltips;
  /** How big the tooltip is drawn against the page's text: 1 by default. */
  tooltipScale?: number;
  /** What is outlined: a row, or one of its support sockets. */
  highlighted?: { row: number; socket?: number };
  texts?: SkillPanelTexts;
  className?: string;
}

/** A box as absolute CSS, in reference pixels. */
function placed(box: PanelBox): CSSProperties {
  return { position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height };
}

const BARE: CSSProperties = { padding: 0, border: 0, background: 'none' };
/** What can be dragged, by a touch too: the browser does not scroll by it. */
const GRAB: CSSProperties = { cursor: 'grab', touchAction: 'none' };
const GOLD = 'var(--poe2-skillpanel-text, #b9ab8d)';

/** A piece of art where the scene puts it, seen only through its hole where it has one. */
function Piece({ piece, artUrl }: { piece: PanelPiece; artUrl: (reference: string) => string }) {
  const { hole } = piece;
  const clip = hole && { clipPath: `circle(${hole.width / 2}px at ${hole.x - piece.x + hole.width / 2}px ${hole.y - piece.y + hole.height / 2}px)` };

  return <img src={artUrl(piece.image)} alt="" draggable={false} style={{ ...placed(piece), maxWidth: 'none', ...clip, pointerEvents: 'none' }} />;
}

/** A name in the width the scene gives it, a longer one in two lines, as the game has them; in one line without. */
function wrapped({ width }: SceneText): CSSProperties {
  return width === undefined ? {} : { whiteSpace: 'normal', width, lineHeight: 0.9 };
}

/** A text where the scene puts it, at its middle height: from its left end, or round its middle. */
function Text({ text, className, style }: { text: SceneText; className: string; style?: CSSProperties }) {
  return (
    <span
      className={className}
      style={{
        position: 'absolute',
        left: text.at.x,
        top: text.at.y,
        transform: text.align === 'left' ? 'translateY(-50%)' : 'translate(-50%, -50%)',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        color: GOLD,
        ...style,
      }}
    >
      {text.text}
    </span>
  );
}

/** A button of the window, its art by its state. */
function ArtButton({ box, art, artUrl, className, label, onClick }: { box: PanelBox; art: PanelButton; artUrl: (reference: string) => string; className: string; label: string; onClick: (() => void) | undefined }) {
  const [state, setState] = useState<keyof PanelButton>('normal');

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      style={{ ...placed(box), ...BARE }}
      onPointerEnter={() => setState('hover')}
      onPointerLeave={() => setState('normal')}
      onPointerDown={() => setState('pressed')}
      onPointerUp={() => setState('hover')}
      onClick={onClick}
    >
      <img src={artUrl(art[state])} alt="" draggable={false} style={{ width: '100%', height: '100%', maxWidth: 'none' }} />
    </button>
  );
}

/** White art drawn in a colour: a minus or a plus, which the game tints. */
function Tinted({ piece, artUrl, label, onClick }: { piece: PanelPiece; artUrl: (reference: string) => string; label: string; onClick: (() => void) | undefined }) {
  const mask = `url("${artUrl(piece.image)}") center / 100% 100% no-repeat`;

  return (
    <button
      type="button"
      className="poe2-skillpanel-minions"
      aria-label={label}
      disabled={onClick === undefined}
      onClick={onClick}
      style={{ ...placed(piece), ...BARE, backgroundColor: onClick === undefined ? 'var(--poe2-skillpanel-off, #4c4c4c)' : GOLD, mask, WebkitMask: mask }}
    />
  );
}

/** What the pointer or the focus is on, by its place in the scene. */
type Pointed = { row: number; part: 'icon' | 'socket' } | { row: number; support: number } | { row: number; command: number };

/** Why a place refuses, over the gem on the pointer: how wide it may get, and how far from the pointer, in reference pixels. */
const WARNING = { width: 600, gap: 47 };

/** What is pointed at in the scene as it is: none where the scene no longer has it, nor for an empty socket. */
function resolve(scene: SkillPanelScene, pointed: Pointed): { target: SkillPanelTarget; box: PanelBox } | null {
  const row = scene.rows[pointed.row];

  if (row === undefined) {
    return null;
  }

  if ('support' in pointed) {
    const socket = row.supports[pointed.support];

    return socket === undefined || socket.support === null ? null : { target: { kind: 'support', row, socket }, box: socket };
  }

  if ('command' in pointed) {
    const command = row.commands[pointed.command];

    return command === undefined ? null : { target: { kind: 'command', row, command, index: pointed.command }, box: command.frame };
  }

  return row.skill === null ? null : { target: { kind: 'skill', row }, box: row[pointed.part] };
}

/** "Str (4/4)", the numbers red where there are more supports than the attribute allows. */
function Capacity({ name, use }: { name: string; use: CapacityUse }) {
  return (
    <>
      <span style={{ color: 'var(--poe2-skillpanel-title, #e8dcc0)' }}>{name}</span>{' '}
      <span style={{ color: use.over ? 'var(--poe2-skillpanel-over, #d20000)' : 'var(--poe2-skillpanel-dim, #7d7464)' }}>{`(${use.used}/${use.limit})`}</span>
    </>
  );
}

/** The mark of a place a dragged gem may go to: a socket ringed, a skill's lit up as the game does, more so under the pointer. */
function DropMark({ box, over, skill }: { box: PanelBox; over: boolean; skill: boolean }) {
  const shadow = skill
    ? `var(--poe2-skillpanel-drop-skill${over ? '-over, 0 0 24px 8px #ffd98a' : ', 0 0 14px 3px rgb(255 217 138 / 60%)'})`
    : over
      ? 'var(--poe2-skillpanel-drop-over, 0 0 0 4px #7fd06a)'
      : 'var(--poe2-skillpanel-drop, 0 0 0 3px rgb(127 208 106 / 45%))';

  return <span className="poe2-skillpanel-drop" data-over={over || undefined} style={{ ...placed(box), borderRadius: '50%', pointerEvents: 'none', boxShadow: shadow }} />;
}

function Row({
  row,
  artUrl,
  hover,
  onToggle,
  onSelect,
  onMinions,
  highlighted,
  drag,
  moves,
  aims,
  accepts,
}: Pick<SkillPanelViewProps, 'artUrl' | 'onToggle' | 'onSelect' | 'onMinions' | 'highlighted'> & {
  row: SceneRow;
  hover: (pointed: Pointed) => HoverTooltipProps;
  drag: GemDrag;
  moves: GemMoves;
  /** Whether what is dragged is aimed at that place at all. */
  aims: (from: GemPlace, to: GemPlace) => boolean;
  /** Whether what is dragged may go there. */
  accepts: (from: GemPlace, to: GemPlace) => boolean;
}) {
  const { index, stat } = row;
  const name = row.label ?? `slot ${index + 1}`;
  const pick = (target: SkillPanelTarget) => (event: MouseEvent<HTMLElement>) => {
    if (!drag.endsDrag()) {
      onSelect?.(target, event.currentTarget);
    }
  };
  const { dragged } = drag;
  /** The mark of a place while a gem is dragged that may go there. */
  const mark = (to: GemPlace, box: PanelBox) => {
    if (dragged === null || !aims(dragged.from, to) || !accepts(dragged.from, to)) {
      return null;
    }

    return <DropMark box={box} over={dragged.over !== null && samePlace(dragged.over, to)} skill={to.index === undefined} />;
  };
  const away = dragged !== null && samePlace(dragged.from, { skill: index });
  const skillMoves = (moves.skills || moves.socketed) && row.carried.length > 0;
  const socketMoves = (socket: SceneSupportSocket) => socket.support !== null && (moves.supports || (moves.socketed && socket.skill));
  const outlined = highlighted?.row === index ? (highlighted.socket === undefined ? row : (row.supports[highlighted.socket] ?? null)) : null;

  return (
    <div className="poe2-skillpanel-row" data-row={index}>
      {row.bands.map((band, at) => <Piece key={at} piece={band} artUrl={artUrl} />)}
      <ArtButton
        box={row.toggle}
        art={row.toggle.art}
        artUrl={artUrl}
        className="poe2-skillpanel-toggle"
        label={`${row.collapsed ? 'Expand' : 'Collapse'} ${name}`}
        onClick={onToggle && (() => onToggle(index))}
      />
      {row.icon.pieces.map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
      {row.skill !== null && (
        <button type="button" className="poe2-skillpanel-skill" aria-label={name} style={{ ...placed(row.icon), ...BARE }} {...hover({ row: index, part: 'icon' })} onClick={pick({ kind: 'skill', row })} />
      )}
      {row.name !== null && <Text text={row.name} className="poe2-skillpanel-name" style={wrapped(row.name)} />}
      {row.level !== null && (
        <>
          <Text text={row.level.label} className="poe2-skillpanel-level" style={{ color: 'var(--poe2-skillpanel-label, #7b6750)' }} />
          <Text text={row.level.value} className="poe2-skillpanel-level" style={row.level.changed ? { color: 'var(--poe2-skillpanel-level-changed, #8888ff)' } : {}} />
        </>
      )}
      {stat !== null && (
        <>
          <Piece piece={stat} artUrl={artUrl} />
          {stat.weaponSet !== null && <Piece piece={stat.weaponSet} artUrl={artUrl} />}
          <Piece piece={stat.arrow} artUrl={artUrl} />
          {stat.text !== null && <Text text={stat.text} className="poe2-skillpanel-stat" />}
          {stat.minions !== null && (
            <>
              <Tinted piece={stat.minions.minus} artUrl={artUrl} label={`One ${name} less`} onClick={onMinions && (() => onMinions(index, -1))} />
              <Tinted piece={stat.minions.plus} artUrl={artUrl} label={`One ${name} more`} onClick={onMinions && (() => onMinions(index, 1))} />
            </>
          )}
        </>
      )}
      {row.effect?.pieces.map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
      {row.commands.map((command, at) => (
        <div key={at} className="poe2-skillpanel-command">
          {command.icon !== null && <Piece piece={command.icon} artUrl={artUrl} />}
          <Piece piece={command.frame} artUrl={artUrl} />
          <Piece piece={command.crown} artUrl={artUrl} />
          <Text text={command.name} className="poe2-skillpanel-name" style={wrapped(command.name)} />
          <span style={{ ...placed(command.stat), boxSizing: 'border-box', background: '#0b0a09', border: '1px solid var(--poe2-skillpanel-border, #6b5a34)', pointerEvents: 'none' }} />
          {command.stat.text !== null && <Text text={command.stat.text} className="poe2-skillpanel-stat" />}
          <button
            type="button"
            className="poe2-skillpanel-skill"
            aria-label={command.name.text}
            style={{ ...placed(command.frame), ...BARE }}
            {...hover({ row: index, command: at })}
            onClick={pick({ kind: 'command', row, command, index: at })}
          />
        </div>
      ))}
      {/* A skill being dragged is out of its slot: the ring alone, and the rings of its supports. */}
      {(away ? row.socket.pieces.slice(0, 1) : row.socket.pieces).map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
      {mark({ skill: index }, row.socket)}
      {(row.skill !== null || onSelect !== undefined) && (
        <button
          type="button"
          className="poe2-skillpanel-socket"
          aria-label={row.skill === null ? `Empty skill slot ${index + 1}` : `${name}, socketed`}
          tabIndex={row.skill === null ? 0 : -1}
          style={{ ...placed(row.socket), ...BARE, borderRadius: '50%', ...(skillMoves && GRAB) }}
          {...hover({ row: index, part: 'socket' })}
          {...(skillMoves && { onPointerDown: drag.start({ skill: index }) })}
          onClick={pick({ kind: 'skill', row })}
        />
      )}
      {row.supports.map((socket) => (
        <div key={socket.index} data-problem={socket.problem ?? undefined}>
          {/* A support being dragged is out of its socket: the ring alone. */}
          {(away || (dragged !== null && samePlace(dragged.from, { skill: index, index: socket.index })) ? socket.pieces.slice(0, 1) : socket.pieces).map((piece, at) => (
            <Piece key={at} piece={piece} artUrl={artUrl} />
          ))}
          {mark({ skill: index, index: socket.index }, socket)}
          {(socket.support !== null || onSelect !== undefined) && (
            <button
              type="button"
              className="poe2-skillpanel-support"
              aria-label={socket.label ?? `Empty support socket ${socket.index + 1} of ${name}`}
              style={{ ...placed(socket), ...BARE, borderRadius: '50%', ...(socketMoves(socket) && GRAB), ...(socket.problem !== null && { boxShadow: 'var(--poe2-skillpanel-problem, inset 0 0 0 4px #d20000)' }) }}
              {...hover({ row: index, support: socket.index })}
              {...(socketMoves(socket) && { onPointerDown: drag.start({ skill: index, index: socket.index }) })}
              onClick={pick({ kind: 'support', row, socket })}
            />
          )}
        </div>
      ))}
      {outlined !== null && (
        <span
          className="poe2-skillpanel-highlight"
          style={{ ...placed(outlined), boxSizing: 'border-box', pointerEvents: 'none', boxShadow: 'var(--poe2-skillpanel-highlight, inset 0 0 0 3px #e7b478)', ...(outlined !== row && { borderRadius: '50%' }) }}
        />
      )}
    </div>
  );
}

export function SkillPanelView({ scene, artUrl, width = scene.width, onToggle, onSelect, onMoveSupport, supportMoveProblem, onMoveSkill, skillMoveProblem, onSwapSocketedSkill, socketedSkillProblem, onMinions, onClose, tooltips, tooltipScale = 1, highlighted, texts = DEFAULT_TEXTS, className }: SkillPanelViewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  // How far the rows are scrolled, in reference pixels: the scrolled element is inside what is scaled.
  const [scroll, setScroll] = useState(0);
  const scale = width / scene.width;
  const { viewport, scrollbar, capacity } = scene;
  const moves: GemMoves = { supports: onMoveSupport !== undefined, skills: onMoveSkill !== undefined, socketed: onSwapSocketedSkill !== undefined };
  /** Asks by what the two places are: two sockets, two slots, or a socket and a slot, whichever the gem is dragged from. */
  const byKind = <R,>(from: GemPlace, to: GemPlace, sockets: ((from: SupportPlace, to: SupportPlace) => R) | undefined, slots: ((from: number, to: number) => R) | undefined, both: ((socket: SupportPlace, slot: number) => R) | undefined): R | undefined => {
    if (from.index === undefined) {
      return to.index === undefined ? slots?.(from.skill, to.skill) : both?.(to as SupportPlace, from.skill);
    }

    return to.index === undefined ? both?.(from as SupportPlace, to.skill) : sockets?.(from as SupportPlace, to as SupportPlace);
  };
  /** Why what is dragged from one place cannot go to another. */
  const problemOf = (from: GemPlace, to: GemPlace): SocketedSkillProblem | null =>
    byKind<SocketedSkillProblem | null>(from, to, supportMoveProblem, skillMoveProblem, socketedSkillProblem) ?? null;
  const accepts = (from: GemPlace, to: GemPlace): boolean => problemOf(from, to) === null;
  const drag = useGemDrag({
    scene,
    moves,
    rootRef,
    scale,
    scroll,
    accepts,
    onDrop: (from, to) => byKind(from, to, onMoveSupport, onMoveSkill, onSwapSocketedSkill),
  });
  const { dragged } = drag;
  const row = dragged === null ? undefined : scene.rows[dragged.from.skill];
  // What the pointer carries, and why the place under it does not take it.
  const carried = (dragged?.from.index === undefined ? row?.carried : row?.supports[dragged.from.index]?.carried) ?? [];
  const refused = dragged === null || dragged.over === null ? null : problemOf(dragged.from, dragged.over);
  const { hover, popup } = useHoverTooltip<Pointed>({
    rootRef,
    width,
    // None in the way of a gem being dragged.
    look: dragged === null ? tooltips : undefined,
    // Looked up in the scene as it is now: a scene built anew shows its own.
    tooltip: (pointed, state) => {
      const found = resolve(scene, pointed);

      return found === null ? null : tooltips!.tooltip(found.target, state);
    },
    anchor: (pointed) => {
      // There is a tooltip, so there is what it is about.
      const { box } = resolve(scene, pointed)!;

      return { left: (viewport.x + box.x) * scale, top: (viewport.y + box.y - scroll) * scale, width: box.width * scale, height: box.height * scale };
    },
    scale: tooltipScale,
    className: 'poe2-skillpanel-tooltip',
  });
  const text = (value: ReactNode, at: { x: number; y: number }, part: string, style: CSSProperties): ReactNode => (
    <div className={`poe2-skillpanel-${part}`} style={{ position: 'absolute', left: at.x, top: at.y, transform: 'translate(-50%, -50%)', whiteSpace: 'nowrap', ...style }}>
      {value}
    </div>
  );
  // The thumb takes of its track what the viewport shows of the rows.
  const shown = Math.min(1, viewport.height / scene.contentHeight);
  const { counts, lines } = capacity;

  return (
    <div ref={rootRef} className={['poe2-skillpanel', className].filter(Boolean).join(' ')} style={{ position: 'relative', width, height: scene.height * scale, ...(dragged !== null && { cursor: 'grabbing', userSelect: 'none' }) }}>
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: scene.width, height: scene.height, transform: `scale(${scale})`, transformOrigin: '0 0', fontSize: 'var(--poe2-skillpanel-font-size, 26px)' }}>
          <Piece piece={scene.background} artUrl={artUrl} />
          <div className="poe2-skillpanel-rows" style={{ ...placed(viewport), overflowX: 'hidden', overflowY: 'auto', scrollbarWidth: 'none' }} onScroll={(event) => setScroll(event.currentTarget.scrollTop)}>
            <div style={{ position: 'relative', height: scene.contentHeight }}>
              {scene.rows.map((row) => (
                <Row
                  key={row.index}
                  row={row}
                  artUrl={artUrl}
                  hover={hover}
                  drag={drag}
                  moves={moves}
                  aims={(from, to) => aimsAt(scene, moves, from, to)}
                  accepts={accepts}
                  {...(onToggle !== undefined && { onToggle })}
                  {...(onSelect !== undefined && { onSelect })}
                  {...(onMinions !== undefined && { onMinions })}
                  {...(highlighted !== undefined && { highlighted })}
                />
              ))}
            </div>
          </div>
          <Piece piece={scene.frame} artUrl={artUrl} />
          {shown < 1 && (
            <div className="poe2-skillpanel-scrollbar" style={{ ...placed(scrollbar), pointerEvents: 'none', borderImage: `url("${artUrl(scrollbar.track)}") 12 0 fill / 12px 0 stretch` }}>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  width: '100%',
                  top: `${(scroll / scene.contentHeight) * 100}%`,
                  height: `${shown * 100}%`,
                  borderImage: `url("${artUrl(scrollbar.thumb)}") 12 0 fill / 12px 0 stretch`,
                }}
              />
            </div>
          )}
          <Piece piece={scene.titleBar} artUrl={artUrl} />
          {text(texts.title, scene.title, 'title', { color: 'var(--poe2-skillpanel-ink, #1d1408)', fontSize: '1.25em' })}
          {counts !== null && (
            <>
              {text(texts.capacity, lines[0]!, 'capacity', { color: GOLD })}
              {text(
                <>
                  <Capacity name={texts.str} use={counts.str} />, <Capacity name={texts.dex} use={counts.dex} />, <Capacity name={texts.int} use={counts.int} />
                  {counts.kalguuran.used > 0 && <>, <Capacity name={texts.kalguuran} use={counts.kalguuran} /></>}
                </>,
                lines[1]!,
                'capacity',
                {},
              )}
            </>
          )}
          {onClose !== undefined && <ArtButton box={scene.close} art={scene.close.art} artUrl={artUrl} className="poe2-skillpanel-close" label="Close" onClick={onClose} />}
          {dragged !== null && carried.length > 0 && (
            <div className="poe2-skillpanel-dragged" style={{ position: 'absolute', left: dragged.at.x, top: dragged.at.y, pointerEvents: 'none' }}>
              {carried.map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
            </div>
          )}
          {dragged !== null && refused !== null && (
            // Never past the window's sides, which cut it. A place is under the title bar, so there is room over it.
            <div
              className="poe2-skillpanel-refused"
              style={{
                position: 'absolute',
                left: Math.max(0, Math.min(dragged.at.x - WARNING.width / 2, scene.width - WARNING.width)),
                bottom: scene.height - dragged.at.y + WARNING.gap,
                width: WARNING.width,
                textAlign: 'center',
                pointerEvents: 'none',
              }}
            >
              <div style={{ display: 'inline-block', padding: '2px 8px 6px', textAlign: 'left', lineHeight: 1, color: 'var(--poe2-skillpanel-refused, #bdbdbd)', background: 'rgb(0 0 0 / 93%)' }}>
                <div style={{ color: 'var(--poe2-skillpanel-warning, #cc5c5c)' }}>{texts.warning}</div>
                {`- ${texts.problems[refused]}`}
              </div>
            </div>
          )}
        </div>
      </div>
      {popup}
    </div>
  );
}
