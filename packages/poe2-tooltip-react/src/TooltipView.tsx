/**
 * Draws a {@link Tooltip} from `@poe2-toolkit/tooltip-core`: the header art with the title over it, the sections with
 * the separator art between them, every run of text in its colour, and a keyword's popup while the pointer or the
 * focus is on the word. It places nothing: where the tooltip sits on the page is the app's.
 *
 * Every visual choice reads a CSS variable first, so an app restyles it from its own stylesheet:
 * `--poe2-tooltip-colour-<tag>` (one per colour of `TooltipData.colours`), `--poe2-tooltip-font`,
 * `--poe2-tooltip-background`, `--poe2-tooltip-header-height`, `--poe2-tooltip-popup-width`.
 */

import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Line, Span, Tooltip, TooltipData } from '@poe2-toolkit/tooltip-core';
import { useState } from 'react';
import type { CSSProperties, FocusEvent, ReactNode } from 'react';

export interface TooltipViewProps {
  tooltip: Tooltip;
  /** What the tooltip was built from: its colours, and the keyword popups a linked word opens. */
  data: TooltipData;
  /**
   * The URL of an image's PNG, given a UI sprite name (the header, the separator) or a DDS path (an anointment item's
   * icon). The extractor names each file `iconFile(reference)` from `@poe2-toolkit/ggpk`.
   */
  artUrl: (sprite: string) => string;
  /** The app's own content, drawn below the sections: a socketed jewel, a picker. */
  children?: ReactNode;
  className?: string;
}

/** The colour of a span: the CSS variable of its tag, falling back to the game's value; a spelled-out colour as it is. */
export function spanColour(colour: string, data: TooltipData): string {
  const value = data.colours[colour];

  return value === undefined ? colour : `var(--poe2-tooltip-colour-${colour}, ${value})`;
}

export function TooltipView({ tooltip, data, artUrl, children, className }: TooltipViewProps) {
  const sections = tooltip.sections.map((section, index) => (
    <div key={index} className="poe2-tooltip__section">
      {index > 0 && <Separator sprite={tooltip.separator} artUrl={artUrl} />}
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
      {(sections.length > 0 || children) && (
        <div className="poe2-tooltip__body" style={{ ...BODY, textAlign: tooltip.align }}>
          {sections}
          {children}
        </div>
      )}
    </div>
  );
}

function Header({ tooltip, data, artUrl }: { tooltip: Tooltip; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  const title = (
    <div className="poe2-tooltip__title" style={TITLE}>
      <LineView line={tooltip.title} data={data} artUrl={artUrl} />
      {tooltip.anointment.length > 0 && (
        <span className="poe2-tooltip__anointment" style={ANOINTMENT}>
          {tooltip.anointment.map((item, index) => (
            <img key={index} alt={item.name} title={item.name} src={artUrl(item.icon)} style={ANOINTMENT_ICON} />
          ))}
        </span>
      )}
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

function Separator({ sprite, artUrl }: { sprite: string | null; artUrl: TooltipViewProps['artUrl'] }) {
  return sprite ? (
    <img className="poe2-tooltip__separator" aria-hidden alt="" src={artUrl(sprite)} style={SEPARATOR} />
  ) : (
    <div className="poe2-tooltip__separator" style={GAP} />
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
  const show = (): void => setOpen(true);
  const hide = (): void => setOpen(false);
  // Focus moving into the popup (to a link of its own) keeps it open.
  const blur = (event: FocusEvent<HTMLSpanElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      hide();
    }
  };

  return (
    <span
      className="poe2-tooltip__keyword"
      tabIndex={0}
      style={KEYWORD}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={blur}
    >
      <span style={{ ...spanStyle(span, data), textDecoration: 'underline' }}>{span.text}</span>
      {open && (
        <span className="poe2-tooltip__popup" style={POPUP}>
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
  lineHeight: 1.3,
};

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

const TITLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.6em',
  fontSize: '1.2em',
  whiteSpace: 'nowrap',
};

const ANOINTMENT: CSSProperties = { display: 'inline-flex', gap: '0.15em' };

const ANOINTMENT_ICON: CSSProperties = { height: '1.3em', width: 'auto' };

const BODY: CSSProperties = { padding: '0.5em 1em 0.75em' };

const SEPARATOR: CSSProperties = { display: 'block', width: '100%', height: 'auto', margin: '0.4em 0' };

const GAP: CSSProperties = { height: '0.6em' };

const KEYWORD: CSSProperties = { position: 'relative', cursor: 'help' };

const POPUP: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: '100%',
  zIndex: 1,
  width: 'max-content',
  maxWidth: 'var(--poe2-tooltip-popup-width, 28em)',
  whiteSpace: 'normal',
};
