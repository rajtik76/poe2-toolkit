/** One image of a strip: a whole file, or a sprite cut from an atlas. */
export interface StripImage {
  /** Its caption: a file name or a sprite key. */
  name: string;
  src: string;
  /** The sprite's rect in its atlas (source pixels) and the atlas size; absent for a whole file. */
  crop?: { x: number; y: number; w: number; h: number; width: number; height: number };
}

/** One image, a sprite cut out of its atlas. */
export function Thumb({ image }: { image: StripImage }) {
  if (image.crop === undefined) {
    return <img src={image.src} alt={image.name} loading="lazy" />;
  }

  const { x, y, w, h, width, height } = image.crop;

  // The atlas drawn at its own size inside a viewBox on the sprite's rect: only the sprite shows, scaled to fit.
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label={image.name}>
      <image href={image.src} width={width} height={height} />
    </svg>
  );
}

/** The last segments of a path. */
const tail = (path: string, segments: number) => path.split('/').slice(-segments).join('/');

/** What a strip calls an image: its file's name, with its folder where another in the strip has the same (the 4K art); a sprite's whole key. */
function shownName(image: StripImage, images: readonly StripImage[]): string {
  if (image.crop !== undefined) {
    return image.name;
  }

  const file = tail(image.name, 1);

  return images.some((other) => other !== image && tail(other.name, 1) === file) ? tail(image.name, 2) : file;
}

/** Images under the stage they come from, each with its name, the whole path on hover. */
export function ImageStrip({ caption, images }: { caption: string; images: readonly StripImage[] }) {
  return (
    <>
      <p className="caption">{caption}</p>
      <ul className="art-strip">
        {images.map((image) => (
          <li key={image.name}>
            <Thumb image={image} />
            <span title={image.name}>{shownName(image, images)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
