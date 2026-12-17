import { Filters, SearchField } from '../ui/Filters';
import { FilterSelect } from '../ui/FilterSelect';
import { Sidebar } from '../ui/Sidebar';

export interface ModSidebarProps {
  /** How many mods the filters keep. */
  count: number;
  query: string;
  onQuery: (query: string) => void;
  domains: readonly string[];
  pickedDomains: ReadonlySet<string>;
  onToggleDomain: (domain: string) => void;
  types: readonly string[];
  pickedTypes: ReadonlySet<string>;
  onToggleType: (type: string) => void;
  onHide: () => void;
}

/** The mods' search and filters: the list itself is the canvas. */
export function ModSidebar(props: ModSidebarProps) {
  return (
    <Sidebar title={`Mods · ${props.count}`} label="mod filters" onHide={props.onHide}>
      <Filters>
        <SearchField label="Search name / key / stat line" value={props.query} onChange={props.onQuery} />
        <FilterSelect label="Domain" any="Any domain" values={props.domains} picked={props.pickedDomains} onToggle={props.onToggleDomain} />
        <FilterSelect label="Generation" any="Any generation" values={props.types} picked={props.pickedTypes} onToggle={props.onToggleType} />
      </Filters>
    </Sidebar>
  );
}
