/**
 * Drives the Explorer in a browser without a window: opens an address, takes the steps given, says after each what the
 * page shows. SKILL.md has the addresses, the steps and the names of the parts.
 *
 *   node .ai/skills/explorer-check/check.mjs [--phone] [--size 1500x1000] [--port 5173] '<address>' '<step>'...
 */

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const EXPLORER = fileURLToPath(new URL('../../../apps/explorer/', import.meta.url));
/** Outside the repo, which has no use for it: installed on the first run. It drives the Chrome that is installed. */
const TOOLS = join(homedir(), '.cache/explorer-check');
const PLAYWRIGHT = '1.58.2';
/** Longer than a tooltip takes to close (tooltip-react's POPUP_CLOSE_DELAY, 200). */
const SETTLE = 450;
const TIMEOUT = 15_000;

/** Short names of the parts, for the steps. Anything else is a CSS selector. */
const PARTS = {
  item: '.poe2-paperdoll-item',
  rune: 'button.poe2-paperdoll-socket',
  jewel: 'button.poe2-paperdoll-jewel',
  skill: '.poe2-skillpanel-skill',
  support: '.poe2-skillpanel-support',
  tooltip: '.poe2-paperdoll-tooltip, .poe2-skillpanel-tooltip, .hover-tooltip, .tooltip-stage .poe2-tooltip',
  pin: '.poe2-tooltip__pin',
  keyword: '.poe2-tooltip__keyword',
  popup: '.poe2-tooltip__popup',
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { phone: { type: 'boolean', default: false }, size: { type: 'string' }, port: { type: 'string', default: '5199' } },
});
/** Its own server's port, or with --port that of one that runs: Vite starts no second one for the same project. */
const PORT = Number(values.port);
const BASE = `http://localhost:${PORT}/`;
const [address, ...steps] = positionals;

if (address === undefined) {
  console.error("Usage: check.mjs [--phone] [--size WxH] [--port N] '<address>' '<step>'... (see SKILL.md)");
  process.exit(2);
}

async function playwright() {
  const require = createRequire(join(TOOLS, 'package.json'));

  if (!existsSync(join(TOOLS, 'node_modules/playwright-core/package.json')) || require('playwright-core/package.json').version !== PLAYWRIGHT) {
    mkdirSync(TOOLS, { recursive: true });
    execFileSync('npm', ['install', '--prefix', TOOLS, '--no-audit', '--no-fund', '--silent', `playwright-core@${PLAYWRIGHT}`], { stdio: 'inherit' });
  }

  return require('playwright-core');
}

const answers = () => fetch(BASE).then((response) => response.ok, () => false);

/** The Explorer's server: one that runs already, or its own, stopped at the end. */
async function serve() {
  if (await answers()) {
    return () => {};
  }

  const vite = spawn(process.execPath, [join(dirname(createRequire(join(EXPLORER, 'package.json')).resolve('vite/package.json')), 'bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: EXPLORER, stdio: 'ignore' });

  for (let tries = 0; tries < 60; tries++) {
    if (await answers()) {
      return () => vite.kill();
    }

    await new Promise((done) => setTimeout(done, 250));
  }

  vite.kill();

  throw new Error(`The Explorer did not start on port ${PORT}: run "npx vite" in apps/explorer to see why.`);
}

/** What is on the page to pick from, said when a part is not found. */
const present = (page) =>
  page.evaluate(() => {
    const names = [...document.querySelectorAll('[class*="poe2-"], [data-slot]')].flatMap((element) => [
      ...[...element.classList].filter((name) => name.startsWith('poe2-')).map((name) => `.${name}`),
      ...(element.dataset.slot ? [`[data-slot=${element.dataset.slot}]`] : []),
    ]);

    return [...new Set(names)].join(' ');
  });

/**
 * The first element of a part, and a point where the pointer is on it and on nothing that lies over it: an item's middle
 * is often its rune's.
 */
async function find(page, name) {
  // "Boots1 item": the item of a slot of the doll.
  const [slot, part] = name.includes(' ') && name.split(' ')[1] in PARTS ? name.split(' ') : [null, name];
  const selector = `${slot === null ? '' : `[data-slot=${slot}] `}${PARTS[part] ?? part}`;
  const element = page.locator(selector).first();

  await element.waitFor({ state: 'visible', timeout: TIMEOUT }).catch(async () => {
    throw new Error(`Nothing to see for "${name}" (${selector}). The page has: ${await present(page)}`);
  });
  await element.scrollIntoViewIfNeeded();

  const point = await element.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const free = [];

    for (let row = 1; row < 20; row++) {
      for (let column = 1; column < 20; column++) {
        const at = { x: box.left + (box.width * column) / 20, y: box.top + (box.height * row) / 20 };

        if (node.contains(document.elementFromPoint(at.x, at.y))) {
          free.push({ ...at, off: Math.hypot(column - 10, row - 10) });
        }
      }
    }

    return { free: free.length / 361, at: free.sort((a, b) => a.off - b.off)[0] ?? null };
  });

  return { selector, element, ...point };
}

/** Every tooltip the page shows, and whether it is in the window. */
const shown = (page) =>
  page.evaluate((selector) => {
    const tooltips = [...document.querySelectorAll(selector)].map((tooltip) => {
      const { left, top, right, bottom } = tooltip.getBoundingClientRect();
      const text = (part) => tooltip.querySelector(part)?.textContent;

      return {
        title: text('.poe2-tooltip__title'),
        box: [left, top, right, bottom].map(Math.round).join(' '),
        inWindow: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight,
        takesPointer: getComputedStyle(tooltip).pointerEvents !== 'none',
        pin: tooltip.querySelector('.poe2-tooltip__pin')?.getAttribute('aria-label') ?? 'none',
        popup: text('.poe2-tooltip__popup') ?? 'none',
      };
    });

    return tooltips.length === 0 ? 'no tooltip' : tooltips.map((tooltip) => JSON.stringify(tooltip)).join('\n    ');
  }, PARTS.tooltip);

const point = async (page, name) => {
  const { at, selector } = await find(page, name);

  if (at === null) {
    throw new Error(`"${name}" (${selector}) is covered all over: no point of it takes the pointer.`);
  }

  return at;
};

const STEPS = {
  hover: async (page, name) => {
    const at = await point(page, name);

    await page.mouse.move(at.x, at.y);
  },
  click: async (page, name) => {
    const at = await point(page, name);

    await page.mouse.click(at.x, at.y);
  },
  tap: async (page, name) => {
    const at = await point(page, name);

    await page.touchscreen.tap(at.x, at.y);
  },
  /** Off everything: the window's corner. */
  away: (page) => (values.phone ? page.touchscreen.tap(2, 2) : page.mouse.move(2, 2)),
  key: (page, name) => page.keyboard.press(name),
  hold: (page, name) => page.keyboard.down(name),
  release: (page, name) => page.keyboard.up(name),
  text: (page, name) => page.getByText(name, { exact: true }).first().click({ timeout: TIMEOUT }),
  /** `var:--name=value`, on the page's root. */
  var: (page, set) => page.evaluate(([name, value]) => document.documentElement.style.setProperty(name, value), [set.slice(0, set.indexOf('=')), set.slice(set.indexOf('=') + 1)]),
  /** `css:rules`, as the app's own stylesheet. */
  css: async (page, content) => {
    await page.addStyleTag({ content });
  },
  /** The box, the text size and how much of the part takes the pointer. */
  measure: async (page, name) => {
    const { element, free } = await find(page, name);

    return element.evaluate((node, share) => {
      const { left, top, width, height } = node.getBoundingClientRect();

      return `box ${[left, top, width, height].map((value) => value.toFixed(1)).join(' ')}, text ${getComputedStyle(node).fontSize}, takes the pointer on ${Math.round(share * 100)}%`;
    }, free);
  },
  shot: async (page, file) => {
    await page.screenshot({ path: resolve(file) });

    return resolve(file);
  },
};

const { chromium } = await playwright();
const stop = await serve();
const browser = await chromium.launch({ channel: 'chrome', headless: true });

try {
  const [width, height] = (values.size ?? (values.phone ? '390x780' : '1500x1000')).split('x').map(Number);
  const context = await browser.newContext({ viewport: { width, height }, ...(values.phone && { hasTouch: true, isMobile: true }) });
  const page = await context.newPage();

  page.on('pageerror', (error) => console.log(`  PAGE ERROR ${error.message}`));
  await page.goto(new URL(address, BASE).href, { waitUntil: 'networkidle' });

  for (const step of steps) {
    const colon = step.indexOf(':');
    const [kind, of] = colon < 0 ? [step, ''] : [step.slice(0, colon), step.slice(colon + 1)];

    if (!Object.hasOwn(STEPS, kind)) {
      throw new Error(`No step "${kind}". There are: ${Object.keys(STEPS).join(', ')}`);
    }

    const said = await STEPS[kind](page, of);

    await page.waitForTimeout(SETTLE);
    console.log(`${step}\n    ${said ?? (await shown(page))}`);
  }
} catch (error) {
  console.error(`FAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  stop();
}
