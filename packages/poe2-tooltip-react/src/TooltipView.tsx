/**
 * Draws a {@link Tooltip} from `@poe2-toolkit/tooltip-core`: the header art with the title over it, the sections with
 * a gap between them, every run of text in its colour, and a keyword's popup while the pointer or the
 * focus is on the word. It places nothing: where the tooltip sits on the page is the app's.
 *
 * Every visual choice reads a CSS variable first, so an app restyles it from its own stylesheet:
 * `--poe2-tooltip-colour-<tag>` (one per colour of `TooltipData.colours`), `--poe2-tooltip-font`,
 * `--poe2-tooltip-background`, `--poe2-tooltip-header-height`, `--poe2-tooltip-popup-width`.
 */

import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { AnointmentItem, Line, Span, Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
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
  const sections = tooltip.sections.map((section, index) => (
    <div key={index} className="poe2-tooltip__section">
      {index > 0 && <div className="poe2-tooltip__gap" style={GAP} />}
      {section.map((line, lineIndex) => (
        <LineView key={lineIndex} line={line} data={data} artUrl={artUrl} />
      ))}
    </div>
  ));

  return (
    <div
      className={className ? `poe2-tooltip ${className}` : 'poe2-tooltip'}
      data-frame={tooltip.frame ?? undefined}
      style={ROOT}
    >
      <Header tooltip={tooltip} data={data} artUrl={artUrl} />
      {pin && <PinButton pinned={pin.pinned} onToggle={pin.onToggle} art={data.art.pin} artUrl={artUrl} />}
      {(sections.length > 0 || children) && (
        <div className="poe2-tooltip__body" style={{ ...BODY, textAlign: tooltip.align }}>
          {sections}
          {children}
        </div>
      )}
    </div>
  );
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

function LineView({ line, data, artUrl }: { line: Line; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  if (line.length === 0) {
    return <div className="poe2-tooltip__line" style={GAP} />;
  }

  return (
    <div className="poe2-tooltip__line">
      {line.map((span, index) =>
        span.keyword ? (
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
