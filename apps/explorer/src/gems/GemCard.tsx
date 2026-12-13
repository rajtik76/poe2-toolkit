import type { Gem, GemLevel, GemLevelScaling, GemStatLine, GemStatRange, GemTooltipArt } from '@poe2-toolkit/gem-extractor';
import type { CSSProperties } from 'react';
import { StatBlock } from '../inspector/StatBlock';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { Label } from '../ui/Label';
import { GemColorBadge } from './gemColor';
import { GemIcon } from './GemIcon';

export interface GemCardProps {
  gem: Gem;
  /** The level shown; absent for a gem the data has no levels for. */
  level: number | undefined;
  requirement: GemLevel | undefined;
  scaling: GemLevelScaling | undefined;
  qualityStats: readonly GemStatLine[];
  /** The quality bonus from 0 to 20 quality. */
  qualityRange: readonly string[];
  /** The stat lines over the gem's natural level range, when it has more than one level. */
  range: GemStatRange | undefined;
  /** The art every gem tooltip is drawn with. */
  tooltipArt: GemTooltipArt;
  artUrl: (reference: string) => string;
  /** Closes the card, back to every listed gem: the same as picking the bundle. */
  onClose: () => void;
}

/** Fields as the data names them, with their values as they are: null stays null. Compact ones share one row. */
function Fields({ label, fields, compact = false }: { label: string; fields: Record<string, unknown>; compact?: boolean }) {
  return (
    <div className={compact ? 'gem-fields compact' : 'gem-fields'}>
      <Label>{label}</Label>
      <dl>
        {Object.entries(fields).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{String(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const lines = (stats: readonly GemStatLine[]) => stats.map((stat) => stat.text);

/**
 * The gem as one card: its art, its words and its numbers at the picked level, drawn with the game's tooltip art.
 * Every value comes straight from the extractor's output; the card only lays it out.
 */
export function GemCard({ gem, level, requirement, scaling, qualityStats, qualityRange, range, tooltipArt, artUrl, onClose }: GemCardProps) {
  const numbers = scaling && {
    cost: scaling.cost,
    costs: scaling.costs.map((cost) => cost.text).join(', ') || null,
    costMultiplier: scaling.costMultiplier,
    reservationMultiplier: scaling.reservationMultiplier,
    castTime: scaling.castTime,
    cooldown: scaling.cooldown,
    reservation: scaling.reservation,
    spellCritChance: scaling.spellCritChance,
    attackCritChance: scaling.attackCritChance,
  };

  // The tooltip's own art goes where Path of Building draws it: the title bar behind the name (the lineage one for a
  // lineage gem), the fallback behind a gem with no hover image, the frame round the icon, the band behind every
  // other stat line. The stat band is a CSS variable, since the lines are the shared StatBlock's.
  const art = {
    '--gem-title': `url("${artUrl(gem.lineage ? tooltipArt.titleLineage : tooltipArt.title)}")`,
    '--gem-line-bg': `url("${artUrl(tooltipArt.statLineBg)}")`,
  } as CSSProperties;

  return (
    <article className="gem-card" style={art}>
      <img className="gem-hover" src={artUrl(gem.hoverImage ?? tooltipArt.hoverFallback)} alt="" />
      <header className="gem-card-head">
        <span className="gem-icon-framed">
          <GemIcon gem={gem} url={artUrl} />
          <img className="gem-icon-frame" src={artUrl(tooltipArt.iconFrame)} alt="" />
        </span>
        <div>
          <div className="badges">
            <Badge>{gem.kind}</Badge>
            <GemColorBadge color={gem.color} />
            {level !== undefined && <Badge>level {level}</Badge>}
            <Badge>max level {gem.maxLevel}</Badge>
          </div>
          <h2>{gem.name}</h2>
          {gem.tags.length > 0 && <p className="gem-tags">{gem.tags.join(', ')}</p>}
        </div>
        <IconButton label="Close the gem, back to all gems" onClick={onClose}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 2 L10 10 M10 2 L2 10" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </IconButton>
      </header>
      <img className="gem-separator" src={artUrl(tooltipArt.separator)} alt="" />
      {requirement && <Fields label={`Requires · level ${level}`} fields={{ ...requirement }} compact />}
      {numbers && <Fields label={`Numbers · level ${level}`} fields={numbers} />}
      {scaling && <StatBlock label="Stats · game text" stats={lines(scaling.stats)} />}
      {scaling?.additionalStatSets?.map((set) => (
        <StatBlock key={set.label} label={`${set.label} · game text`} stats={lines(set.stats)} />
      ))}
      <StatBlock label="Quality · at 20 · game text" stats={lines(qualityStats)} />
      <StatBlock label="Quality · 0-20 · game text" stats={qualityRange} />
      {range && (
        <>
          <StatBlock label={`Range · levels ${range.from}-${range.to} · game text`} stats={range.stats} />
          {range.additionalStatSets?.map((set) => (
            <StatBlock key={set.label} label={`${set.label} · levels ${range.from}-${range.to} · game text`} stats={set.stats} />
          ))}
        </>
      )}
      {gem.description !== null && <p className="gem-description">{gem.description}</p>}
    </article>
  );
}
