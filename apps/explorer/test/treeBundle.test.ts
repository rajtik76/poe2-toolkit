import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserFetchers } from '../src/data/fetchers';
import type { Fetchers } from '../src/data/fetchers';
import { ATLAS_NAMES, centreArtUrl, loadTreeResources, loadTreeSource } from '../src/data/treeBundle';
import { classesJson, rawTree } from './fixture';

function fetchers(files: Record<string, unknown>): Fetchers & { image: ReturnType<typeof vi.fn> } {
  return {
    json: async (url) => {
      if (!(url in files)) {
        throw new Error(`missing ${url}`);
      }

      return files[url];
    },
    image: vi.fn(async (url: string) => ({ url }) as unknown as CanvasImageSource),
  };
}

const frameMap = (key: string) => ({ frames: { [key]: { frame: { x: 1, y: 2, w: 3, h: 4 } } } });

describe('loadTreeSource', () => {
  it('reads the patch and normalizes data.json, keeping the raw export', async () => {
    const raw = rawTree();
    const classes = classesJson();
    const source = await loadTreeSource('/d', fetchers({ '/d/meta.json': { patch: '1.0.0.2' }, '/d/data.json': raw, '/d/classes.json': classes }));

    expect(source.patch).toBe('1.0.0.2');
    expect(source.classes).toBe(classes);
    expect(source.raw).toBe(raw);
    expect(source.data.version).toBe('1.0.0.2');
    expect(source.data.nodes[300]?.name).toBe('Life');
  });

  it('refuses a meta.json without a patch, a data.json without nodes or a classes.json that is no list', async () => {
    const classes = { '/d/classes.json': classesJson() };

    await expect(loadTreeSource('/d', fetchers({ '/d/meta.json': {}, '/d/data.json': rawTree(), ...classes }))).rejects.toThrow('no patch');
    await expect(loadTreeSource('/d', fetchers({ '/d/meta.json': null, '/d/data.json': rawTree(), ...classes }))).rejects.toThrow('no patch');
    await expect(loadTreeSource('/d', fetchers({ '/d/meta.json': { patch: 'p' }, '/d/data.json': [], ...classes }))).rejects.toThrow('no nodes');
    await expect(loadTreeSource('/d', fetchers({ '/d/meta.json': { patch: 'p' }, '/d/data.json': {}, ...classes }))).rejects.toThrow('no nodes');
    await expect(
      loadTreeSource('/d', fetchers({ '/d/meta.json': { patch: 'p' }, '/d/data.json': rawTree(), '/d/classes.json': {} })),
    ).rejects.toThrow('classes.json is not a list');
  });

  it('names where a hub image is served from', () => {
    expect(centreArtUrl('/d')('ring-static')).toBe('/d/centre/ring-static.png');
  });
});

describe('loadTreeResources', () => {
  it('merges the frame maps into one manifest and keys the images by atlas', async () => {
    const files = Object.fromEntries(ATLAS_NAMES.map((name) => [`/d/assets/${name}.json`, frameMap(`key-${name}`)]));
    const loaders = fetchers(files);
    const resources = await loadTreeResources('/d', loaders);

    expect(resources.manifest.frames['key-frame']).toEqual({ atlas: 'frame', x: 1, y: 2, w: 3, h: 4 });
    expect(Object.keys(resources.atlases)).toEqual([...ATLAS_NAMES]);
    expect(loaders.image).toHaveBeenCalledWith('/d/assets/skills.png');
  });

  it('refuses a file that is not a frame map', async () => {
    const files = Object.fromEntries(ATLAS_NAMES.map((name) => [`/d/assets/${name}.json`, { frames: [] }]));

    await expect(loadTreeResources('/d', fetchers(files))).rejects.toThrow('skills.json is not a frame map');
  });
});

describe('browserFetchers', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fetches JSON and fails on an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === '/ok' ? { ok: true, json: async () => ({ a: 1 }) } : { ok: false, status: 404 },
      ),
    );

    await expect(browserFetchers.json('/ok')).resolves.toEqual({ a: 1 });
    await expect(browserFetchers.json('/gone')).rejects.toThrow('HTTP 404 for /gone');
  });

  it('loads an image and fails when it does not decode', async () => {
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(url: string) {
        queueMicrotask(() => (url === '/ok.png' ? this.onload?.() : this.onerror?.()));
      }
    }
    vi.stubGlobal('Image', FakeImage);

    await expect(browserFetchers.image('/ok.png')).resolves.toBeInstanceOf(FakeImage);
    await expect(browserFetchers.image('/bad.png')).rejects.toThrow('Failed to load /bad.png');
  });
});
