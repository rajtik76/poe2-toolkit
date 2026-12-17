import type { GemColor, GemKind } from '@poe2-toolkit/gem-extractor';
import { Chips } from '../ui/Chips';
import { Filters, SearchField } from '../ui/Filters';
import { Sidebar } from '../ui/Sidebar';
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

/** The bundle, then every gem the search and the filters keep, by name. */
export function GemSidebar(props: GemSidebarProps) {
  return (
    <Sidebar title={`Gems · ${props.gems.length}`} label="gem list" onHide={props.onHide}>
      <Filters>
        <SearchField label="Search name / tag / key" value={props.query} onChange={props.onQuery} />
        <Chips label="Kind" values={props.kinds} picked={props.pickedKinds} onToggle={props.onToggleKind} />
        <Chips label="Color" values={props.colors} picked={props.pickedColors} onToggle={props.onToggleColor} tint={gemColorClass} />
      </Filters>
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
