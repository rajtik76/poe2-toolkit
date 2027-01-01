import { Button } from '@headlessui/react';
import type { AtlasPoints } from '@poe2-toolkit/tree-core';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import { Thumb } from '../inspector/ImageStrip';
import { atlasPanelSprite } from './atlasSprites';

/** The panel that switches the Atlas' trees, at the drawing's right edge as in the game, by its own buttons once the art has loaded. */
export function AtlasTrees({
  trees,
  current,
  onPick,
  resources,
  atlasUrl,
}: {
  trees: readonly AtlasPoints[];
  current: string;
  onPick: (tree: string) => void;
  resources: RenderResources | null;
  atlasUrl: (atlas: string) => string;
}) {
  return (
    <div className="atlas-trees" role="group" aria-label="Tree of the Atlas">
      {trees.map(({ id, used, max }) => {
        const image = resources && atlasPanelSprite(id, resources, atlasUrl);

        return (
          <Button key={id} aria-pressed={id === current} aria-label={id} title={`${id} ${used}/${max}`} onClick={() => onPick(id)}>
            {image ? <Thumb image={image} /> : id}
          </Button>
        );
      })}
    </div>
  );
}
