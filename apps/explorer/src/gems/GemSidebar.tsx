import type { GemColor, GemKind } from '@poe2-toolkit/gem-extractor';
import { Field } from '../ui/Field';
import { SearchInput } from '../ui/SearchInput';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
import { VirtualList } from '../ui/VirtualList';
import { gemColorClass } from './gemColor';
import { GemIcon } from './GemIcon';
import type { GemEntry } from './gemQuery';

export interface GemSidebarProps {
  query: string;
  onQuery: (query: string) => void;
  kinds: readonly GemKind[];
  pickedKinds: ReadonlySet<GemKind>;
  onToggleKind: (kind: GemKind) => void;
  colors: readonly GemColor[];
  pickedColors: ReadonlySet<GemColor>;
  onToggleColor: (color: GemColor) => void;
  gems: readonly GemEntry[];
  /** The picked gem's key; null while the bundle itself is shown. */
  picked: string | null;
  onPick: (key: string | null) => void;
  artUrl: (reference: string) => string;
  onHide: () => void;
}

const ROW_HEIGHT = 44;

/** A row of chips for one filter, under its label. */
function Chips<T extends string>({
  label,
  values,
  picked,
  onToggle,
  tint,
}: {
  label: string;
  values: readonly T[];
  picked: ReadonlySet<T>;
  onToggle: (value: T) => void;
  /** The class that tints a value's chip, if the values have a colour of their own. */
  tint?: (value: T) => string;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="kinds" role="group" aria-labelledby={id}>
          {values.map((value) => (
            <ToggleChip key={value} pressed={picked.has(value)} onClick={() => onToggle(value)} {...(tint && { className: tint(value) })}>
              {value}
            </ToggleChip>
          ))}
        </div>
      )}
    </Field>
  );
}

/** The bundle, then every gem the search and the filters keep, by name. */
export function GemSidebar(props: GemSidebarProps) {
  return (
    <Sidebar title={`Gems · ${props.gems.length}`} label="gem list" onHide={props.onHide}>
      <div className="filters gem-filters">
        <Field label="Search name / tag / key">
          {(id) => <SearchInput value={props.query} onChange={props.onQuery} labelledBy={id} />}
        </Field>
        <Chips label="Kind" values={props.kinds} picked={props.pickedKinds} onToggle={props.onToggleKind} />
        <Chips label="Color" values={props.colors} picked={props.pickedColors} onToggle={props.onToggleColor} tint={gemColorClass} />
      </div>
      <button type="button" className="node-row bundle-row" aria-current={props.picked === null} onClick={() => props.onPick(null)}>
        <span className="name">Bundle</span>
        <span className="id">report</span>
      </button>
      <VirtualList
        items={props.gems}
        rowHeight={ROW_HEIGHT}
        renderRow={({ key, gem }) => (
          <button type="button" className="node-row gem-row" aria-current={key === props.picked} title={gem.kind} onClick={() => props.onPick(key)}>
            <GemIcon gem={gem} url={props.artUrl} />
            <span className="gem-names">
              <span className="name">{gem.name}</span>
              <span className="id">{key}</span>
            </span>
          </button>
        )}
      />
    </Sidebar>
  );
}
