/**
 * Draws a {@link Tooltip} from `@poe2-toolkit/tooltip-core`: the header art with the title over it (a gem's one-image
 * title bar with its subtitle), the art behind a gem's tooltip, the sections with a gap or the separator art between
 * them and a gem's stat lines on their band, every run of text in its colour, and a keyword's popup while the pointer or
 * the focus is on the word. It places nothing: where the tooltip sits on the page is the app's.
 *
 * Every visual choice reads a CSS variable first, so an app restyles it from its own stylesheet:
 * `--poe2-tooltip-colour-<tag>` (one per colour of `TooltipData.colours`), `--poe2-tooltip-font`,
 * `--poe2-tooltip-background`, `--poe2-tooltip-background-size`, `--poe2-tooltip-header-height`,
 * `--poe2-tooltip-header-double-height`,
 * `--poe2-tooltip-separator-height`, `--poe2-tooltip-band-width`, `--poe2-tooltip-mod-band-width`, `--poe2-tooltip-edge-background`, `--poe2-tooltip-max-width`, `--poe2-tooltip-icon-size`, `--poe2-tooltip-tab-height`,
 * `--poe2-tooltip-tab-line-height`, `--poe2-tooltip-tab-closed-opacity`, `--poe2-tooltip-popup-width`,
 * `--poe2-tooltip-panel-border`, `--poe2-tooltip-panel-stripe`, `--poe2-tooltip-option-dimmed`, `--poe2-tooltip-border-outset`,
 * `--poe2-tooltip-underline-offset`, `--poe2-tooltip-underline-thickness`, `--poe2-tooltip-title-padding`,
 * `--poe2-tooltip-title-white-space`, `--poe2-tooltip-line-white-space`, and TooltipText's `--poe2-tooltip-number-colour`,
 * `--poe2-tooltip-number-dash-colour`. The height of a line: `--poe2-tooltip-line-height`. The size of all of it: `--poe2-tooltip-scale`. The mark of a line that is no known modifier: `--poe2-tooltip-unrecognised-colour`.
 */

import { buildTooltip, pickNumbers } from '@poe2-toolkit/tooltip-core';
import type { AnointmentItem, GemLink, Line, SectionStyle, Span, Tooltip, TooltipData, TooltipOptions, TooltipPanel, TooltipTab } from '@poe2-toolkit/tooltip-core';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  /**
   * The tooltip of a gem a span links (`Span.gem`: an item's "Grants Skill" line), as the game shows it on the skill.
   * The gem's data is the app's, so the app builds it (`buildTooltip({ kind: 'gem', ... })`) with where its images are;
   * null when it has none to show (yet). Without it, a gem's words are only underlined. A popup's own links use it too.
   */
  gemTooltip?: (gem: GemLink) => GemPopup | null;
  className?: string;
}

/** A gem's tooltip as a popup shows it, and where its images are served. */
export interface GemPopup {
  tooltip: Tooltip;
  artUrl: (reference: string) => string;
}

/** The gem tooltips of the outermost tooltip, for the lines of its popups too. */
const GemTooltips = createContext<TooltipViewProps['gemTooltip']>(undefined);

/** The kind of tooltip the sections are of: the game sets a gem's closer together. */
const Frame = createContext<Tooltip['frame']>(null);

/** The colour of a span: the CSS variable of its tag, falling back to the game's value; a spelled-out colour as it is. */
export function spanColour(colour: string, data: TooltipData): string {
  const value = data.colours[colour];

  return value === undefined ? colour : `var(--poe2-tooltip-colour-${colour}, ${value})`;
}

export function TooltipView({ tooltip, data, artUrl, children, className, pin, gemTooltip }: TooltipViewProps) {
  // A popup's tooltip has none of its own: the one it opens from gives its links theirs.
  const inherited = useContext(GemTooltips);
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
    <GemTooltips.Provider value={gemTooltip ?? inherited}>
    <Frame.Provider value={tooltip.frame}>
    <div
      className={className ? `poe2-tooltip ${className}` : 'poe2-tooltip'}
      data-frame={tooltip.frame ?? undefined}
      // A click on the pin, a tab or a linked word is the tooltip's own: it must not reach what the tooltip sits in (an
      // item tile that opens on click), through a portal too, where React still bubbles it to the component's parents.
      onClick={(event) => event.stopPropagation()}
      style={{
        ...ROOT,
        // Not in TEXT: lines outside a tooltip (TooltipText) keep the page's size.
        fontSize: scaled('var(--poe2-tooltip-font-size, 1em)'),
        lineHeight: lineHeightOf(tooltip),
        maxWidth: maxWidthOf(tooltip),
        ...(tooltip.background ? { ...BACKGROUND, backgroundImage: `url("${artUrl(tooltip.background)}")` } : {}),
      }}
    >
      {tooltip.banner ? (
        <Banner tooltip={tooltip} banner={tooltip.banner} data={data} artUrl={artUrl} />
      ) : (
        <Header tooltip={tooltip} data={data} artUrl={artUrl} />
      )}
      {pin && <PinButton pinned={pin.pinned} onToggle={pin.onToggle} header={tooltip.symbol === undefined ? null : tooltip.subtitle ? DOUBLE_HEADER_HEIGHT : HEADER_HEIGHT} art={data.art.pin} artUrl={artUrl} />}
      {(tooltip.sections.length > 0 || (tooltip.tabs?.length ?? 0) > 0 || tooltip.options || tooltip.foot || children) && (
        <div className="poe2-tooltip__body" style={{ ...BODY, paddingTop: bodyTopOf(tooltip), textAlign: tooltip.align }}>
          {sections}
          {tooltip.options && <Options options={tooltip.options} data={data} artUrl={artUrl} />}
          {tooltip.foot && (
            <div className="poe2-tooltip__foot" style={tooltip.options ? FOOT_UNDER_OPTIONS : FOOT}>
              {tooltip.foot.map((line, index) => <LineView key={index} line={line} data={data} artUrl={artUrl} />)}
            </div>
          )}
          {children}
        </div>
      )}
      {tooltip.panels && tooltip.panels.length > 0 && <Panels panels={tooltip.panels} data={data} artUrl={artUrl} />}
      {tooltip.border && <div aria-hidden className="poe2-tooltip__border" style={{ ...BORDER, borderImageSource: `url("${artUrl(tooltip.border)}")` }} />}
    </div>
    </Frame.Provider>
    </GemTooltips.Provider>
  );
}

export interface TooltipTextProps {
  /**
   * The lines to draw, as tooltip-core reads the game's markup: `markupLines(text, colour, data)` (a mod's
   * `statsMarkup` line in `TOOLTIP_COLOURS.itemMods`), or a tooltip's own lines.
   */
  lines: readonly Line[];
  /** The colours the spans name, and the keyword popups a linked word opens. */
  data: TooltipData;
  /** The URL of an image a line holds (the game's inline icons) and of a popup's art, as for `TooltipView`. */
  artUrl: (sprite: string) => string;
  /** A linked gem's tooltip, as for `TooltipView`. */
  gemTooltip?: (gem: GemLink) => GemPopup | null;
  /**
   * Picks out the numbers (tooltip-core's `pickNumbers`, a range's dash drawn as an em dash) so an app colours them apart:
   * `--poe2-tooltip-number-colour` and `--poe2-tooltip-number-dash-colour`, each the colour of its line until set. A
   * reading aid of the app's, not the game's: the game draws a mod's numbers in its line's colour.
   */
  numbers?: boolean;
  className?: string;
}

/** The colours `pickNumbers` is given, then each made the CSS variable over the colour of the span it came from. */
const NUMBER = '\u0000number';
const NUMBER_DASH = '\u0000dash';

function withNumbers(line: Line, data: TooltipData): Line {
  return line.flatMap((span) => {
    const own = spanColour(span.colour, data);

    return pickNumbers([span], { value: NUMBER, dash: NUMBER_DASH }).map((part) =>
      part.colour === NUMBER
        ? { ...part, colour: `var(--poe2-tooltip-number-colour, ${own})` }
        : part.colour === NUMBER_DASH
          ? { ...part, colour: `var(--poe2-tooltip-number-dash-colour, ${own})` }
          : part,
    );
  });
}

/**
 * Lines of the game's text outside a tooltip: a list of mods, a stat line beside a picker. Drawn as a tooltip's body
 * draws them, through the same CSS variables (the font, the colours, the underline), with no frame, header or
 * background: each span in its colour, a linked word underlined and its popup open while the pointer or the focus is on
 * it.
 */
export function TooltipText({ lines, data, artUrl, gemTooltip, numbers = false, className }: TooltipTextProps) {
  const inherited = useContext(GemTooltips);
  const shown = numbers ? lines.map((line) => withNumbers(line, data)) : lines;

  return (
    <GemTooltips.Provider value={gemTooltip ?? inherited}>
      <div className={className ? `poe2-tooltip-text ${className}` : 'poe2-tooltip-text'} style={TEXT}>
        <Lines lines={shown} style={undefined} data={data} artUrl={artUrl} />
      </div>
    </GemTooltips.Provider>
  );
}

/**
 * The options a player picks one of, a row each with its number in a box, as the game draws them: the picked one lit, the
 * others dimmed. Without the game's art the number is text.
 */
function Options({ options: { items, art }, data, artUrl }: { options: TooltipOptions; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  return (
    <ol className="poe2-tooltip__options" style={OPTIONS}>
      {items.map(({ number, picked, lines }) => {
        const sprite = (picked ? art?.numbersPicked : art?.numbers)?.[number - 1];
        // On the art alone: a filter over the row would dim the popup of a word in it too.
        const dimmed = picked ? {} : OPTION_DIMMED;
        const drawn = (image: string): CSSProperties => ({ ...BAND, backgroundImage: `url("${artUrl(image)}")` });

        return (
          <li key={number} className="poe2-tooltip__option" data-picked={picked} style={OPTION}>
            {art && <span aria-hidden className="poe2-tooltip__option-row" style={{ ...OPTION_ROW, ...drawn(art.row), ...dimmed }} />}
            <span
              className="poe2-tooltip__option-number"
              style={{ ...OPTION_NUMBER, ...(art ? drawn(picked ? art.numberFramePicked : art.numberFrame) : {}), ...dimmed }}
            >
              {sprite ? <img alt={String(number)} src={artUrl(sprite)} style={OPTION_NUMBER_IMAGE} /> : number}
            </span>
            <div style={OPTION_LINES}>
              {lines.map((line, index) => (
                <LineView key={index} line={line} data={data} artUrl={artUrl} />
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The tick by a supported box's title (where no box art draws it) and by a further skill under a row; the cross by an unsupported box's. */
const TICK = '\u2714';
const CROSS = '\u2715';

/**
 * A support gem's skill boxes side by side and of one height, as the game draws them under its tooltip: each box's title
 * with its tick or cross, a row per skill with its icon on its square, every other row a shade lighter, and under a row
 * each further skill the support takes, on its branch line. With the game's art (`panel.art`) the box, its title bar and
 * its mark are the game's; without it, a plain border and the marks as text.
 */
function Panels({ panels, data, artUrl }: { panels: readonly TooltipPanel[]; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  return (
    <div className="poe2-tooltip__panels" style={PANELS}>
      {panels.map((panel, index) => {
        const art = panel.art;
        const mark = (
          <span aria-hidden style={{ color: spanColour(panel.title[0]?.colour ?? '', data) }}>
            {panel.supported ? TICK : CROSS}
          </span>
        );

        return (
          <section key={index} className="poe2-tooltip__panel" data-supported={panel.supported} style={art ? PANEL_ART : PANEL}>
            {art && <div aria-hidden className="poe2-tooltip__panel-box" style={{ ...BOX, borderImageSource: `url("${artUrl(art.box)}")` }} />}
            <div className="poe2-tooltip__panel-title" style={art ? PANEL_TITLE_ART : PANEL_TITLE}>
              {!art && mark}
              <LineView line={panel.title} data={data} artUrl={artUrl} />
            </div>
            <ul style={PANEL_ROWS}>
              {panel.rows.map((row, rowIndex) => (
                <li key={rowIndex} className="poe2-tooltip__panel-row" style={rowIndex % 2 === 1 ? { ...PANEL_ROW_ITEM, ...STRIPE } : PANEL_ROW_ITEM}>
                  <div style={PANEL_ROW}>
                    <span aria-hidden style={PANEL_ICON}>
                      {row.icon && <img alt="" src={artUrl(row.icon)} style={art ? PANEL_ICON_IMAGE : PANEL_ICON_IMAGE_PLAIN} />}
                      {art && <span className="poe2-tooltip__panel-icon-frame" style={{ ...ICON_FRAME, borderColor: spanColour(row.name[0]?.colour ?? '', data) }} />}
                    </span>
                    <LineView line={row.name} data={data} artUrl={artUrl} />
                  </div>
                  {row.grantedSkills.map((skill, skillIndex) => {
                    const last = skillIndex === row.grantedSkills.length - 1;

                    return (
                      <div key={skillIndex} className="poe2-tooltip__panel-granted" style={PANEL_GRANTED}>
                        {art ? (
                          <img aria-hidden alt="" src={artUrl(last ? art.lastBranch : art.branch)} style={PANEL_ICON} />
                        ) : (
                          <span aria-hidden>{last ? '\u2514' : '\u251c'}</span>
                        )}
                        <span aria-hidden style={{ color: spanColour(panel.title[0]?.colour ?? '', data) }}>{TICK}</span>
                        <LineView line={skill} data={data} artUrl={artUrl} />
                      </div>
                    );
                  })}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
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
        <Lines lines={section} style={style} data={data} artUrl={artUrl} />
      </div>
    );
  });
}

/** What lies round a line: whether a label or a band is at one of its edges and whether a band is behind it, its own or its block's. */
interface Surroundings {
  edged?: boolean;
  banded?: boolean;
}

/**
 * Lines of a section, one under another. Those a band or a label is for together (`Span.lines`) are in a block of their
 * own, which it is placed against: its height is the lines', however many rows each wraps to.
 */
function Lines({
  lines,
  style,
  first = 0,
  edged = false,
  banded = false,
  data,
  artUrl,
}: Surroundings & {
  lines: readonly Line[];
  style: SectionStyle | undefined;
  /** The place of the first of them in their section. */
  first?: number;
  data: TooltipData;
  artUrl: TooltipViewProps['artUrl'];
}): ReactNode {
  const drawn: ReactNode[] = [];
  let next = 0;

  while (next < lines.length) {
    const line = lines[next]!;
    const place = first + next;
    const height = Math.min(lines.length - next, Math.max(1, ...line.map(spanLines)));

    if (height === 1) {
      drawn.push(<LineView key={place} line={line} data={data} artUrl={artUrl} band={lineBand(style, place, artUrl)} isStat={style?.band !== undefined} edged={edged} banded={banded} />);
    } else {
      const over = line.filter((span) => spanLines(span) >= height);
      const within = { edged: edged || over.some(isAtEdge), banded: banded || over.some(isBand) };

      drawn.push(
        <div key={place} className="poe2-tooltip__block" style={PLACED}>
          <LineEdges spans={over} banded={within.banded} data={data} artUrl={artUrl} />
          <Lines lines={[line.filter((span) => !over.includes(span)), ...lines.slice(next + 1, next + height)]} style={style} first={place} {...within} data={data} artUrl={artUrl} />
        </div>,
      );
    }

    next += height;
  }

  return drawn;
}

const spanLines = (span: Span): number => span.lines ?? 1;
const isBand = (span: Span): boolean => span.band !== undefined;
const isAtEdge = (span: Span): boolean => span.edge !== undefined;
const isLabel = (span: Span): boolean => isAtEdge(span) && !isBand(span);

/** The bands and the labels at the ends of a line or of a block of lines. */
function LineEdges({ spans, banded, data, artUrl }: { spans: readonly Span[]; banded: boolean; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  return (
    <>
      {spans.filter(isBand).flatMap(({ band, edge }, index) => {
        const width = band === data.art.item?.modBand ? MOD_BAND_WIDTH : BAND_WIDTH;
        const end = { ...width, borderImageSource: `url("${artUrl(band!)}")` };

        return [
          edge !== 'right' && <span key={`left${index}`} aria-hidden className="poe2-tooltip__band" style={{ ...BAND_LEFT, ...end, ...(edge && OVER_BANDS) }} />,
          edge !== 'left' && <span key={`right${index}`} aria-hidden className="poe2-tooltip__band" style={{ ...BAND_RIGHT, ...end }} />,
        ];
      })}
      {spans.filter(isLabel).map((span, index) => (
        <span
          key={`edge${index}`}
          className={`poe2-tooltip__edge poe2-tooltip__edge--${span.edge}`}
          style={{ ...spanStyle(span, data), ...(span.edge === 'left' ? EDGE_LEFT : EDGE_RIGHT), ...(!banded && EDGE_BOX) }}
        >
          {span.text}
        </span>
      ))}
    </>
  );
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
              {frame && <img aria-hidden alt="" src={artUrl(frame.left)} style={CAP} />}
              <span style={frame ? { ...TAB_LABEL, ...UNDER_CAPS, backgroundImage: `url("${artUrl(frame.middle)}")` } : TAB_LABEL}>
                <LineView line={item.label} data={data} artUrl={artUrl} />
              </span>
              {frame && <img aria-hidden alt="" src={artUrl(frame.right)} style={CAP} />}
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
  const isGem = useContext(Frame) === 'gem';

  if (before === 'none') {
    return null;
  }

  if (before === 'line') {
    return <div className="poe2-tooltip__gap" style={EMPTY_LINE} />;
  }

  if (before === 'gap' || !separator) {
    return <div className="poe2-tooltip__gap" style={isGem ? GEM_GAP : GAP} />;
  }

  return <div aria-hidden className="poe2-tooltip__separator" style={{ ...SEPARATOR, ...(isGem && GEM_SEPARATOR), backgroundImage: `url("${artUrl(separator)}")` }} />;
}

/** The band behind a line: every other line of a section that has one, the second first. */
function lineBand(style: SectionStyle | undefined, index: number, artUrl: TooltipViewProps['artUrl']): string | undefined {
  return style?.band && index % 2 === 1 ? artUrl(style.band) : undefined;
}

function PinButton({
  pinned,
  onToggle,
  header,
  art,
  artUrl,
}: {
  pinned: boolean;
  onToggle: () => void;
  /** The height of the header where it has a symbol the pin is to stay off, else `null`. */
  header: string | null;
  art: TooltipData['art']['pin'];
  artUrl: TooltipViewProps['artUrl'];
}) {
  const small = header === null ? null : pinBesideSymbol(header);

  return (
    <button
      type="button"
      className="poe2-tooltip__pin"
      aria-label={pinned ? 'Close' : 'Pin'}
      aria-pressed={pinned}
      onClick={onToggle}
      style={{ ...PIN, ...small?.button, backgroundImage: `url("${artUrl(art.background)}")` }}
    >
      {/* The 4K sprites where the data has them: outlined, as GGG's web tree draws them. */}
      <img aria-hidden alt="" src={artUrl(pinned ? (art.close4k ?? art.close) : (art.pin4k ?? art.pin))} style={small?.icon ?? PIN_ICON} />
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
/** A title's line, in a box with the text's size before the scale: the app's title size is right in `em` as in `px`. */
function Title({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div style={UNSCALED}>
      <div className={className ? `poe2-tooltip__title ${className}` : 'poe2-tooltip__title'} style={{ ...TITLE, ...style }}>
        {children}
      </div>
    </div>
  );
}

function Banner({ tooltip, banner, data, artUrl }: { tooltip: Tooltip; banner: string; data: TooltipData; artUrl: TooltipViewProps['artUrl'] }) {
  return (
    <div className="poe2-tooltip__header" style={{ ...BANNER, backgroundImage: `url("${artUrl(banner)}")` }}>
      {tooltip.icon && (
        <span className="poe2-tooltip__icon" style={{ ...ICON, backgroundImage: `url("${artUrl(tooltip.icon.frame)}")` }}>
          <img aria-hidden alt="" src={artUrl(tooltip.icon.image)} style={ICON_IMAGE} />
        </span>
      )}
      <div>
        <Title style={{ justifyContent: 'flex-start' }}>
          <LineView line={tooltip.title} data={data} artUrl={artUrl} style={TITLE_LINE} />
        </Title>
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
    <Title>
      <LineView line={tooltip.title} data={data} artUrl={artUrl} style={CENTRED_TITLE_LINE} />
      {tooltip.anointment.length > 0 && <Anointment items={tooltip.anointment} artUrl={artUrl} />}
    </Title>
  );

  if (!tooltip.header) {
    return <div className="poe2-tooltip__header" style={PLAIN_HEADER}>{title}</div>;
  }

  const { left, middle, right } = tooltip.header;
  // A second line under the title, in the header made for two: a rare item's base under its name.
  const second = tooltip.subtitle && (
    <Title className="poe2-tooltip__subtitle">
      <LineView line={tooltip.subtitle} data={data} artUrl={artUrl} style={CENTRED_TITLE_LINE} />
    </Title>
  );

  return (
    <div className="poe2-tooltip__header" style={second ? DOUBLE_HEADER : HEADER}>
      <Cap side="left" image={left} symbol={tooltip.symbol} artUrl={artUrl} />
      <div style={{ ...MIDDLE, ...(second && TWO_LINES), backgroundImage: `url("${artUrl(middle)}")` }}>
        {title}
        {second}
      </div>
      <Cap side="right" image={right} symbol={tooltip.symbol} artUrl={artUrl} />
    </div>
  );
}

/** A header's cap, with the tooltip's symbol over its ornament when it has one. */
function Cap({ side, image, symbol, artUrl }: { side: 'left' | 'right'; image: string; symbol: string | undefined; artUrl: TooltipViewProps['artUrl'] }) {
  const cap = (style: CSSProperties) => <img aria-hidden alt="" src={artUrl(image)} style={style} />;

  if (symbol === undefined) {
    return cap(CAP);
  }

  return (
    <span aria-hidden className="poe2-tooltip__cap" style={CAP_WITH_SYMBOL}>
      {cap(CAP_IMAGE)}
      <img alt="" className="poe2-tooltip__symbol" src={artUrl(symbol)} style={side === 'left' ? SYMBOL_LEFT : SYMBOL_RIGHT} />
    </span>
  );
}

/** What the "(?)" after a line that is no known modifier (`Span.unrecognised`) says in its popup, under the pointer or on a tap. */
const UNRECOGNISED: Tooltip = {
  frame: null,
  header: null,
  title: [{ text: 'Not a known modifier of the game', colour: 'skillpopuptitle' }],
  sections: [],
  anointment: [],
  align: 'center',
};

const UNRECOGNISED_MARK: CSSProperties = { color: 'var(--poe2-tooltip-unrecognised-colour, #aaaaaa)' };

function LineView({
  line,
  data,
  artUrl,
  band,
  isStat = false,
  edged = false,
  banded = false,
  style: own,
}: Surroundings & {
  line: Line;
  data: TooltipData;
  artUrl: TooltipViewProps['artUrl'];
  band?: string | undefined;
  /** Of a section whose lines are banded, itself or not: a stat of a gem. */
  isStat?: boolean;
  /** The line's own style over the body's: a title's. */
  style?: CSSProperties;
}) {
  const gemTooltip = useContext(GemTooltips);

  if (line.length === 0) {
    return <div className="poe2-tooltip__line" style={GAP} />;
  }

  const edges = line.filter((span) => isBand(span) || isLabel(span));
  const onBand = banded || edges.some(isBand);
  const base = own ? { ...LINE, ...own } : LINE;
  const style = { ...base, ...(isStat && STAT_LINE), ...(band && { ...BAND, backgroundImage: `url("${band}")` }) };
  const text = line.filter((span) => !edges.includes(span)).map((span, index) =>
    span.item ? (
      <ItemName key={index} span={span} icon={artUrl(span.item.icon)} data={data} />
    ) : span.image ? (
      <img key={index} aria-hidden alt="" className="poe2-tooltip__image" src={artUrl(span.image)} style={span.imageHeight === undefined ? INLINE_IMAGE : { ...INLINE_IMAGE, height: `${span.imageHeight}em` }} />
    ) : span.keyword ? (
      <PopupLink
        key={index}
        word={linkedWord(span, data)}
        popup={() => <TooltipView tooltip={buildTooltip({ kind: 'keyword', id: span.keyword! }, data)} data={data} artUrl={artUrl} />}
      />
    ) : span.gem && gemTooltip ? (
      <PopupLink key={index} word={linkedWord(span, data)} popup={() => gemPopup(gemTooltip(span.gem!), data)} />
    ) : (
      <span key={index} style={spanStyle(span, data)}>
        {span.text}
      </span>
    ),
  );

  const mark = line.some((span) => span.unrecognised) && (
    <>
      {' '}
      <PopupLink
        className="poe2-tooltip__unrecognised"
        word={<span style={UNRECOGNISED_MARK}>(?)</span>}
        popup={() => <TooltipView tooltip={UNRECOGNISED} data={data} artUrl={artUrl} />}
      />
    </>
  );

  return (
    <div className="poe2-tooltip__line" style={{ ...style, ...(edges.length > 0 && PLACED), ...((edged || edges.some(isAtEdge)) && EDGED) }}>
      <LineEdges spans={edges} banded={onBand} data={data} artUrl={artUrl} />
      {onBand ? <span style={OVER_BAND}>{text}{mark}</span> : <>{text}{mark}</>}
    </div>
  );
}

/** An item's name with its icon before it. A line may break inside the name, but not between the icon and its first word. */
function ItemName({ span, icon, data }: { span: Span; icon: string; data: TooltipData }) {
  const first = /^\S*/.exec(span.text)![0];
  const style = spanStyle(span, data);

  return (
    <>
      <span style={NO_BREAK}>
        <img aria-hidden alt="" className="poe2-tooltip__item" src={icon} style={ITEM_ICON} />
        <span style={style}>{first}</span>
      </span>
      <span style={style}>{span.text.slice(first.length)}</span>
    </>
  );
}

/** A gem's tooltip as a popup draws it, or nothing while the app has none to show. */
function gemPopup(popup: GemPopup | null, data: TooltipData): ReactNode {
  return popup === null ? null : <TooltipView tooltip={popup.tooltip} data={data} artUrl={popup.artUrl} />;
}

/** A linked word as the game writes it: underlined, in its colour. */
const linkedWord = (span: Span, data: TooltipData): ReactNode => <span style={{ ...spanStyle(span, data), ...UNDERLINE }}>{span.text}</span>;

/**
 * A word with a popup (a keyword, a gem's skill, the mark of a line that is no known modifier), open while the pointer or
 * the focus is on it, or on the popup: a tap gives it the focus. A popup with nothing to show (a gem the app has not loaded
 * yet) is not drawn.
 */
function PopupLink({ word: shownWord, popup: content, className = 'poe2-tooltip__keyword' }: { word: ReactNode; popup: () => ReactNode; className?: string }) {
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

  const shown = open ? content() : null;
  const drawn = shown !== null;

  // Measured once as it is drawn below the word (as it opens, or when what it shows arrives), then moved to stay in the
  // part of the window the tooltip is seen in.
  useLayoutEffect(() => {
    if (drawn && popup.current && word.current) {
      setPlacement(placePopup(popup.current.getBoundingClientRect(), word.current.getBoundingClientRect(), clipBounds(word.current)));
    }
  }, [drawn]);

  useEffect(() => () => clearTimeout(closing.current), []);

  return (
    <span
      ref={word}
      className={className}
      tabIndex={0}
      style={KEYWORD}
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={show}
      onBlur={blur}
    >
      {shownWord}
      {drawn && (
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
          {shown}
        </span>
      )}
    </span>
  );
}

/** A size of a tooltip at the app's `--poe2-tooltip-scale`: a length in `px` or `rem`, as `em` follows the text, which is scaled already. */
const scaled = (size: string): string => `calc(${size} * var(--poe2-tooltip-scale, 1))`;

/** A size the app may set, at the scale. Its default is in `em`, which the scale is taken out of first. */
const scaledOr = (variable: string, size: string): string => scaled(`var(${variable}, calc(${size} / var(--poe2-tooltip-scale, 1)))`);

/**
 * An underline as the game draws it: further below the letters than a browser's own (on the game's tooltips about a
 * quarter of a capital's height below the baseline) and as thick as two pixels of the game's text.
 */
const UNDERLINE: CSSProperties = {
  textDecoration: 'underline',
  textUnderlineOffset: 'var(--poe2-tooltip-underline-offset, 0.16em)',
  textDecorationThickness: 'var(--poe2-tooltip-underline-thickness, 0.08em)',
};

function spanStyle(span: Span, data: TooltipData): CSSProperties {
  return {
    color: spanColour(span.colour, data),
    ...(span.underline ? UNDERLINE : {}),
    ...(span.italic ? { fontStyle: 'italic' } : {}),
    ...(span.bold ? { fontWeight: 'bold' } : {}),
  };
}


/** The game's text, as a tooltip and a TooltipText set it. */
const TEXT: CSSProperties = {
  fontFamily: 'var(--poe2-tooltip-font, serif)',
  // Unset, the size is inherited from the page, as for any element.
  fontSize: 'var(--poe2-tooltip-font-size)',
  lineHeight: 1.3,
  // Fontin's Italic, Bold and SmallCaps cuts have no glyph for the "ffi" ligature a browser sets by default: "Suffix"
  // would read "Su x". The game's text sets none.
  fontVariantLigatures: 'no-common-ligatures',
};

/**
 * How far apart a tooltip's lines are, against the size of its text, measured on the game's (1.0.1.2.2): an item's and an
 * augment's, a gem's, a passive's. A keyword's popup was not measured.
 */
const LINE_HEIGHTS = { item: 1.18, gem: 1.35, passive: 1.14 } as const;

function lineHeightOf({ frame }: Tooltip): string | number {
  if (frame === null) {
    return TEXT.lineHeight!;
  }

  return `var(--poe2-tooltip-line-height, ${LINE_HEIGHTS[frame === 'item' || frame === 'gem' ? frame : 'passive']})`;
}

/**
 * How wide a tooltip gets before its lines wrap. A passive's was measured on the game's Atlas (1.0.1.2.3): of its lines and
 * options the longest whole one is 43 times the text's size, and a word more wraps. The sides add 2em.
 */
function maxWidthOf({ frame }: Tooltip): string {
  return scaledOr('--poe2-tooltip-max-width', frame === null || frame === 'item' || frame === 'gem' ? '32em' : '45em');
}

/** As wide as its text, up to {@link maxWidthOf}. */
const ROOT: CSSProperties = {
  ...TEXT,
  position: 'relative',
  background: 'var(--poe2-tooltip-background, rgba(0, 0, 0, 0.85))',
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
  fontSize: scaled('var(--poe2-tooltip-font-size, 1rem)'),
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
  width: scaled('var(--poe2-tooltip-pin-size, 24px)'),
  height: scaled('var(--poe2-tooltip-pin-size, 24px)'),
  padding: 0,
  border: 0,
  display: 'grid',
  placeItems: 'center',
  backgroundColor: 'transparent',
  backgroundSize: '100% 100%',
  cursor: 'pointer',
};

const PIN_ICON: CSSProperties = { width: '83%', height: '83%' };

/**
 * The pin on a header with a symbol, drawn as small as the game draws it, 26% of the header's height, so that it stays off
 * the symbol. The button under it keeps its size, to be hit as easily.
 */
function pinBesideSymbol(header: string): { button: CSSProperties; icon: CSSProperties } {
  const part = (share: number): string => `calc(${header} * ${share})`;

  return {
    button: { placeItems: 'start end', backgroundSize: `${part(0.26)} ${part(0.26)}`, backgroundPosition: 'top right', backgroundRepeat: 'no-repeat' },
    icon: { width: part(0.216), height: part(0.216), margin: part(0.022) },
  };
}

const HEADER_HEIGHT = scaled('var(--poe2-tooltip-header-height, 44px)');
const DOUBLE_HEADER_HEIGHT = scaled('var(--poe2-tooltip-header-double-height, 64px)');

const HEADER: CSSProperties = { display: 'flex', height: HEADER_HEIGHT };

/** The header made for a two-line title: a rare's or a unique's name over its base. */
const DOUBLE_HEADER: CSSProperties = { display: 'flex', height: DOUBLE_HEADER_HEIGHT };

const TWO_LINES: CSSProperties = { flexDirection: 'column', lineHeight: 1.03 };

const PLAIN_HEADER: CSSProperties = { padding: '0.5em 1em 0' };

/**
 * A cap of a three-part header or tab, drawn over the strip between the caps: scaled, a cap's width comes out at a part of
 * a pixel, and the seam would show the dark under it as a thin line.
 */
const CAP: CSSProperties = { height: '100%', width: 'auto', flexShrink: 0, position: 'relative', zIndex: 1 };

/** The same cap with a symbol placed over it. */
const CAP_WITH_SYMBOL: CSSProperties = { ...CAP, display: 'flex' };

const CAP_IMAGE: CSSProperties = { height: '100%', width: 'auto' };

/**
 * The symbol as the game's screenshots have it: 44 units tall on a header of 88, level with its middle, and its own
 * middle 25 units in from the tooltip's edge, on a cap 71 wide.
 */
const SYMBOL: CSSProperties = { position: 'absolute', top: '25%', height: '50%', width: 'auto', maxWidth: 'none' };

const SYMBOL_LEFT: CSSProperties = { ...SYMBOL, left: '35.2%', transform: 'translateX(-50%)' };

const SYMBOL_RIGHT: CSSProperties = { ...SYMBOL, right: '35.2%', transform: 'translateX(50%)' };

/** The middle strip reaches a pixel under each cap, so no seam is left between them at any scale. */
const UNDER_CAPS: CSSProperties = { margin: '0 -1px' };

const MIDDLE: CSSProperties = {
  ...UNDER_CAPS,
  flex: 1,
  // Room between the title and the caps, as the game keeps it: a short name never touches their ornament.
  paddingInline: 'var(--poe2-tooltip-title-padding, 1.5em)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  // Its pattern repeats at its own size from the left cap on, as the game draws it.
  backgroundSize: 'auto 100%',
  backgroundRepeat: 'repeat-x',
};

const BELOW: PopupPlacement = { shiftX: 0, above: false };

const UNSCALED: CSSProperties = { fontSize: 'calc(1em / var(--poe2-tooltip-scale, 1))' };

const TITLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.6em',
  fontSize: scaled('var(--poe2-tooltip-title-size, 1.2em)'),
};

/**
 * A title's text. A long name breaks onto a second line, each line centred under the other, so the tooltip keeps the
 * width the app gives it; `--poe2-tooltip-title-white-space: nowrap` keeps it on one line, as the game does (its
 * tooltip grows as wide as the name).
 */
const TITLE_LINE: CSSProperties = { whiteSpace: 'var(--poe2-tooltip-title-white-space, pre-line)' as CSSProperties['whiteSpace'] };

const CENTRED_TITLE_LINE: CSSProperties = { ...TITLE_LINE, textAlign: 'center' };

const ANOINTMENT: CSSProperties = { display: 'inline-flex', gap: '0.15em' };

const ANOINTMENT_ICON: CSSProperties = { height: '1.3em', width: 'auto', cursor: 'pointer' };

const BODY: CSSProperties = { padding: '0.5em 1em 0.75em' };

/** The room between a tooltip's header and its first line, measured on the game's: an item's, a passive's, one's with options. */
function bodyTopOf({ frame, options }: Tooltip): string {
  if (frame === null || frame === 'gem') {
    return '0.5em';
  }

  return frame === 'item' ? '0.38em' : options ? '0.74em' : '1.2em';
}

/**
 * A length of the game's UI art, a pixel of it, in the tooltip's own units. The game draws the art of a box a pixel a
 * unit (its title bar and its cross come out to the pixel at one scale in its screenshots), and its text there, Fontin
 * SmallCaps, with capitals 16 units tall: 0.714 of the font size, so a unit is 1/22.6 of it. The boxes keep the game's
 * proportions at any size. The layout file's font size (`NormalSC`, 33 in `metadata/ui/uisettings.xml`) is not in
 * these units. The spacing, which no file holds (the client lays the tooltip out itself), is measured from the game's
 * screenshots in this unit.
 */
function unit(units: number): string {
  return `${+(units / 22.6).toFixed(4)}em`;
}

/** Out in the body's padding, near the tooltip's edge. The sizes of the options are measured from the game's screenshots. */
const OPTIONS: CSSProperties = { listStyle: 'none', margin: '0.2em -0.64em 0', padding: 0, display: 'grid', gap: '0.22em', textAlign: 'left' };

const OPTION: CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: '0.22em',
  minHeight: '2.07em',
  padding: '0.12em 0.4em 0.12em 0.18em',
  boxSizing: 'border-box',
};

/** The row's art, behind the number and the lines: they are positioned after it, with no layer of their own that would hold a popup in. */
const OPTION_ROW: CSSProperties = { position: 'absolute', inset: 0 };

/** The art of an option not picked: half as saturated and a shade darker, as measured. */
const OPTION_DIMMED: CSSProperties = { filter: 'var(--poe2-tooltip-option-dimmed, saturate(0.5) brightness(0.8))' };

const OPTION_NUMBER: CSSProperties = {
  position: 'relative',
  width: '1.62em',
  height: '1.62em',
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const OPTION_LINES: CSSProperties = { position: 'relative' };

const OPTION_NUMBER_IMAGE: CSSProperties = { width: '90%', height: '90%' };

/** The boxes side by side, both as tall as the taller one, 20 units apart, as the game draws them. */
const PANELS: CSSProperties = { display: 'flex', gap: unit(20), padding: `${unit(6)} 1em 1em`, alignItems: 'stretch' };

const PANEL: CSSProperties = {
  flex: '1 1 0',
  minWidth: 0,
  border: 'var(--poe2-tooltip-panel-border, 1px solid rgba(111, 154, 152, 0.45))',
  fontVariant: 'small-caps',
  textAlign: 'left',
};

/** A box drawn with the game's art. */
const PANEL_ART: CSSProperties = { position: 'relative', isolation: 'isolate', flex: '1 1 0', minWidth: 0, fontVariant: 'small-caps', textAlign: 'left' };

/**
 * The box's art behind its content, in nine slices of the extractor's cut (480 x 80): its corners as they are (the
 * left ones with the tick or cross), the title bar and the frame stretched, the body filled. The art's soft shadow, 10
 * units round its frame line, lies outside the box (`border-image-outset`), so the box's edge is the frame's line.
 */
const BOX: CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: -1,
  pointerEvents: 'none',
  borderStyle: 'solid',
  borderWidth: 0,
  borderImageSlice: '40 11 10 42 fill',
  borderImageWidth: [40, 11, 10, 42].map(unit).join(' '),
  borderImageOutset: [10, 10, 9, 10].map(unit).join(' '),
  borderImageRepeat: 'stretch',
};

const PANEL_TITLE: CSSProperties = { display: 'flex', gap: '0.4em', padding: '0.2em 0.5em', borderBottom: 'var(--poe2-tooltip-panel-border, 1px solid rgba(111, 154, 152, 0.45))' };

/** The title on the art's title bar, the 30 units from its top line to its bottom one, 42 units in, past the mark. */
const PANEL_TITLE_ART: CSSProperties = { display: 'flex', alignItems: 'center', minHeight: unit(30), paddingLeft: unit(42), lineHeight: 1 };

/** The rows, 5 units under the title bar and 7 above the box's bottom. */
const PANEL_ROWS: CSSProperties = { listStyle: 'none', margin: 0, padding: `${unit(5)} 0 ${unit(7)}` };

/** A row 34 units tall: the 30-unit icon square, 2 units over and under it, 4 units in from the box's line. */
const PANEL_ROW_ITEM: CSSProperties = { padding: `${unit(2)} ${unit(4)}`, lineHeight: 1 };

/** Every other row a shade lighter: #161616 in the game's screenshots, the other rows its box's body (#0a0a0a). */
const STRIPE: CSSProperties = { background: 'var(--poe2-tooltip-panel-stripe, #161616)' };

/** The icon square (or a further skill's branch line) and the name, 7 units apart. */
const PANEL_ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: unit(7) };

/** A further skill under its row, on its branch line where the icon square would be, as one more row. */
const PANEL_GRANTED: CSSProperties = { ...PANEL_ROW, paddingTop: unit(4) };

/** The 30-unit place of a skill's icon. */
const PANEL_ICON: CSSProperties = {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: unit(30),
  height: unit(30),
  flexShrink: 0,
};

/** The icon out to the square's line, the 26 units from its second to its twenty-eighth. */
const PANEL_ICON_IMAGE: CSSProperties = { width: unit(26), height: unit(26), objectFit: 'cover' };

/**
 * The frame round the icon, on its edge pixel, where the game's square (`SupportableSkillIconBg`) has its line, 2 units
 * in. The game draws it in the colour of the skill's name (its screenshots: both `#847b61`), not the square's own dark
 * gold, so it takes the name's colour.
 */
const ICON_FRAME: CSSProperties = { position: 'absolute', inset: unit(2), border: `${unit(1)} solid`, pointerEvents: 'none' };

/** Without the game's square, the icon takes it all. */
const PANEL_ICON_IMAGE_PLAIN: CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' };

/**
 * The frame round the whole tooltip (`HoverFrameGem`, 60 x 60) in nine slices of 17 units: its soft shadow outside the
 * tooltip, its line on the tooltip's edge, its middle open.
 */
const BORDER: CSSProperties = {
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  borderStyle: 'solid',
  borderWidth: 0,
  borderImageSlice: 17,
  borderImageWidth: unit(17),
  borderImageOutset: `var(--poe2-tooltip-border-outset, ${unit(13)})`,
  borderImageRepeat: 'stretch',
};

/** The game's inline image in a line (`<<support_context_spell>>`), as tall as the text. */
/** An image in a line of text: inline even under a page's reset that makes every image a block (Tailwind's preflight). */
const INLINE_IMAGE: CSSProperties = { display: 'inline', height: '1em', width: 'auto', verticalAlign: '-0.1em' };

/**
 * The icon of an item before its name: larger than the line, which it leaves as tall as it is. Measured on a picture of the
 * game, like the text it stands by.
 */
const ITEM_ICON: CSSProperties = { display: 'inline', height: '1.36em', width: 'auto', marginBlock: '-0.2em', verticalAlign: '-0.17em' };

const NO_BREAK: CSSProperties = { whiteSpace: 'nowrap' };

/** A line keeps a line break in its text: a stat the game words over two lines. */
/** A line keeps its own breaks; `--poe2-tooltip-line-white-space: nowrap` keeps each on one line (a list of mods). */
const LINE: CSSProperties = { whiteSpace: 'var(--poe2-tooltip-line-white-space, pre-line)' as CSSProperties['whiteSpace'] };

/** A gem's stats are a little apart, a wrapped one's own lines are not. */
const STAT_LINE: CSSProperties = { paddingBlock: '0.085em' };

const BAND: CSSProperties = { backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat' };

/** What a band or a label is placed against: a line, or a block of them. */
const PLACED: CSSProperties = { position: 'relative' };

/**
 * One end of a band, out in the body's padding to the tooltip's edge, as tall as its lines. Drawn in slices, as the game
 * draws it: the line round it stays as thin as it is behind any number of lines.
 */
const BAND_END: CSSProperties = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  pointerEvents: 'none',
  borderStyle: 'solid',
  borderWidth: 0,
  borderImageSlice: '1 1 1 0 fill',
  borderImageWidth: '1px 1px 1px 0',
};

/** 140 units wide on a line of 33 in the game's screenshots, 4.23 times the height of an item's line. */
const BAND_WIDTH: CSSProperties = { width: scaledOr('--poe2-tooltip-band-width', '5em') };

/** The dark band of every mod: 84 units on the same line. */
const MOD_BAND_WIDTH: CSSProperties = { width: scaledOr('--poe2-tooltip-mod-band-width', '3em') };

/** The left end is the right one turned by half a turn, not mirrored: its ornament is at the bottom, as in the game. */
const BAND_LEFT: CSSProperties = { ...BAND_END, left: '-1em', transform: 'rotate(180deg)' };

const BAND_RIGHT: CSSProperties = { ...BAND_END, right: '-1em' };

/** A group's band at the left lies over a desecrated mod's, as in the game, and under the labels and a word's popup. */
const OVER_BANDS: CSSProperties = { zIndex: 1 };

/** The text over the band: positioned after it, with no layer of its own that would hold a popup in. */
const OVER_BAND: CSSProperties = { position: 'relative' };

/**
 * A line with a label or a band at one of its edges (an item's advanced view), its own or its block's: a margin kept free
 * on both sides, so neither covers the text and the text stays centred, as the game keeps them in a column of their own.
 */
const EDGED: CSSProperties = { paddingInline: '3.5em' };

/**
 * A label at a line's edge, out in the body's padding (-1.6em of its own size is near the tooltip's edge), in small type,
 * as the game sets "Prefix" at the left and a mod's tier ("T1") at the right.
 */
const EDGE: CSSProperties = {
  position: 'absolute',
  zIndex: 1,
  fontSize: '0.69em',
  lineHeight: 1,
  whiteSpace: 'nowrap',
  padding: '0.2em 0.35em',
};

/** The dark box of a label with no band behind it: readable over whatever shows through the tooltip's background. */
const EDGE_BOX: CSSProperties = { background: 'var(--poe2-tooltip-edge-background, rgba(0, 0, 0, 0.6))' };

/** "Prefix": level with the line's top, as the game sets it. */
const EDGE_LEFT: CSSProperties = { ...EDGE, left: '-1.6em', top: 0 };

/** A mod's tier: level with the middle of its lines. */
const EDGE_RIGHT: CSSProperties = { ...EDGE, right: '-1.6em', top: '50%', transform: 'translateY(-50%)' };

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
  minHeight: HEADER_HEIGHT,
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
  width: scaledOr('--poe2-tooltip-icon-size', '3em'),
  height: scaledOr('--poe2-tooltip-icon-size', '3em'),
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
  backgroundSize: `100% ${scaled('var(--poe2-tooltip-tab-line-height, 3px)')}`,
  backgroundRepeat: 'no-repeat',
};

/** A tab: the game's corners and strip around its label, as tall as `--poe2-tooltip-tab-height`. */
const TAB: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'stretch',
  height: scaledOr('--poe2-tooltip-tab-height', '1.6em'),
  padding: 0,
  border: 0,
  font: 'inherit',
  background: 'none',
  cursor: 'pointer',
};

/** A closed tab's label, dimmed as the game dims it. */
const TAB_CLOSED: CSSProperties = { opacity: 'var(--poe2-tooltip-tab-closed-opacity, 0.65)' as unknown as number };

/** The left and right corner, as tall as the tab at their own proportions. */

const TAB_LABEL: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '0 0.15em',
  backgroundSize: '100% 100%',
  backgroundRepeat: 'no-repeat',
};

/**
 * The art between two sections. On an item it is all there is between them, measured on nine of the game's (1.0.1.2.2): 12.4 px
 * at a text of 25.
 */
const SEPARATOR: CSSProperties = {
  height: scaledOr('--poe2-tooltip-separator-height', '0.49em'),
  backgroundSize: 'contain',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat',
};

/** On a gem the lines come almost as close as in a section, the art between them over their own space. */
const GEM_SEPARATOR: CSSProperties = { margin: '-0.17em 0' };

/** The foot is a line apart from what is over it, measured on the game's. */
const FOOT: CSSProperties = { marginTop: '1.08em' };
const FOOT_UNDER_OPTIONS: CSSProperties = { marginTop: '1.37em' };

const GAP: CSSProperties = { height: '0.6em' };

const GEM_GAP: CSSProperties = { height: '0.15em' };

/** An empty line of the text, a gem's: no other tooltip has one. */
const EMPTY_LINE: CSSProperties = { height: `${LINE_HEIGHTS.gem}em` };

const KEYWORD: CSSProperties = { position: 'relative', cursor: 'help' };

const POPUP: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: '100%',
  // Above the pin button (1), which comes later in the tooltip.
  zIndex: 2,
  width: 'max-content',
  // A popup opened from the title would take the title's larger size: back to the tooltip's own, which the tooltip in it scales.
  fontSize: 'var(--poe2-tooltip-font-size, 1rem)',
  // Never wider than the window, less a margin each side: on a phone 28em is.
  maxWidth: `min(${scaled('var(--poe2-tooltip-popup-width, 28em)')}, calc(100vw - ${2 * EDGE_MARGIN}px))`,
  whiteSpace: 'normal',
  // A gap from the word, so a tap on the text beside it does not land on the popup.
  marginTop: scaled('var(--poe2-tooltip-popup-gap, 4px)'),
  // The popup covers the tooltip's own text, a nested one another popup's: its background is opaque, unless the app sets one.
  ['--poe2-tooltip-background' as string]: 'var(--poe2-tooltip-popup-background, #000)',
};

const POPUP_ABOVE: CSSProperties = {
  top: 'auto',
  bottom: '100%',
  marginTop: 0,
  marginBottom: scaled('var(--poe2-tooltip-popup-gap, 4px)'),
};
