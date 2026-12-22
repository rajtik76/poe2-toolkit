/**
 * Draws a {@link SkillPanelScene} from `@poe2-toolkit/skillpanel-scene`: the skills window's art, a row a skill, its icon,
 * name, level and stat, its own socket and its support sockets, the rows scrolled under the window's frame. While the
 * pointer or the focus is on a skill, a command or a support, its tooltip shows beside it, drawn by
 * `@poe2-toolkit/tooltip-react`. It lays out nothing: every box is the scene's.
 *
 * Every box is in the scene's reference pixels; the window is drawn `width` wide and every box scaled alike. Restyle from
 * the app's stylesheet: `.poe2-skillpanel` and its `-row`, `-name`, `-level`, `-stat`, `-skill`, `-support`, `-command`,
 * `-toggle`, `-capacity`, `-drop`, `-dragged` and `-tooltip` parts, and the `--poe2-skillpanel-...` colours.
 */

import type { CapacityUse, PanelBox, PanelButton, PanelPiece, SceneCommand, SceneRow, SceneSupportSocket, SceneText, SkillPanelScene, SupportPlace } from '@poe2-toolkit/skillpanel-scene';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { useHoverTooltip } from '@poe2-toolkit/tooltip-react';
import type { HoverTooltipLook, HoverTooltipProps } from '@poe2-toolkit/tooltip-react';
import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { useSupportDrag } from './useSupportDrag.js';
import type { SupportDrag } from './useSupportDrag.js';

/** What a tooltip is asked for and a click picks: a skill, a command of a minion skill, or a support socket, empty too for a click. */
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
}

/** The texts as the English client words them. */
export const DEFAULT_TEXTS: SkillPanelTexts = { title: 'Skills', capacity: 'Support Gem Capacity:', str: 'Str', dex: 'Dex', int: 'Int', kalguuran: 'Kal' };

export interface SkillPanelViewProps {
  scene: SkillPanelScene;
  /** The URL of an image's PNG, given a UIImages sprite name or a DDS path (the extractors name each file `iconFile(reference)`). */
  artUrl: (reference: string) => string;
  /** The window's width on the page, in CSS pixels; the scene's own when unset. */
  width?: number;
  /** Called with a row's place among the skills to expand or collapse it. Without it, the buttons are drawn but do nothing. */
  onToggle?: (index: number) => void;
  /** Called with what a click or Enter picks. */
  onSelect?: (target: SkillPanelTarget) => void;
  /**
   * Called with the socket a support is dragged from and the one it is let go on, another support in it or not: move it
   * with gem-core's `moveSupport`. With it, supports can be dragged.
   */
  onMove?: (from: SupportPlace, to: SupportPlace) => void;
  /** Whether a support may go there (gem-core's `moveProblem`): the sockets it may are marked while it is dragged, and it is let go on no other. */
  canMove?: (from: SupportPlace, to: SupportPlace) => boolean;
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
const GOLD = 'var(--poe2-skillpanel-text, #b9ab8d)';

/** A piece of art where the scene puts it, seen only through its hole where it has one. */
function Piece({ piece, artUrl }: { piece: PanelPiece; artUrl: (reference: string) => string }) {
  const { hole } = piece;
  const clip = hole && { clipPath: `circle(${hole.width / 2}px at ${hole.x - piece.x + hole.width / 2}px ${hole.y - piece.y + hole.height / 2}px)` };

  return <img src={artUrl(piece.image)} alt="" draggable={false} style={{ ...placed(piece), ...clip, pointerEvents: 'none' }} />;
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
      <img src={artUrl(art[state])} alt="" draggable={false} style={{ width: '100%', height: '100%' }} />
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

  return { target: { kind: 'skill', row }, box: row[pointed.part] };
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

/** The mark of a socket while a support is dragged: where it may go, and the one under the pointer. */
function DropMark({ socket, over }: { socket: SceneSupportSocket; over: boolean }) {
  return (
    <span
      className="poe2-skillpanel-drop"
      data-over={over || undefined}
      style={{
        ...placed(socket),
        borderRadius: '50%',
        pointerEvents: 'none',
        boxShadow: over ? 'var(--poe2-skillpanel-drop-over, 0 0 0 4px #7fd06a)' : 'var(--poe2-skillpanel-drop, 0 0 0 3px rgb(127 208 106 / 45%))',
      }}
    />
  );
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
  draggable,
  accepts,
}: Pick<SkillPanelViewProps, 'artUrl' | 'onToggle' | 'onSelect' | 'onMinions' | 'highlighted'> & {
  row: SceneRow;
  hover: (pointed: Pointed) => HoverTooltipProps;
  drag: SupportDrag;
  draggable: boolean;
  /** Whether the support being dragged may go in the socket; false while none is. */
  accepts: (to: SupportPlace) => boolean;
}) {
  const { index, stat } = row;
  const name = row.name?.text ?? row.skill.gem;
  const pick = (target: SkillPanelTarget) => () => {
    if (!drag.endsDrag()) {
      onSelect?.(target);
    }
  };
  const { dragged } = drag;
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
      <button type="button" className="poe2-skillpanel-skill" aria-label={name} style={{ ...placed(row.icon), ...BARE }} {...hover({ row: index, part: 'icon' })} onClick={pick({ kind: 'skill', row })} />
      {row.name !== null && <Text text={row.name} className="poe2-skillpanel-name" />}
      {row.level !== null && (
        <>
          <Text text={row.level.label} className="poe2-skillpanel-level" style={{ color: 'var(--poe2-skillpanel-label, #7b6750)' }} />
          <Text text={row.level.value} className="poe2-skillpanel-level" />
        </>
      )}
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
      {row.effect?.pieces.map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
      {row.commands.map((command, at) => (
        <div key={at} className="poe2-skillpanel-command">
          {command.icon !== null && <Piece piece={command.icon} artUrl={artUrl} />}
          <Piece piece={command.frame} artUrl={artUrl} />
          <Piece piece={command.crown} artUrl={artUrl} />
          <Text text={command.name} className="poe2-skillpanel-name" style={{ whiteSpace: 'normal', width: command.stat.x - command.name.at.x, lineHeight: 0.85 }} />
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
      {row.socket.pieces.map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
      <button
        type="button"
        className="poe2-skillpanel-socket"
        aria-label={`${name}, socketed`}
        tabIndex={-1}
        style={{ ...placed(row.socket), ...BARE, borderRadius: '50%' }}
        {...hover({ row: index, part: 'socket' })}
        onClick={pick({ kind: 'skill', row })}
      />
      {row.supports.map((socket) => (
        <div key={socket.index} data-problem={socket.problem ?? undefined}>
          {/* A support being dragged is out of its socket: the ring alone. */}
          {(dragged?.from.skill === index && dragged.from.index === socket.index ? socket.pieces.slice(0, 1) : socket.pieces).map((piece, at) => (
            <Piece key={at} piece={piece} artUrl={artUrl} />
          ))}
          {accepts({ skill: index, index: socket.index }) && <DropMark socket={socket} over={dragged?.over?.skill === index && dragged.over.index === socket.index} />}
          {(socket.support !== null || onSelect !== undefined) && (
            <button
              type="button"
              className="poe2-skillpanel-support"
              aria-label={socket.support ?? `Empty support socket ${socket.index + 1} of ${name}`}
              style={{ ...placed(socket), ...BARE, borderRadius: '50%', ...(draggable && socket.support !== null && { cursor: 'grab', touchAction: 'none' }), ...(socket.problem !== null && { boxShadow: 'var(--poe2-skillpanel-problem, inset 0 0 0 4px #d20000)' }) }}
              {...hover({ row: index, support: socket.index })}
              {...(socket.support !== null && { onPointerDown: drag.start({ skill: index, index: socket.index }) })}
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

export function SkillPanelView({ scene, artUrl, width = scene.width, onToggle, onSelect, onMove, canMove, onMinions, onClose, tooltips, tooltipScale = 1, highlighted, texts = DEFAULT_TEXTS, className }: SkillPanelViewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  // How far the rows are scrolled, in reference pixels: the scrolled element is inside what is scaled.
  const [scroll, setScroll] = useState(0);
  const scale = width / scene.width;
  const { viewport, scrollbar, capacity } = scene;
  const drag = useSupportDrag({ scene, rootRef, scale, scroll, canMove, onMove });
  const { dragged } = drag;
  const accepts = (to: SupportPlace): boolean =>
    dragged !== null && (to.skill !== dragged.from.skill || to.index !== dragged.from.index) && (canMove?.(dragged.from, to) ?? true);
  // What is dragged: its socket, drawn round the pointer.
  const carried = dragged === null ? undefined : scene.rows[dragged.from.skill]?.supports[dragged.from.index];
  const { hover, popup } = useHoverTooltip<Pointed>({
    rootRef,
    width,
    // None in the way of a support being dragged.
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
                  draggable={onMove !== undefined}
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
          {carried !== undefined && (
            <div
              className="poe2-skillpanel-dragged"
              style={{ position: 'absolute', left: dragged!.at.x - carried.x - carried.width / 2, top: dragged!.at.y - carried.y - carried.height / 2, pointerEvents: 'none' }}
            >
              {carried.pieces.map((piece, at) => <Piece key={at} piece={piece} artUrl={artUrl} />)}
            </div>
          )}
        </div>
      </div>
      {popup}
    </div>
  );
}
