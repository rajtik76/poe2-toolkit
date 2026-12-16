import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CanvasSource, FakeBitmap, ImageSource, Rectangle, sprites } from './fakePixi.js';
import type { Sprite } from './fakePixi.js';
import { jewelInfo, makeScene, placedNode } from './scene.js';

vi.mock('pixi.js', () => import('./fakePixi.js'));

const textures = await import('../src/textures.js');
const { createTextureContext, imageUrls, loadImage, loadImages } = textures;

// The sprites come from the fake pixi, so read them as such.
const atlasSprite = (...args: Parameters<typeof textures.atlasSprite>): Sprite | null => textures.atlasSprite(...args) as unknown as Sprite | null;
const centreSprite = (...args: Parameters<typeof textures.centreSprite>): Sprite | null => textures.centreSprite(...args) as unknown as Sprite | null;
const urlSprite = (...args: Parameters<typeof textures.urlSprite>): Sprite | null => textures.urlSprite(...args) as unknown as Sprite | null;

const manifest = { frames: { life: { atlas: 'skills', x: 1, y: 2, w: 64, h: 32 }, mana: { atlas: 'skills', x: 70, y: 2, w: 64, h: 32 } } };

/** A loaded image of the given natural size. */
function loaded(width: number, height: number): HTMLImageElement {
  const image = document.createElement('img');
  Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } });

  return image;
}

beforeEach(() => {
  sprites.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('image loading', () => {
  it('loads through a cross-origin image and hands it over once loaded', () => {
    const made: { crossOrigin: string; src: string; onload: () => void }[] = [];
    vi.stubGlobal(
      'Image',
      class {
        crossOrigin = '';
        src = '';
        onload = (): void => undefined;
        constructor() {
          made.push(this);
        }
      },
    );
    const onLoad = vi.fn();

    loadImage('/centre/portrait.png', onLoad);
    expect(made[0]).toMatchObject({ crossOrigin: 'anonymous', src: '/centre/portrait.png' });
    expect(onLoad).not.toHaveBeenCalled();

    made[0]!.onload();
    expect(onLoad).toHaveBeenCalledWith(made[0]);
  });

  it('collects the centre art and the jewel icons once each', () => {
    const scene = makeScene({
      nodes: [
        placedNode({ skill: 1, kind: 'jewel', jewel: jewelInfo({ icon: '/jewels/ruby.png' }) }),
        placedNode({ skill: 2, kind: 'jewel', jewel: jewelInfo({ icon: '/jewels/ruby.png' }) }),
        placedNode({ skill: 3, kind: 'jewel', jewel: jewelInfo() }),
        placedNode({ skill: 4 }),
      ],
    });

    expect([...imageUrls(scene, { portrait: { url: '/centre/p.png' }, ringActive: { url: '' } })]).toEqual(['/centre/p.png', '/jewels/ruby.png']);
    expect(imageUrls(makeScene(), undefined).size).toBe(0);
  });

  it('loads each image not loaded yet and reports every arrival', () => {
    const tex = createTextureContext();
    const known = loaded(1, 1);
    tex.images.set('/a.png', known);
    const pending = new Map<string, (image: HTMLImageElement) => void>();
    const onLoaded = vi.fn();

    loadImages(tex, ['/a.png', '/b.png'], onLoaded, (url, onLoad) => pending.set(url, onLoad));
    expect([...pending.keys()]).toEqual(['/b.png']);

    const image = loaded(2, 2);
    pending.get('/b.png')!(image);
    expect(tex.images.get('/b.png')).toBe(image);
    expect(onLoaded).toHaveBeenCalledOnce();
  });

  it('loads through the browser by default', () => {
    const made: unknown[] = [];
    vi.stubGlobal(
      'Image',
      class {
        constructor() {
          made.push(this);
        }
      },
    );

    loadImages(createTextureContext(), ['/a.png'], vi.fn());

    expect(made).toHaveLength(1);
  });
});

describe('atlasSprite', () => {
  it.each([
    ['an <img>', () => document.createElement('img'), ImageSource],
    ['an ImageBitmap', () => new FakeBitmap() as unknown as ImageBitmap, ImageSource],
    ['a canvas', () => document.createElement('canvas'), CanvasSource],
  ])('cuts a frame from %s, sharing one source and one texture per frame', (_, atlas, kind) => {
    const image = atlas();
    const tex = createTextureContext();
    const resources = { manifest, atlases: { skills: image } };

    const life = atlasSprite(resources, 'life', 10, 20, 40, tex)!;
    const again = atlasSprite(resources, 'life', 30, 40, 40, tex)!;
    const mana = atlasSprite(resources, 'mana', 10, 20, 40, tex)!;

    expect(life.texture.options.source).toBeInstanceOf(kind);
    expect(life.texture.options.source.options.resource).toBe(image);
    expect(life.texture.options.frame).toEqual(new Rectangle(1, 2, 64, 32));
    expect(again.texture).toBe(life.texture);
    expect(mana.texture.options.source).toBe(life.texture.options.source);
    expect(life.anchor.set).toHaveBeenCalledWith(0.5);
    expect(life.position.set).toHaveBeenCalledWith(10, 20);
    expect(life.setSize).toHaveBeenCalledWith(40, 40);
  });

  it('draws nothing for a key the manifest lacks', () => {
    expect(atlasSprite({ manifest, atlases: {} }, 'unknown', 0, 0, 40, createTextureContext())).toBeNull();
  });

  it('says once which atlas it cannot draw from, and draws no sprite from it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const tex = createTextureContext();
    const resources = { manifest, atlases: { skills: document.createElement('video') } };

    expect(atlasSprite(resources, 'life', 0, 0, 40, tex)).toBeNull();
    expect(atlasSprite(resources, 'mana', 0, 0, 40, tex)).toBeNull();

    expect(sprites).toHaveLength(0);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toContain('atlas "skills" is a HTMLVideoElement');
  });

  it('says nothing for an atlas that was not given at all', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(atlasSprite({ manifest, atlases: {} }, 'life', 0, 0, 40, createTextureContext())).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('centreSprite', () => {
  it('waits for its image to load', () => {
    expect(centreSprite({ url: '/p.png' }, 0, 0, 100, 0, createTextureContext())).toBeNull();
  });

  it('draws the whole image without a frame, sized to the radius and rotated', () => {
    const tex = createTextureContext();
    const image = loaded(512, 256);
    tex.images.set('/p.png', image);

    const sprite = centreSprite({ url: '/p.png' }, 5, 6, 100, 1.5, tex)!;

    expect(sprite.texture.options.frame).toEqual(new Rectangle(0, 0, 512, 256));
    expect(sprite.texture.options.source.options.resource).toBe(image);
    expect(sprite.setSize).toHaveBeenCalledWith(200, 200);
    expect(sprite.position.set).toHaveBeenCalledWith(5, 6);
    expect(sprite.rotation).toBe(1.5);
  });

  it('cuts its frame, one texture per frame over one source per image', () => {
    const tex = createTextureContext();
    tex.images.set('/rings.png', loaded(512, 512));
    const frame = { url: '/rings.png', sx: 10, sy: 20, sw: 30, sh: 40 };

    const first = centreSprite(frame, 0, 0, 100, 0, tex)!;
    const again = centreSprite(frame, 0, 0, 100, 0, tex)!;
    const other = centreSprite({ ...frame, sx: 50 }, 0, 0, 100, 0, tex)!;

    expect(first.texture.options.frame).toEqual(new Rectangle(10, 20, 30, 40));
    expect(again.texture).toBe(first.texture);
    expect(other.texture).not.toBe(first.texture);
    expect(other.texture.options.source).toBe(first.texture.options.source);
  });
});

describe('urlSprite', () => {
  it('waits for its image, then draws it whole, one texture per URL', () => {
    const tex = createTextureContext();
    expect(urlSprite('/jewel.png', 0, 0, 30, tex)).toBeNull();

    tex.images.set('/jewel.png', loaded(64, 64));
    const first = urlSprite('/jewel.png', 7, 8, 30, tex)!;
    const again = urlSprite('/jewel.png', 0, 0, 30, tex)!;

    expect(first.position.set).toHaveBeenCalledWith(7, 8);
    expect(first.setSize).toHaveBeenCalledWith(30, 30);
    expect(again.texture).toBe(first.texture);
  });
});
