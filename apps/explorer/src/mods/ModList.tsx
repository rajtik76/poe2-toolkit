import { modLines } from '@poe2-toolkit/tooltip-core';
import { VirtualList } from '../ui/VirtualList';
import type { ModEntry } from './modQuery';
import { ModText } from './ModText';
import type { ModTextKit } from './ModText';

/** A row's name line and its padding, then a line of the game's text per stat line. */
const HEAD = 34;
const LINE = 20;
const rowHeight = ({ mod }: ModEntry) => HEAD + LINE * Math.max(1, mod.stats.length);

/**
 * Every mod the filters keep: its name (its key for one without), its kind and key, its tags as the game names them, its lines as an item shows them
 * over their range (tooltip-core's modLines), and beside them its level and its tier in its ladder (mod-extractor's `tier`, counted from the
 * lowest; the game's own tier counts on an item, the card's `gameTier`).
 */
export function ModList({ mods, kit, onPick }: { mods: readonly ModEntry[]; kit: ModTextKit | null; onPick: (id: string) => void }) {
  return (
    <div className="mod-list">
      <VirtualList
        items={mods}
        rowHeight={rowHeight}
        renderRow={({ id, mod }) => (
          <button type="button" className="node-row mod-row" onClick={() => onPick(id)}>
            <span className="mod-head">
              <span className="name">{mod.name ?? id}</span>
              {/* A mod without a name shows its key as its name: the key again would say nothing. */}
              <span className="id">{mod.name === null ? mod.generationType : `${mod.generationType} · ${id}`}</span>
              {mod.radiusPassives !== undefined && <span className="mod-tag">{mod.radiusPassives} passives in radius</span>}
              {mod.tags.length > 0 && (
                <span className="mod-tags">
                  {mod.tags.map((tag) => (
                    <span key={tag} className="mod-tag">
                      {tag}
                    </span>
                  ))}
                </span>
              )}
            </span>
            <ModText lines={(data) => modLines({ id, mods: { [id]: mod } }, data)} plain={mod.stats} kit={kit} />
            <span className="mod-level" title="The level the mod needs on an item, and its place in its ladder, counted from the lowest level">
              {mod.tier === null ? `level ${mod.level}` : `level ${mod.level} · tier ${mod.tier}`}
            </span>
          </button>
        )}
      />
    </div>
  );
}
