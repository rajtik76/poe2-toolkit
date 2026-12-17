import { VirtualList } from '../ui/VirtualList';
import type { ModEntry } from './modQuery';

const ROW_HEIGHT = 52;

/** Every mod the filters keep: its name (its key for one without), its kind and key, and its lines as the game writes their range. */
export function ModList({ mods, onPick }: { mods: readonly ModEntry[]; onPick: (id: string) => void }) {
  return (
    <div className="mod-list">
      <VirtualList
        items={mods}
        rowHeight={ROW_HEIGHT}
        renderRow={({ id, mod }) => (
          <button type="button" className="node-row mod-row" onClick={() => onPick(id)}>
            <span className="name">{mod.name ?? id}</span>
            {/* A mod without a name shows its key as its name: the key again would say nothing. */}
            <span className="id">{mod.name === null ? mod.generationType : `${mod.generationType} · ${id}`}</span>
            <span className="line">{mod.stats.join(' / ')}</span>
          </button>
        )}
      />
    </div>
  );
}
