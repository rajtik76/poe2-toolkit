import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no layout and no ResizeObserver.
class StubResizeObserver {
  observe(): void {}
  disconnect(): void {}
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver = StubResizeObserver;
/** The window's width as the media queries see it: a wide one, unless a test sets another. */
let windowWidth = 1440;
const mediaListeners = new Set<() => void>();

export function setWindowWidth(width: number): void {
  windowWidth = width;
  act(() => mediaListeners.forEach((changed) => changed()));
}

// Nor has it media queries: `(max-width: Npx)` goes by that width, any other (the doll asks of the pointer) holds not.
window.matchMedia = (query) =>
  ({
    matches: windowWidth <= Number(/max-width: (\d+)px/.exec(query)?.[1] ?? 0),
    addEventListener: (_: string, changed: () => void) => mediaListeners.add(changed),
    removeEventListener: (_: string, changed: () => void) => mediaListeners.delete(changed),
  }) as unknown as MediaQueryList;
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 });

const mounted: { root: Root; host: HTMLElement }[] = [];

export function unmountAll(): void {
  for (const { root, host } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
}

afterEach(unmountAll);
// The layout the browser remembers: every test starts from the first visit's.
afterEach(() => {
  localStorage.clear();
  windowWidth = 1440;
});

export function render(element: ReactNode): HTMLElement {
  const host = document.createElement('div');
  const root = createRoot(host);

  document.body.append(host);
  mounted.push({ root, host });
  act(() => root.render(element));

  return host;
}

export function click(element: Element | null | undefined): void {
  act(() => (element as HTMLElement).click());
}

/**
 * Waits, a macrotask at a time, until `ready` holds: Headless UI opens a list or moves a tab after a frame of its own,
 * which one turn of the event loop does not always cover.
 */
export async function until(ready: () => boolean, turns = 50): Promise<void> {
  for (let turn = 0; turn < turns && !ready(); turn += 1) {
    await flush();
  }

  if (!ready()) {
    throw new Error('never ready');
  }
}

/** Presses an element as a pointer does: Headless UI picks a list's option on the press, before any click. */
export function press(element: Element | null | undefined): void {
  act(() => {
    (element as HTMLElement).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
  });
}

/** Sets a form control's value the way React notices it. */
export function change(element: Element | null | undefined, value: string | boolean): void {
  const control = element as HTMLInputElement | HTMLSelectElement;

  act(() => {
    if (typeof value === 'boolean') {
      (control as HTMLInputElement).click();

      return;
    }

    const prototype = Object.getPrototypeOf(control) as object;
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(control, value);
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

export function byText(host: ParentNode, selector: string, text: string): HTMLElement | undefined {
  return [...host.querySelectorAll<HTMLElement>(selector)].find((element) => element.textContent?.includes(text));
}

/** Opens a tab of the detail panel: Code and Docs beside the data, a stage inside the Data tab. */
export function openTab(host: ParentNode, label: string): void {
  const tab = () => byText(host, '[role=tab]', label);

  if (tab() === undefined) {
    click(byText(host, '[role=tab]', 'Data'));
  }

  click(tab());
}

/** Opens the menu of a list's filters, or of the doll's options. */
export function openFilters(host: ParentNode): void {
  click(host.querySelector('.ui-filter-menu > button'));
}

/** Lets pending promises settle inside act. */
export async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** An element's offset, as its transform says: jsdom writes `translate(5px, 0px)` as `translate(5px)`. */
export function translation(element: HTMLElement): { x: number; y: number } {
  const match = /translate\((-?[\d.]+)px(?:, (-?[\d.]+)px)?\)/.exec(element.style.transform)!;

  return { x: Number(match[1]), y: Number(match[2] ?? 0) };
}

/**
 * Lays out the tooltip stage, which jsdom cannot: every element is 800 x 600 at the origin but the tooltip's frame,
 * 200 x 100 in the middle of it, moved by its offset. Undone by `vi.restoreAllMocks()`.
 */
export function layOutStage(): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains('tooltip-frame')) {
      const { x, y } = translation(this);

      return new DOMRect(300 + x, 250 + y, 200, 100);
    }

    return new DOMRect(0, 0, 800, 600);
  });
}
