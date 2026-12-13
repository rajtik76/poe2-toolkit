/** How a sheet's data reaches the network; injected so the loaders run without a browser. */
export interface Fetchers {
  json: (url: string) => Promise<unknown>;
  image: (url: string) => Promise<CanvasImageSource>;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const browserFetchers: Fetchers = {
  json: async (url) => {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }

    return response.json();
  },
  image: (url) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Failed to load ${url}`));
      image.src = url;
    }),
};
