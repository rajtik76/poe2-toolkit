/** jsdom lays nothing out: the root's client area is the window's, as a page without scrollbars has it. */
Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => window.innerWidth });
Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, get: () => window.innerHeight });

/** jsdom has no ResizeObserver: one that records what it observes, so a test can say the size changed. */
export const resized: { callback: ResizeObserverCallback; target: Element; disconnected: boolean }[] = [];

class RecordingResizeObserver {
  private readonly entries: { callback: ResizeObserverCallback; target: Element; disconnected: boolean }[] = [];

  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(target: Element): void {
    const entry = { callback: this.callback, target, disconnected: false };

    this.entries.push(entry);
    resized.push(entry);
  }

  unobserve(): void {}

  disconnect(): void {
    for (const entry of this.entries) {
      entry.disconnected = true;
    }
  }
}

globalThis.ResizeObserver = RecordingResizeObserver as unknown as typeof ResizeObserver;
