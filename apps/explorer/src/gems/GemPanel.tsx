import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import type { ReactNode } from 'react';
import type { GemSource } from '../data/gemBundle';
import { gemNotes } from '../docs/gemNotes';
import { GEMS_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import type { StripImage } from '../inspector/ImageStrip';
import { CodeView } from '../inspector/JsonView';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { bundleCode, gemCode } from './gemCode';
import { GemColorBadge } from './gemColor';
import { GEM_TABS } from './gemTabs';
import { FIRST_LEVEL } from './urlState';

export interface GemPanelProps {
  source: GemSource;
  /** The picked gem's key; null for the bundle. */
  gemKey: string | null;
  /** The level shown, if the gem has levels. */
  level: number | undefined;
  /** Whether the requirement curve has that level. */
  hasRequirement: boolean;
  artUrl: (reference: string) => string;
  onHide: () => void;
}

/** The art of one or more references, each file once, under the name iconFile gives it. */
function stripOf(references: readonly (string | null)[], artUrl: (reference: string) => string): StripImage[] {
  return [...new Set(references)].flatMap((reference) =>
    reference === null ? [] : [{ name: iconFile(reference), src: artUrl(reference) }],
  );
}

/** The bundle before any gem is picked: the tour of the tabs, the tooltip art, the icon report and the calls behind it. */
function BundleBody({ source, artUrl, onHide }: Pick<GemPanelProps, 'source' | 'artUrl' | 'onHide'>) {
  return (
    <>
      <DetailHead badges={['bundle']} title="Gem bundle" onHide={onHide}>
        <p>Pick a gem in the list or by its icon.</p>
      </DetailHead>
      <ToolkitIntroBlock intro={GEMS_INTRO} />
      <CaptionedJson caption="GemTooltipArt · gem_tooltip_art.json: the art every gem tooltip is drawn with" value={source.tooltipArt} />
      <ImageStrip caption="icons/ · the tooltip art as buildGemIcons decoded it" images={stripOf(Object.values(source.tooltipArt), artUrl)} />
      <CaptionedJson caption="GemIconsResult.report · what buildGemIcons decoded and what it skipped" value={source.report} />
      <p className="caption">The calls behind the whole bundle</p>
      <CodeView code={bundleCode(source.patch)} />
    </>
  );
}

/** A gem's three entries, its art and code, and the notes on how the extractor gets them. */
function GemBody({ source, gemKey, level, hasRequirement, artUrl, onHide }: GemPanelProps & { gemKey: string }) {
  const gem = source.gems[gemKey];

  if (gem === undefined) {
    return (
      <DetailHead badges={['No gem']} title={`No gem ${gemKey}`} onHide={onHide}>
        <p>This extract has no gem under that key.</p>
      </DetailHead>
    );
  }

  const requirement = source.requirements[gemKey];
  const scaling = source.scaling[gemKey];
  // A gem can use one file twice (Oisín's Oath: its icon is its item art), so each file shows once.
  const art = stripOf([gem.icon, gem.hoverImage, gem.itemArt], artUrl);

  return (
    <>
      <DetailHead badges={[gem.kind, <GemColorBadge color={gem.color} />]} title={gem.name} onHide={onHide}>
        <p className="gem-key">{gemKey}</p>
      </DetailHead>
      <StageTabs
        tabs={GEM_TABS}
        stages={{
          gem: {
            caption: "Gem · gems.json, under the last segment of the base item's id",
            value: gem,
            extra: art.length > 0 && (
              <ImageStrip caption="icons/ · icon, hoverImage and itemArt as buildGemIcons decoded them, under the names iconFile gives" images={art} />
            ),
          },
          requirements: { caption: 'GemRequirement · gem_requirements.json: what each gem level requires', value: requirement },
          scaling: {
            caption: `GemLevelScaling · gem_scaling.json levels[], at level ${level}`,
            value: scaling?.levels.find((entry) => entry.level === level),
            extra: (
              <>
                <CaptionedJson caption="qualityStats · the quality bonus at 20 quality, at maxLevel (each level has its own)" value={scaling?.qualityStats} />
                <CaptionedJson caption="qualityRange · the same from 0 to 20 quality, at maxLevel" value={scaling?.qualityRange} />
                <CaptionedJson caption="range · the stat lines from the first level to maxLevel, each change as (low-high)" value={scaling?.range} />
                <CaptionedJson caption="grantedSkills · the further skills the gem grants, each scaled as the main one" value={scaling?.grantedSkills} />
                <CaptionedJson caption="displayOrder · the order the game lists the skills in: 0 the main skill, k grantedSkills[k - 1]" value={scaling?.displayOrder} />
              </>
            ),
          },
          code: gemCode(gemKey, gem, level ?? FIRST_LEVEL, hasRequirement, source.patch),
          docs: gemNotes(gem, scaling),
        }}
      />
    </>
  );
}

export function GemPanel(props: GemPanelProps) {
  let body: ReactNode;

  if (props.gemKey === null) {
    body = <BundleBody source={props.source} artUrl={props.artUrl} onHide={props.onHide} />;
  } else {
    body = <GemBody {...props} gemKey={props.gemKey} />;
  }

  return (
    <DetailPanel drawing="gems" patch={props.source.patch}>
      {body}
    </DetailPanel>
  );
}
