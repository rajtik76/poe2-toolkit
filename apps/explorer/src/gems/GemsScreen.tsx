import type { GemColor, GemKind } from '@poe2-toolkit/gem-extractor';
import { useMemo, useState } from 'react';
import { gemArtUrl } from '../data/gemBundle';
import type { GemSource } from '../data/gemBundle';
import { BarCell, SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { GemCard } from './GemCard';
import { GemGrid } from './GemGrid';
import { GemPanel } from './GemPanel';
import type { GemTooltipKit } from './GemPanel';
import { findGems, gemEntries, levelsOf, shownLevel, supportableGems, valuesOf } from './gemQuery';
import { GemSidebar } from './GemSidebar';
import type { GemPick } from './urlState';

export interface GemsScreenProps {
  source: GemSource;
  /** Where the gem bundle is served from; the PNGs sit in its `icons/`. */
  base: string;
  /** The pick from the URL on first render. */
  initialPick: GemPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: GemPick) => void;
  /** What the gem's tooltip is drawn with; null until tooltip-extractor's data loads. */
  tooltips: GemTooltipKit | null;
}

/** A set with the value added, or taken out when it was in. */
function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);

  if (!next.delete(value)) {
    next.add(value);
  }

  return next;
}

/** Every gem the extractor returns: the three maps under one key, and the icons. */
export function GemsScreen({ source, base, initialPick, onPick, tooltips }: GemsScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<ReadonlySet<GemKind>>(new Set());
  const [colors, setColors] = useState<ReadonlySet<GemColor>>(new Set());

  const entries = useMemo(() => gemEntries(source.gems), [source]);
  const listed = useMemo(() => findGems(entries, query, kinds, colors), [entries, query, kinds, colors]);
  const artUrl = useMemo(() => gemArtUrl(base), [base]);

  const gem = pick.gem === null ? undefined : source.gems[pick.gem];
  const requirement = pick.gem === null ? undefined : source.requirements[pick.gem];
  const scaling = pick.gem === null ? undefined : source.scaling[pick.gem];
  const levels = levelsOf(scaling, requirement);
  // The level asked for stays put, so a gem with fewer levels shows its nearest and the next one the asked level again.
  const level = shownLevel(levels, pick.level);
  const requirementAt = level === undefined ? undefined : requirement?.levels[level];
  const rule = gem?.supportRule ?? null;
  const supportable = useMemo(() => (rule ? supportableGems(entries, source.scaling, rule) : undefined), [entries, source, rule]);

  const select = (next: GemPick) => {
    setPick(next);
    onPick(next);
  };

  return (
    <SheetScreen
      bar={
        <SheetBar sheet="gems" stats={`${entries.length} gems`}>
          {gem && level !== undefined && (
            <BarCell>
              <Field label="Gem level">
                {(id) => (
                  <Select
                    value={String(level)}
                    options={levels.map((value) => ({ value: String(value), label: String(value) }))}
                    onChange={(value) => select({ gem: pick.gem, level: Number(value) })}
                    labelledBy={id}
                  />
                )}
              </Field>
            </BarCell>
          )}
        </SheetBar>
      }
      left={{
        label: 'gem list',
        content: (hide) => (
          <GemSidebar
            query={query}
            onQuery={setQuery}
            kinds={valuesOf(entries, (entry) => entry.kind)}
            pickedKinds={kinds}
            onToggleKind={(kind) => setKinds(toggled(kinds, kind))}
            colors={valuesOf(entries, (entry) => entry.color)}
            pickedColors={colors}
            onToggleColor={(color) => setColors(toggled(colors, color))}
            gems={listed}
            picked={pick.gem}
            onPick={(key) => select({ gem: key, level: pick.level })}
            artUrl={artUrl}
            onHide={hide}
          />
        ),
      }}
      canvas={
        <div className="gem-stage">
          {gem ? (
            <GemCard
              gem={gem}
              level={level}
              requirement={requirementAt}
              scaling={scaling?.levels.find((entry) => entry.level === level)}
              range={scaling?.range}
              grantedSkills={scaling?.grantedSkills ?? []}
              displayOrder={scaling?.displayOrder ?? [0]}
              tooltipArt={source.tooltipArt}
              artUrl={artUrl}
              onClose={() => select({ gem: null, level: pick.level })}
              supportable={supportable}
            />
          ) : (
            <GemGrid gems={listed} artUrl={artUrl} onPick={(key) => select({ gem: key, level: pick.level })} />
          )}
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => <GemPanel source={source} gemKey={pick.gem} level={level} hasRequirement={requirementAt !== undefined} artUrl={artUrl} tooltips={tooltips} onHide={hide} />,
      }}
    />
  );
}
