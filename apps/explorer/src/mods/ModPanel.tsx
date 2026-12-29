import type { Mod } from '@poe2-toolkit/mod-extractor';
import type { Line } from '@poe2-toolkit/tooltip-core';
import { MOD_HOW_IT_WORKS } from '../docs/modNotes';
import { MODS_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import type { ModLines, ModOnBase } from './modBuild';
import { modCode } from './modCode';
import { MOD_TABS } from './modTabs';

export interface ModPanelProps {
  patch: string;
  /** The picked mod's key; null for none. */
  id: string | null;
  /** Its entry; null without a pick or for a key the data lacks. */
  mod: Mod | null;
  values: readonly number[];
  lines: ModLines | null;
  /** Its lines at the roll as an item shows them; null until the tooltip data loads. */
  itemLines: readonly Line[] | null;
  onBase: ModOnBase | null;
  onHide: () => void;
}

export function ModPanel({ patch, id, mod, values, lines, itemLines, onBase, onHide }: ModPanelProps) {
  if (id === null) {
    return (
      <DetailPanel drawing="mods" patch={patch}>
        <DetailHead badges={['No selection']} title="No mod picked" onHide={onHide}>
          <p>Pick a mod in the list: its lines over its range and at a roll, and on a base its weight and tier.</p>
        </DetailHead>
        <ToolkitIntroBlock intro={MODS_INTRO} />
      </DetailPanel>
    );
  }

  if (mod === null || lines === null) {
    return (
      <DetailPanel drawing="mods" patch={patch}>
        <DetailHead badges={['No mod']} title={`No mod ${id}`} onHide={onHide}>
          <p>This extract has no mod of that key.</p>
        </DetailHead>
      </DetailPanel>
    );
  }

  return (
    <DetailPanel drawing="mods" patch={patch}>
      <DetailHead badges={[mod.domain, mod.generationType]} title={mod.name ?? id} onHide={onHide}>
        <p className="gem-key">{id}</p>
      </DetailHead>
      <StageTabs
        tabs={MOD_TABS}
        stages={{
          mod: { caption: 'Mod · mods.json, under its key', value: mod },
          core: {
            caption: `Lines · renderRange over its range, renderBlock at [${values.join(', ')}], shownValues and rawModValues back`,
            value: lines,
            extra: (
              <>
                {itemLines !== null && <CaptionedJson caption="As an item shows it · tooltip-core's modLines at the roll" value={itemLines} />}
                {onBase === null ? (
                  <p className="caption">It rolls on no base: no weight or tier to read.</p>
                ) : (
                  <CaptionedJson caption="On a base · spawnWeight(item, mod), gameTier(item, ladders, id)" value={onBase} />
                )}
              </>
            ),
          },
          code: modCode(id, values, onBase?.base ?? null, patch),
          docs: MOD_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}
