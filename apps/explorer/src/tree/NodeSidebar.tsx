import type { NodeKind, PlacedNode } from '@poe2-toolkit/tree-core';
import { Field } from '../ui/Field';
import { Label } from '../ui/Label';
import { HideButton } from '../ui/Panel';
import { SearchInput } from '../ui/SearchInput';
import { ToggleChip } from '../ui/ToggleChip';
import { VirtualList } from '../ui/VirtualList';

export interface NodeSidebarProps {
  query: string;
  onQuery: (query: string) => void;
  kinds: readonly NodeKind[];
  picked: ReadonlySet<NodeKind>;
  onToggleKind: (kind: NodeKind) => void;
  nodes: readonly PlacedNode[];
  selected: number | null;
  nameOf: (skill: number) => string;
  onPick: (skill: number) => void;
  onHide: () => void;
}

const ROW_HEIGHT = 34;

export function NodeSidebar(props: NodeSidebarProps) {
  return (
    <aside className="sidebar">
      <div className="panel-bar">
        <Label>Parts list · {props.nodes.length} items</Label>
        <HideButton side="left" label="parts list" onClick={props.onHide} />
      </div>
      <div className="filters">
        <Field label="Search name / stat / id">
          {(id) => <SearchInput value={props.query} onChange={props.onQuery} labelledBy={id} />}
        </Field>
        <div className="kinds">
          {props.kinds.map((kind) => (
            <ToggleChip key={kind} pressed={props.picked.has(kind)} onClick={() => props.onToggleKind(kind)}>
              {kind}
            </ToggleChip>
          ))}
        </div>
      </div>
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
    </aside>
  );
}
