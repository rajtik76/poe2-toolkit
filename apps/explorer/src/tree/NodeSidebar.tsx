import { Chips } from '../ui/Chips';
import { activeOf, FilterMenu } from '../ui/FilterMenu';
import { Filters, SearchField } from '../ui/Filters';
import { Label } from '../ui/Label';
import { Sidebar } from '../ui/Sidebar';
import { VirtualList } from '../ui/VirtualList';
import type { Part, PartKind } from './nodeQuery';

export interface NodeSidebarProps {
  query: string;
  onQuery: (query: string) => void;
  kinds: readonly PartKind[];
  picked: ReadonlySet<PartKind>;
  onToggleKind: (kind: PartKind) => void;
  nodes: readonly Part[];
  selected: number | null;
  nameOf: (skill: number) => string;
  onPick: (skill: number) => void;
  onHide: () => void;
}

const ROW_HEIGHT = 34;

export function NodeSidebar(props: NodeSidebarProps) {
  return (
    <Sidebar title={`${props.nodes.length} parts`} label="parts list" onHide={props.onHide}>
      <Filters>
        <SearchField label="Name, stat or id" value={props.query} onChange={props.onQuery} />
        <FilterMenu active={activeOf(props.kinds, props.picked, props.onToggleKind)}>
          <Chips label="Kind" values={props.kinds} picked={props.picked} onToggle={props.onToggleKind} />
        </FilterMenu>
      </Filters>
      <VirtualList
        items={props.nodes}
        rowHeight={ROW_HEIGHT}
        header={
          <div className="node-columns">
            <Label>Name</Label>
            <Label>Id</Label>
          </div>
        }
        renderRow={(node) => (
          <button
            type="button"
            className="node-row"
            aria-current={node.skill === props.selected}
            title={node.kind}
            onClick={() => props.onPick(node.skill)}
          >
            <span className="name">{props.nameOf(node.skill)}</span>
            <span className="id">{node.skill}</span>
          </button>
        )}
      />
    </Sidebar>
  );
}
