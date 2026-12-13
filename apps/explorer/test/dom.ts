import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no layout and no ResizeObserver.
class StubResizeObserver {
  observe(): void {}
  disconnect(): void {}
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver = StubResizeObserver;
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 });

const mounted: { root: Root; host: HTMLElement }[] = [];

export function unmountAll(): void {
  for (const { root, host } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
}

afterEach(unmountAll);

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

/** Lets pending promises settle inside act. */
export async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
