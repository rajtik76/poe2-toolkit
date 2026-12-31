import { activeOf, FilterMenu } from '../ui/FilterMenu';
import { Filters, SearchField } from '../ui/Filters';
import { FilterSelect } from '../ui/FilterSelect';
import { Sidebar } from '../ui/Sidebar';
import { toggled } from '../ui/toggled';
import { VirtualList } from '../ui/VirtualList';
import type { ModEntry } from './modQuery';

export interface ModSidebarProps {
  query: string;
  onQuery: (query: string) => void;
  domains: readonly string[];
  pickedDomains: ReadonlySet<string>;
  onDomains: (domains: ReadonlySet<string>) => void;
  types: readonly string[];
  pickedTypes: ReadonlySet<string>;
  onTypes: (types: ReadonlySet<string>) => void;
  tags: readonly string[];
  pickedTags: ReadonlySet<string>;
  onTags: (tags: ReadonlySet<string>) => void;
  /** The mods the search and the filters keep. */
  mods: readonly ModEntry[];
  /** The picked mod's key; null while the whole list is shown. */
  picked: string | null;
  onPick: (id: string | null) => void;
  onHide: () => void;
}

const ROW_HEIGHT = 44;

/** The search and the filters, then every mod they keep, by name (its key for one without) with its key. */
export function ModSidebar(props: ModSidebarProps) {
  return (
    <Sidebar title={`Mods · ${props.mods.length}`} label="mod list" onHide={props.onHide}>
      <Filters>
        <SearchField label="Name, key or stat" value={props.query} onChange={props.onQuery} />
        <FilterMenu
          active={[
            ...activeOf(props.domains, props.pickedDomains, (domain) => props.onDomains(toggled(props.pickedDomains, domain)), (domain) => `domain ${domain}`),
            ...activeOf(props.types, props.pickedTypes, (type) => props.onTypes(toggled(props.pickedTypes, type)), (type) => `generation ${type}`),
            ...activeOf(props.tags, props.pickedTags, (tag) => props.onTags(toggled(props.pickedTags, tag)), (tag) => `tag ${tag}`),
          ]}
        >
          <FilterSelect label="Domain" any="Any domain" values={props.domains} picked={props.pickedDomains} onChange={props.onDomains} />
          <FilterSelect label="Generation" any="Any generation" values={props.types} picked={props.pickedTypes} onChange={props.onTypes} />
          <FilterSelect label="Tag" any="Any tag" values={props.tags} picked={props.pickedTags} onChange={props.onTags} />
        </FilterMenu>
      </Filters>
      <button type="button" className="node-row bundle-row" aria-current={props.picked === null} onClick={() => props.onPick(null)}>
        <span className="name">All mods</span>
        <span className="id">list</span>
      </button>
      <VirtualList
        items={props.mods}
        rowHeight={ROW_HEIGHT}
        renderRow={({ id, mod }) => (
          <button type="button" className="node-row item-row" aria-current={id === props.picked} onClick={() => props.onPick(id)}>
            <span className="gem-names">
              <span className="name">{mod.name ?? id}</span>
              <span className="id">{mod.name === null ? mod.generationType : `${mod.generationType} · ${id}`}</span>
            </span>
          </button>
        )}
      />
    </Sidebar>
  );
}
