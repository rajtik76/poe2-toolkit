/** jsdom lays nothing out: the root's client area is the window's, as a page without scrollbars has it. */
Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => window.innerWidth });
Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, get: () => window.innerHeight });
