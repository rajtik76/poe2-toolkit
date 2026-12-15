/**
 * Draws a {@link Tooltip} from `@poe2-toolkit/tooltip-core`: the header art with the title over it (a gem's one-image
 * title bar with its subtitle), the art behind a gem's tooltip, the sections with a gap or the separator art between
 * them and a gem's stat lines on their band, every run of text in its colour, and a keyword's popup while the pointer or
 * the focus is on the word. It places nothing: where the tooltip sits on the page is the app's.
 *
 * Every visual choice reads a CSS variable first, so an app restyles it from its own stylesheet:
 * `--poe2-tooltip-colour-<tag>` (one per colour of `TooltipData.colours`), `--poe2-tooltip-font`,
 * `--poe2-tooltip-background`, `--poe2-tooltip-background-size`, `--poe2-tooltip-header-height`,
 * `--poe2-tooltip-separator-height`, `--poe2-tooltip-max-width`, `--poe2-tooltip-icon-size`, `--poe2-tooltip-tab-height`,
 * `--poe2-tooltip-tab-line-height`, `--poe2-tooltip-tab-closed-opacity`, `--poe2-tooltip-popup-width`.
 */

import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { AnointmentItem, Line, SectionStyle, Span, Tooltip, TooltipData, TooltipTab } from '@poe2-toolkit/tooltip-core';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, ReactNode } from 'react';

import { clipBounds, EDGE_MARGIN, placePopup } from './popupPlacement.js';
import type { PopupPlacement } from './popupPlacement.js';

/** How long a popup stays after the pointer leaves its word, so a slanted path onto the popup's own links keeps it. */
export const POPUP_CLOSE_DELAY = 200;

export interface TooltipViewProps {
  tooltip: Tooltip;
  /** What the tooltip was built from: its colours, and the keyword popups a linked word opens. */
  data: TooltipData;
  /**
   * The URL of an image's PNG, given a UI sprite name (the header) or a DDS path (an anointment item's
   * icon). The extractor names each file `iconFile(reference)` from `@poe2-toolkit/ggpk`.
   */
  artUrl: (sprite: string) => string;
  /** The app's own content, drawn below the sections: a socketed jewel, a picker. */
  children?: ReactNode;
  /**
   * Draws the game's pin button in the corner: a pin while the tooltip is not pinned, a cross while it is. Pass
   * `useTooltipPin()`'s `pinned` and `toggle`. Without it, no button.
   */
  pin?: { pinned: boolean; onToggle: () => void };
  className?: string;
}

/** The colour of a span: the CSS variable of its tag, falling back to the game's value; a spelled-out colour as it is. */
export function spanColour(colour: string, data: TooltipData): string {
  const value = data.colours[colour];

  return value === undefined ? colour : `var(--poe2-tooltip-colour-${colour}, ${value})`;
}

export function TooltipView({ tooltip, data, artUrl, children, className, pin }: TooltipViewProps) {
  const at = tooltip.tabs ? (tooltip.tabsAt ?? tooltip.sections.length) : tooltip.sections.length;
  const list = (from: number, to: number) => (
    <Sections
      sections={tooltip.sections.slice(from, to)}
      styles={tooltip.sectionStyles?.slice(from, to)}
      first={from}
      separator={tooltip.separator}
      data={data}
      artUrl={artUrl}
    />
  );
  const sections = (
    <>
      {list(0, at)}
      {/* Keyed by the tooltip's title and tabs: another gem's tooltip opens on its first tab. */}
      {tooltip.tabs && tooltip.tabs.length > 0 && (
        <Tabs key={tabsKey(tooltip.title, tooltip.tabs)} tabs={tooltip.tabs} art={tooltip.tabArt} separator={tooltip.separator} data={data} artUrl={artUrl} />
      )}
      {list(at, tooltip.sections.length)}
    </>
  );

  return (
    <div
      className={className ? `poe2-tooltip ${className}` : 'poe2-tooltip'}
      data-frame={tooltip.frame ?? undefined}
      // A click on the pin, a tab or a linked word is the tooltip's own: it must not reach what the tooltip sits in (an
      // item tile that opens on click), through a portal too, where React still bubbles it to the component's parents.
      onClick={(event) => event.stopPropagation()}
      style={{
        ...ROOT,
        ...(tooltip.banner ? BANNER_WIDTH : {}),
        ...(tooltip.background ? { ...BACKGROUND, backgroundImage: `url("${artUrl(tooltip.background)}")` } : {}),
      }}
    >
      {tooltip.banner ? (
        <Banner tooltip={tooltip} banner={tooltip.banner} data={data} artUrl={artUrl} />
      ) : (
        <Header tooltip={tooltip} data={data} artUrl={artUrl} />
      )}
      {pin && <PinButton pinned={pin.pinned} onToggle={pin.onToggle} art={data.art.pin} artUrl={artUrl} />}
      {(tooltip.sections.length > 0 || (tooltip.tabs?.length ?? 0) > 0 || children) && (
        <div className="poe2-tooltip__body" style={{ ...BODY, textAlign: tooltip.align }}>
          {sections}
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Sections in a row. The first section of a tooltip opens its body and takes no break before it; every other one takes
 * what its style says.
 */
function Sections({
  sections,
  styles,
  first,
  separator,
  data,
  artUrl,
}: {
  sections: Line[][];
  styles: SectionStyle[] | undefined;
  /** The index of the first of them in their tooltip; a tab's content passes 1, so its first section takes its break. */
  first: number;
  separator: string | undefined;
  data: TooltipData;
  artUrl: TooltipViewProps['artUrl'];
}) {
  return sections.map((section, index) => {
    const style = styles?.[index];

    return (
      <div key={index} className="poe2-tooltip__section" style={style ? { textAlign: style.align } : undefined}>
        {first + index > 0 && <SectionBreak before={style?.before} separator={separator} artUrl={artUrl} />}
        {section.map((line, lineIndex) => (
          <LineView key={lineIndex} line={line} data={data} artUrl={artUrl} band={lineBand(style, lineIndex, artUrl)} />
        ))}
      </div>
    );
  });
}

type TabArt = NonNullable<Tooltip['tabArt']>;

/** What tells one tooltip's tabs from another's: its title and its tabs' labels. */
function tabsKey(title: Line, tabs: readonly TooltipTab[]): string {
  const text = (line: Line): string => line.map((span) => span.text).join('');

  return [text(title), ...tabs.map((tab) => text(tab.label))].join('\u0000');
}

/**
 * Tabs the game shows one at a time, the first open: a gem's skills, or a skill's stat sets, each with its own tabs.
 * With the game's art, each tab is its left corner, a strip stretched to its label and its right corner, the row on the
 * game's line.
 */
function Tabs({
  tabs,
  art,
  separator,
  data,
  artUrl,
}: {
  tabs: TooltipTab[];
  art: TabArt | undefined;
  separator: string | undefined;
  data: TooltipData;
  artUrl: TooltipViewProps['artUrl'];
}) {
  const [open, setOpen] = useState(0);
  // A tooltip rebuilt with fewer tabs (another gem) keeps one open.
  const shown = Math.min(open, tabs.length - 1);
  const tab = tabs[shown]!;

  return (
    <div className="poe2-tooltip__tabs">
      <div
        role="tablist"
        className="poe2-tooltip__tablist"
        style={art ? { ...TABLIST, backgroundImage: `url("${artUrl(art.divider)}")` } : TABLIST}
      >
        {tabs.map((item, index) => {
          const frame = art && (index === shown ? art.active : art.inactive);

          return (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={index === shown}
              className="poe2-tooltip__tab"
              style={index === shown ? TAB : { ...TAB, ...TAB_CLOSED }}
              onClick={() => setOpen(index)}
            >
              {frame && <img aria-hidden alt="" src={artUrl(frame.left)} style={TAB_CAP} />}
              <span style={frame ? { ...TAB_LABEL, backgroundImage: `url("${artUrl(frame.middle)}")` } : TAB_LABEL}>
                <LineView line={item.label} data={data} artUrl={artUrl} />
              </span>
              {frame && <img aria-hidden alt="" src={artUrl(frame.right)} style={TAB_CAP} />}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="poe2-tooltip__tabpanel">
        <Sections sections={tab.sections} styles={tab.sectionStyles} first={1} separator={separator} data={data} artUrl={artUrl} />
        {/* Keyed by the open tab: another skill's sets open on their first. */}
        {tab.tabs && tab.tabs.length > 0 && <Tabs key={shown} tabs={tab.tabs} art={art} separator={separator} data={data} artUrl={artUrl} />}
      </div>
    </div>
  );
}

/** What comes before a section: the tooltip's separator art (a gap without one), a gap, or nothing. */
function SectionBreak({ before, separator, artUrl }: { before: SectionStyle['before']; separator: string | undefined; artUrl: TooltipViewProps['artUrl'] }) {
  if (before === 'none') {
    return null;
  }

  if (before === 'gap' || !separator) {
    return <div className="poe2-tooltip__gap" style={GAP} />;
  }

  return <div aria-hidden className="poe2-tooltip__separator" style={{ ...SEPARATOR, backgroundImage: `url("${artUrl(separator)}")` }} />;
}

/** The band behind a line: every other line of a section that has one, the second first. */
function lineBand(style: SectionStyle | undefined, index: number, artUrl: TooltipViewProps['artUrl']): string | undefined {
  return style?.band && index % 2 === 1 ? artUrl(style.band) : undefined;
}

function PinButton({
  pinned,
  onToggle,
  art,
  artUrl,
}: {
  pinned: boolean;
  onToggle: () => void;
  art: TooltipData['art']['pin'];
  artUrl: TooltipViewProps['artUrl'];
}) {
  return (
    <button
      type="button"
      className="poe2-tooltip__pin"
      aria-label={pinned ? 'Close' : 'Pin'}
      aria-pressed={pinned}
      onClick={onToggle}
      style={{ ...PIN, backgroundImage: `url("${artUrl(art.background)}")` }}
    >
      <img aria-hidden alt="" src={artUrl(pinned ? art.close : art.pin)} style={PIN_ICON} />
    </button>
  );
}

/**
 * The anointment items' icons: each named on hover (`title`), and in a small box on a tap, for a touch screen. One name
 * shows at a time: a tap on another icon moves it there, a tap on the same icon or anywhere else closes it.
 */
function Anointment({ items, artUrl }: { items: AnointmentItem[]; artUrl: TooltipViewProps['artUrl'] }) {
  const [named, setNamed] = useState<number | null>(null);
  const row = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (named === null) {
      return undefined;
    }

    const outside = (event: PointerEvent): void => {
      if (!row.current?.contains(event.target as Node)) {
        setNamed(null);
      }
    };

    document.addEventListener('pointerdown', outside);

    return () => document.removeEventListener('pointerdown', outside);
  }, [named]);

  return (
    <span ref={row} className="poe2-tooltip__anointment" style={ANOINTMENT}>
      {items.map((item, index) => (
        <span key={index} style={ANOINTMENT_ITEM}>
          <img
            alt={item.name}
            title={item.name}
            src={artUrl(item.icon)}
            style={ANOINTMENT_ICON}
            onClick={() => setNamed((value) => (value === index ? null : index))}
          />
          {named === index && (
            <span className="poe2-tooltip__anointment-name" style={ANOINTMENT_NAME}>
              {item.name}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

/** A header drawn as one image: the title on its left, the subtitle under it (a gem's). */
function Banner({ tooltip, banner, data, artUrl }: { tooltip: Tooltip; banner: string; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  return (
    <div className="poe2-tooltip__header" style={{ ...BANNER, backgroundImage: `url("${artUrl(banner)}")` }}>
      {tooltip.icon && (
        <span className="poe2-tooltip__icon" style={{ ...ICON, backgroundImage: `url("${artUrl(tooltip.icon.frame)}")` }}>
          <img aria-hidden alt="" src={artUrl(tooltip.icon.image)} style={ICON_IMAGE} />
        </span>
      )}
      <div>
        <div className="poe2-tooltip__title" style={{ ...TITLE, justifyContent: 'flex-start' }}>
          <LineView line={tooltip.title} data={data} artUrl={artUrl} />
        </div>
        {tooltip.subtitle && (
          <div className="poe2-tooltip__subtitle">
            <LineView line={tooltip.subtitle} data={data} artUrl={artUrl} />
          </div>
        )}
      </div>
    </div>
  );
}

function Header({ tooltip, data, artUrl }: { tooltip: Tooltip; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  const title = (
    <div className="poe2-tooltip__title" style={TITLE}>
      <LineView line={tooltip.title} data={data} artUrl={artUrl} />
      {tooltip.anointment.length > 0 && <Anointment items={tooltip.anointment} artUrl={artUrl} />}
    </div>
  );

  if (!tooltip.header) {
    return <div className="poe2-tooltip__header" style={PLAIN_HEADER}>{title}</div>;
  }

  const { left, middle, right } = tooltip.header;

  return (
    <div className="poe2-tooltip__header" style={HEADER}>
      <img aria-hidden alt="" src={artUrl(left)} style={CAP} />
      <div style={{ ...MIDDLE, backgroundImage: `url("${artUrl(middle)}")` }}>{title}</div>
      <img aria-hidden alt="" src={artUrl(right)} style={CAP} />
    </div>
  );
}

function LineView({ line, data, artUrl, band }: { line: Line; data: TooltipData; artUrl: TooltipViewProps['artUrl']; band?: string | undefined }) {
  if (line.length === 0) {
    return <div className="poe2-tooltip__line" style={GAP} />;
  }

  return (
    <div className="poe2-tooltip__line" style={band ? { ...LINE, ...BAND, backgroundImage: `url("${band}")` } : LINE}>
      {line.map((span, index) =>
        span.image ? (
          <img key={index} aria-hidden alt="" className="poe2-tooltip__image" src={artUrl(span.image)} style={INLINE_IMAGE} />
        ) : span.keyword ? (
          <KeywordLink key={index} span={span} keyword={span.keyword} data={data} artUrl={artUrl} />
        ) : (
          <span key={index} style={spanStyle(span, data)}>
            {span.text}
          </span>
        ),
      )}
    </div>
  );
}

/** A linked word: underlined, and its popup open while the pointer or the focus is on it, or on the popup. */
function KeywordLink({ span, keyword, data, artUrl }: { span: Span; keyword: string; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<PopupPlacement>(BELOW);
  const word = useRef<HTMLSpanElement>(null);
  const popup = useRef<HTMLSpanElement>(null);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = (): void => {
    clearTimeout(closing.current);
    setOpen(true);
  };
  const hide = (): void => {
    clearTimeout(closing.current);
    setOpen(false);
    setPlacement(BELOW);
  };
  const hideSoon = (): void => {
    clearTimeout(closing.current);
    closing.current = setTimeout(hide, POPUP_CLOSE_DELAY);
  };
  // Focus moving into the popup (to a link of its own) keeps it open.
  const blur = (event: FocusEvent<HTMLSpanElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      hide();
    }
  };

  // Measured once as it opens below the word, then moved to stay in the part of the window the tooltip is seen in.
  useLayoutEffect(() => {
    if (open && popup.current && word.current) {
      setPlacement(placePopup(popup.current.getBoundingClientRect(), word.current.getBoundingClientRect(), clipBounds(word.current)));
    }
  }, [open]);

  useEffect(() => () => clearTimeout(closing.current), []);

  return (
    <span
      ref={word}
      className="poe2-tooltip__keyword"
      tabIndex={0}
      style={KEYWORD}
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={show}
      onBlur={blur}
    >
      <span style={{ ...spanStyle(span, data), textDecoration: 'underline' }}>{span.text}</span>
      {open && (
        <span
          ref={popup}
          className="poe2-tooltip__popup"
          style={{
            ...POPUP,
            left: placement.shiftX,
            ...(placement.above ? POPUP_ABOVE : {}),
            ...(placement.maxWidth !== undefined ? { maxWidth: placement.maxWidth } : {}),
          }}
        >
          <TooltipView tooltip={buildTooltip({ kind: 'keyword', id: keyword }, data)} data={data} artUrl={artUrl} />
        </span>
      )}
    </span>
  );
}

function spanStyle(span: Span, data: TooltipData): CSSProperties {
  return {
    color: spanColour(span.colour, data),
    ...(span.underline ? { textDecoration: 'underline' } : {}),
    ...(span.italic ? { fontStyle: 'italic' } : {}),
    ...(span.bold ? { fontWeight: 'bold' } : {}),
  };
}

const ROOT: CSSProperties = {
  position: 'relative',
  background: 'var(--poe2-tooltip-background, rgba(0, 0, 0, 0.85))',
  fontFamily: 'var(--poe2-tooltip-font, serif)',
  // Unset, the size is inherited from the page, as for any element.
  fontSize: 'var(--poe2-tooltip-font-size)',
  lineHeight: 1.3,
};

const ANOINTMENT_ITEM: CSSProperties = { position: 'relative', display: 'inline-flex' };

const ANOINTMENT_NAME: CSSProperties = {
  position: 'absolute',
  top: '100%',
  left: '50%',
  transform: 'translateX(-50%)',
  zIndex: 3,
  marginTop: '2px',
  padding: '0.15em 0.4em',
  fontSize: 'var(--poe2-tooltip-font-size, 1rem)',
  whiteSpace: 'nowrap',
  color: 'var(--poe2-tooltip-colour-valuedefault, #dbd9ce)',
  background: 'rgba(0, 0, 0, 0.95)',
  border: '1px solid rgba(255, 255, 255, 0.25)',
};

const PIN: CSSProperties = {
  position: 'absolute',
  top: 0,
  right: 0,
  zIndex: 1,
  width: 'var(--poe2-tooltip-pin-size, 24px)',
  height: 'var(--poe2-tooltip-pin-size, 24px)',
  padding: 0,
  border: 0,
  display: 'grid',
  placeItems: 'center',
  backgroundColor: 'transparent',
  backgroundSize: '100% 100%',
  cursor: 'pointer',
};

const PIN_ICON: CSSProperties = { width: '83%', height: '83%' };

const HEADER: CSSProperties = { display: 'flex', height: 'var(--poe2-tooltip-header-height, 44px)' };

const PLAIN_HEADER: CSSProperties = { padding: '0.5em 1em 0' };

const CAP: CSSProperties = { height: '100%', width: 'auto', flexShrink: 0 };

const MIDDLE: CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
};

const BELOW: PopupPlacement = { shiftX: 0, above: false };

const TITLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.6em',
  fontSize: 'var(--poe2-tooltip-title-size, 1.2em)',
  whiteSpace: 'nowrap',
};

const ANOINTMENT: CSSProperties = { display: 'inline-flex', gap: '0.15em' };

const ANOINTMENT_ICON: CSSProperties = { height: '1.3em', width: 'auto', cursor: 'pointer' };

const BODY: CSSProperties = { padding: '0.5em 1em 0.75em' };

/** The game's inline image in a line (`<<support_context_spell>>`), as tall as the text. */
const INLINE_IMAGE: CSSProperties = { height: '1em', width: 'auto', verticalAlign: '-0.1em' };

/** A line keeps a line break in its text: a stat the game words over two lines. */
const LINE: CSSProperties = { whiteSpace: 'pre-line' };

const BAND: CSSProperties = { backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat' };

/** A tooltip with a one-image header (a gem's) is as wide as its text up to this; its lines wrap after. */
const BANNER_WIDTH: CSSProperties = { maxWidth: 'var(--poe2-tooltip-max-width, 32em)' };

/** The art behind a gem's tooltip, from its top right corner, as the game and Path of Building draw it. */
const BACKGROUND: CSSProperties = {
  backgroundPosition: 'right top',
  backgroundSize: 'var(--poe2-tooltip-background-size, 80% auto)',
  backgroundRepeat: 'no-repeat',
};

/** A one-image header: the art at its own proportions from the left, the icon, title and subtitle on it. */
const BANNER: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5em',
  minHeight: 'var(--poe2-tooltip-header-height, 44px)',
  padding: '0.25em 1em 0.25em 0.25em',
  backgroundPosition: 'left top',
  backgroundSize: 'auto 100%',
  backgroundRepeat: 'no-repeat',
};

/** The icon left of a one-image header's title, in its frame. */
const ICON: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  flexShrink: 0,
  width: 'var(--poe2-tooltip-icon-size, 3em)',
  height: 'var(--poe2-tooltip-icon-size, 3em)',
  backgroundSize: '100% 100%',
};

const ICON_IMAGE: CSSProperties = { width: '80%', height: '80%', objectFit: 'contain' };

/** A row of tabs, centred and wrapping, standing on the game's line (stretched across the row, at its foot). */
const TABLIST: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  alignItems: 'flex-end',
  gap: '0.2em',
  marginTop: '0.25em',
  backgroundPosition: 'center bottom',
  backgroundSize: '100% var(--poe2-tooltip-tab-line-height, 3px)',
  backgroundRepeat: 'no-repeat',
};

/** A tab: the game's corners and strip around its label, as tall as `--poe2-tooltip-tab-height`. */
const TAB: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'stretch',
  height: 'var(--poe2-tooltip-tab-height, 1.6em)',
  padding: 0,
  border: 0,
  font: 'inherit',
  background: 'none',
  cursor: 'pointer',
};

/** A closed tab's label, dimmed as the game dims it. */
const TAB_CLOSED: CSSProperties = { opacity: 'var(--poe2-tooltip-tab-closed-opacity, 0.65)' as unknown as number };

/** The left and right corner, as tall as the tab at their own proportions. */
const TAB_CAP: CSSProperties = { height: '100%', width: 'auto', flexShrink: 0 };

const TAB_LABEL: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '0 0.15em',
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
};

const SEPARATOR: CSSProperties = {
  height: 'var(--poe2-tooltip-separator-height, 13px)',
  margin: '0.4em 0',
  backgroundSize: 'contain',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat',
};

const GAP: CSSProperties = { height: '0.6em' };

const KEYWORD: CSSProperties = { position: 'relative', cursor: 'help' };

const POPUP: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: '100%',
  // Above the pin button (1), which comes later in the tooltip.
  zIndex: 2,
  width: 'max-content',
  // A popup opened from the title would take the title's larger size: back to the tooltip's own.
  fontSize: 'var(--poe2-tooltip-font-size, 1rem)',
  // Never wider than the window, less a margin each side: on a phone 28em is.
  maxWidth: `min(var(--poe2-tooltip-popup-width, 28em), calc(100vw - ${2 * EDGE_MARGIN}px))`,
  whiteSpace: 'normal',
  // A gap from the word, so a tap on the text beside it does not land on the popup.
  marginTop: 'var(--poe2-tooltip-popup-gap, 4px)',
  // The popup covers the tooltip's own text, a nested one another popup's: its background is opaque, unless the app sets one.
  ['--poe2-tooltip-background' as string]: 'var(--poe2-tooltip-popup-background, #000)',
};

const POPUP_ABOVE: CSSProperties = {
  top: 'auto',
  bottom: '100%',
  marginTop: 0,
  marginBottom: 'var(--poe2-tooltip-popup-gap, 4px)',
};
