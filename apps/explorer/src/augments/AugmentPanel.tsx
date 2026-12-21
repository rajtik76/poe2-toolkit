import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import type { Rune } from '@poe2-toolkit/rune-extractor';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { AUGMENT_HOW_IT_WORKS } from '../docs/augmentNotes';
import { AUGMENTS_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { slotsByBase, socketRules, tagsByBase } from './augmentBuild';
import { augmentCode } from './augmentCode';
import type { BaseKind } from './augmentQuery';
import { AUGMENT_TABS } from './augmentTabs';

export interface AugmentPanelProps {
  patch: string;
  /** The picked augment's name; null for none. */
  name: string | null;
  /** Its entry; null without a pick or for a name the data lacks. */
  augment: Rune | null;
  /** The kinds of base that take augments; null until the items load. */
  kinds: readonly BaseKind[] | null;
  /** Its tooltips, alone and socketed; null until the tooltip data loads or when they did not build. */
  tooltips: { alone: Tooltip; socketed: Tooltip } | null;
  /** Why the tooltips did not build, null when they did or have not yet. */
  error: string | null;
  /** Where rune-extractor's icons are served: its icon and its socket art. */
  iconUrl: (reference: string) => string;
  onHide: () => void;
}

export function AugmentPanel({ patch, name, augment, kinds, tooltips, error, iconUrl, onHide }: AugmentPanelProps) {
  if (name === null) {
    return (
      <DetailPanel drawing="augments" patch={patch}>
        <DetailHead badges={['No selection']} title="No augment picked" onHide={onHide}>
          <p>Pick a rune, a soul core or an idol in the list or by its icon.</p>
        </DetailHead>
        <ToolkitIntroBlock intro={AUGMENTS_INTRO} />
      </DetailPanel>
    );
  }

  if (augment === null) {
    return (
      <DetailPanel drawing="augments" patch={patch}>
        <DetailHead badges={['No augment']} title={`No augment ${name}`} onHide={onHide}>
          <p>This extract has no augment of that name.</p>
        </DetailHead>
      </DetailPanel>
    );
  }

  const images = [augment.icon, augment.socketArtShown].flatMap((reference) => (reference === null ? [] : [{ name: iconFile(reference), src: iconUrl(reference) }]));
  const slots = kinds === null ? null : slotsByBase(kinds, augment);
  const tags = kinds === null ? null : tagsByBase(kinds, name, augment);
  // The first base it applies to, for the sample's augmentSlots call.
  const base = slots === null ? null : (kinds!.find(({ label }) => Object.hasOwn(slots, label))?.name ?? null);

  return (
    <DetailPanel drawing="augments" patch={patch}>
      <DetailHead badges={['augment', augment.type ?? 'no kind']} title={name} onHide={onHide}>
        {augment.limit !== null && <p className="gem-key">Limited to {augment.limit.label}</p>}
      </DetailHead>
      <StageTabs
        tabs={AUGMENT_TABS}
        stages={{
          augment: {
            caption: 'Rune · runes.json, under its name',
            value: augment,
            extra: images.length > 0 && <ImageStrip caption="icons/ · its icon and the art its socket shows (socketArtShown), as rune-extractor decoded them" images={images} />,
          },
          core: {
            caption:
              slots === null
                ? 'augmentSlots · waiting for the items'
                : "augmentSlots(base, augment) · the slots of it each kind of base takes, one base of each class with sockets; a class not listed takes none",
            value: slots,
            extra: (
              <>
                <CaptionedJson caption="What item-core's socketProblem reads of it past its slots: its limit, and where it does not go" value={socketRules(augment)} />
                {tags !== null && (
                  <CaptionedJson caption="augmentTags(augments, base, [name]) · the tags it gives each kind of base, which the mods' spawn weights read" value={tags} />
                )}
              </>
            ),
          },
          tooltip: {
            caption: error === null ? 'Tooltip · buildTooltip({ kind: augment }), alone' : `Tooltip · buildTooltip failed: ${error}`,
            value: tooltips?.alone ?? null,
            extra: tooltips !== null && <CaptionedJson caption="Tooltip · socketed: true, as in an item's socket" value={tooltips.socketed} />,
          },
          code: augmentCode(name, base, patch),
          docs: AUGMENT_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}
