import type { HubArt } from '@poe2-toolkit/tree-core';

/** The hub's images as files in tree-extractor's centre/, under the names hubArt gives. */
export function ArtStrip({ art, url }: { art: HubArt; url: (name: string) => string }) {
  return (
    <>
      <p className="caption">centre/ · the images, by the names hubArt gives</p>
      <ul className="art-strip">
        {[art.portrait, art.ringStatic, art.ringActive].map((name) => (
          <li key={name}>
            <img src={url(name)} alt={name} loading="lazy" />
            <span>{name}.png</span>
          </li>
        ))}
      </ul>
    </>
  );
}
