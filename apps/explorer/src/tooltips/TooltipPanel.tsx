import { TOOLTIPS_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { TOOLTIP_HOW_IT_WORKS } from '../docs/tooltipNotes';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { Swatches } from './Swatches';
import { tooltipCode } from './tooltipCode';
import type { TooltipStages } from './tooltipStages';
import { REACT_STAGE, TOOLTIP_TABS } from './tooltipTabs';
import { pickId } from './urlState';
import type { TooltipPick } from './urlState';

export interface TooltipPanelProps {
  pick: TooltipPick | null;
  /** The pick's stages; null with a pick means the data has no such node, gem, augment, item or keyword, or the tooltip did not build. */
  stages: TooltipStages | null;
  /** Why the pick's tooltip did not build, null when it did. */
  error: string | null;
  artUrl: (reference: string) => string;
  patch: string;
  onHide: () => void;
}

export function TooltipPanel({ pick, stages, error, artUrl, patch, onHide }: TooltipPanelProps) {
  if (pick === null) {
    return (
      <DetailPanel drawing="tooltips" patch={patch}>
        <DetailHead badges={['No selection']} title="No tooltip picked" onHide={onHide}>
          <p>Pick a node, a gem, an augment, an item or a keyword in the list.</p>
        </DetailHead>
        <ToolkitIntroBlock intro={TOOLTIPS_INTRO} />
      </DetailPanel>
    );
  }

  if (error !== null) {
    return (
      <DetailPanel drawing="tooltips" patch={patch}>
        <DetailHead badges={[pickId(pick)]} title="The tooltip did not build" onHide={onHide}>
          <p>{error}</p>
        </DetailHead>
      </DetailPanel>
    );
  }

  if (stages === null) {
    const id = pickId(pick);

    return (
      <DetailPanel drawing="tooltips" patch={patch}>
        <DetailHead badges={[id]} title={`No ${pick.kind} ${id}`} onHide={onHide}>
          <p>The data has no {pick.kind} with that id.</p>
        </DetailHead>
      </DetailPanel>
    );
  }

  // An oil the recipe takes twice is one image.
  const images = [
    ...stages.used.art.map((sprite) => ({ name: sprite.split('/').at(-1)!, src: artUrl(sprite) })),
    ...[...new Map(stages.used.anointments.map((item) => [item.icon, { name: item.name, src: artUrl(item.icon) }])).values()],
  ];

  return (
    <DetailPanel drawing="tooltips" patch={patch}>
      <DetailHead badges={stages.badges} title={stages.title} onHide={onHide} />
      <StageTabs
        tabs={TOOLTIP_TABS}
        stages={{
          extractor: {
            caption: "TooltipData · the parts of tooltip-extractor's tooltips.json this tooltip draws with",
            value: stages.used,
            extra: (
              <>
                <Swatches caption="colours · MarkupColours from uisettings.xml, by markup tag" colours={stages.used.colours} />
                {images.length > 0 && <ImageStrip caption="icons/ · the header art and the anointment oils (BlightCraftingItems, the node's recipe), as PNGs" images={images} />}
              </>
            ),
          },
          core: {
            caption: 'Tooltip · buildTooltip(input, tooltipData): sections, lines and runs, each with its colour and keyword',
            value: stages.tooltip,
            extra: <CaptionedInput input={stages.input} />,
          },
          react: {
            caption: 'TooltipView · what it is handed, and the CSS variables an app sets to restyle it (the drawing shows it)',
            value: REACT_STAGE,
          },
          code: tooltipCode(pick, patch, stages.input.kind === 'item' && stages.input.unique !== undefined),
          docs: TOOLTIP_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}

function CaptionedInput({ input }: { input: TooltipStages['input'] }) {
  return <CaptionedJson caption="TooltipInput · what buildTooltip was given" value={input} />;
}
