import type { Scene } from '@poe2-toolkit/tree-scene';
import { CanvasSource, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { TextureSource } from 'pixi.js';
import type { RenderResources } from './resources.js';
import type { CentreSprite, CentreSprites } from './types.js';

/** Texture-building context: atlas bitmaps arrive loaded, centre-art and jewel URLs load lazily into `images`. */
export interface TextureContext {
  textures: Map<string, Texture>;
  sources: Map<string, TextureSource>;
  images: Map<string, HTMLImageElement>;
  /** Font families done loading, or given up: text is drawn only in these. */
  fonts: Set<string>;
  /** Atlases of a kind Pixi cannot draw, each reported once. */
  unsupported: Set<string>;
}

export function createTextureContext(): TextureContext {
  return { textures: new Map(), sources: new Map(), images: new Map(), fonts: new Set(), unsupported: new Set() };
}

/** Starts loading `url` and hands the image to `onLoad` once it has. */
export type ImageLoader = (url: string, onLoad: (image: HTMLImageElement) => void) => void;

/** Loads through a cross-origin `<img>`, so a texture made from it never taints the canvas. */
export const loadImage: ImageLoader = (url, onLoad) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => onLoad(image);
  image.src = url;
};

/** Every image URL the scene draws: the centre art or an Atlas tree's background, and the socketed jewels' icons. */
export function imageUrls(scene: Scene, centreSprites: CentreSprites | undefined, atlasBackground?: string): Set<string> {
  const urls = new Set<string>(scene.atlas && atlasBackground ? [atlasBackground] : []);

  for (const sprite of [centreSprites?.portrait, centreSprites?.ringStatic, centreSprites?.ringActive]) {
    if (sprite?.url) {
      urls.add(sprite.url);
    }
  }

  for (const node of scene.nodes) {
    if (node.jewel?.icon) {
      urls.add(node.jewel.icon);
    }
  }

  return urls;
}

/** Loads each URL not loaded yet into `tex.images`, calling `onLoaded` after every image that arrives. */
export function loadImages(tex: TextureContext, urls: Iterable<string>, onLoaded: () => void, load: ImageLoader = loadImage): void {
  for (const url of urls) {
    if (tex.images.has(url)) {
      continue;
    }

    load(url, (image) => {
      tex.images.set(url, image);
      onLoaded();
    });
  }
}

/**
 * Loads a web font the page declares into `tex.fonts` and calls `onLoaded` once it can be drawn with. One that fails to load is
 * drawn as its fallback, as is one the page does not declare.
 */
export function loadFont(tex: TextureContext, family: string, onLoaded: () => void): void {
  if (tex.fonts.has(family)) {
    return;
  }

  const settle = (): void => {
    tex.fonts.add(family);
    onLoaded();
  };
  // jsdom has no font set.
  const fonts = (document as Partial<Document>).fonts;

  if (fonts) {
    void fonts.load(`16px ${family}`).then(settle, settle);
  } else {
    settle();
  }
}

/** The texture source of a picture, made by `make` the first time `id` is asked for. */
function sourceFor(id: string, tex: TextureContext, make: () => TextureSource): TextureSource {
  let source = tex.sources.get(id);

  if (!source) {
    source = make();
    tex.sources.set(id, source);
  }

  return source;
}

/**
 * How Pixi reads an atlas: a canvas as a canvas, an `<img>`, an `ImageBitmap` or a `VideoFrame` as an image. Null for a
 * kind it cannot draw from (an SVG image, a video), reported once per atlas instead of dropping its sprites unseen.
 */
function atlasSourceMaker(atlas: string, image: CanvasImageSource | undefined, tex: TextureContext): (() => TextureSource) | null {
  if (CanvasSource.test(image)) {
    return () => new CanvasSource({ resource: image });
  }

  if (ImageSource.test(image)) {
    return () => new ImageSource({ resource: image });
  }

  if (image && !tex.unsupported.has(atlas)) {
    tex.unsupported.add(atlas);
    console.warn(
      `TreeView: atlas "${atlas}" is a ${image.constructor.name}, which it cannot draw from; ` +
        'pass an HTMLImageElement, an ImageBitmap or a canvas. Its sprites are left out.',
    );
  }

  return null;
}

/** A sprite cut from an atlas frame, square without a `height`. Null when the manifest has no such frame or its atlas cannot be drawn. */
export function atlasSprite(resources: RenderResources, key: string, x: number, y: number, size: number, tex: TextureContext, height = size): Sprite | null {
  const texture = atlasTexture(resources, key, tex);

  return texture ? placedSprite(texture, x, y, size, height) : null;
}

/**
 * The cut across a line, for a band stretched along it: a texture of its own with mipmaps, or the thin rails flicker
 * when zoomed out. Null without the sprite.
 */
export function railTexture(resources: RenderResources, key: string, tex: TextureContext): { texture: Texture; width: number } | null {
  const frame = resources.manifest.frames[key];
  const atlas = frame && resources.atlases[frame.atlas];

  if (!atlas) {
    return null;
  }

  const id = `rail:${key}`;
  let texture = tex.textures.get(id);

  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = frame.w;
    canvas.height = frame.h;
    canvas.getContext('2d')!.drawImage(atlas, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
    texture = new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }) });
    tex.textures.set(id, texture);
  }

  return { texture, width: frame.h };
}

function atlasTexture(resources: RenderResources, key: string, tex: TextureContext): Texture | null {
  const cached = tex.textures.get(key);

  if (cached) {
    return cached;
  }

  const frame = resources.manifest.frames[key];

  if (!frame) {
    return null;
  }

  const make = atlasSourceMaker(frame.atlas, resources.atlases[frame.atlas], tex);

  if (!make) {
    return null;
  }

  const texture = new Texture({ source: sourceFor(frame.atlas, tex, make), frame: new Rectangle(frame.x, frame.y, frame.w, frame.h) });
  tex.textures.set(key, texture);

  return texture;
}

/** Centre sprite sized to a world radius and rotated. Null until the image has loaded (a later rebuild adds it). */
export function centreSprite(rect: CentreSprite, cx: number, cy: number, radius: number, rotation: number, tex: TextureContext): Sprite | null {
  const image = tex.images.get(rect.url);

  if (!image) {
    return null;
  }

  // Without a frame the whole image is the sprite.
  const sx = rect.sx ?? 0;
  const sy = rect.sy ?? 0;
  const sw = rect.sw ?? image.naturalWidth;
  const sh = rect.sh ?? image.naturalHeight;
  const key = `${rect.url}#${sx},${sy},${sw},${sh}`;
  let texture = tex.textures.get(key);

  if (!texture) {
    texture = new Texture({ source: sourceFor(rect.url, tex, () => new ImageSource({ resource: image })), frame: new Rectangle(sx, sy, sw, sh) });
    tex.textures.set(key, texture);
  }

  const sprite = placedSprite(texture, cx, cy, radius * 2);
  sprite.rotation = rotation;

  return sprite;
}

/** A whole loaded image as a sprite. Null until the image has loaded. */
export function urlSprite(url: string, x: number, y: number, size: number, tex: TextureContext): Sprite | null {
  const image = tex.images.get(url);

  if (!image) {
    return null;
  }

  let texture = tex.textures.get(url);

  if (!texture) {
    texture = new Texture({ source: sourceFor(url, tex, () => new ImageSource({ resource: image })) });
    tex.textures.set(url, texture);
  }

  return placedSprite(texture, x, y, size);
}

function placedSprite(texture: Texture, x: number, y: number, size: number, height = size): Sprite {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  sprite.position.set(x, y);
  sprite.setSize(size, height);

  return sprite;
}
