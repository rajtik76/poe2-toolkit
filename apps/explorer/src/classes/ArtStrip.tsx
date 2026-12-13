import type { HubArt } from '@poe2-toolkit/tree-core';
import { ImageStrip } from '../inspector/ImageStrip';

/** The hub's images as files in tree-extractor's centre/, under the names hubArt gives. */
export function ArtStrip({ art, url }: { art: HubArt; url: (name: string) => string }) {
  return (
    <ImageStrip
      caption="centre/ · the images, by the names hubArt gives"
      images={[art.portrait, art.ringStatic, art.ringActive].map((name) => ({ name: `${name}.png`, src: url(name) }))}
    />
  );
}
