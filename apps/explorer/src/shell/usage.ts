/**
 * What the site tells Umami (its script is in `index.html`): which sheet was opened, how long it was looked at, and which
 * tabs of the detail panel. The sheets share one address and keep a pick, a searched text too, in its query, so each is
 * told by an address of its own (`/items`) and the query is never sent.
 */

import { isLegal, readSheet, sheetOf } from './sheets';

/** A page view or an event as Umami's script fills it in: the site, the screen, the language, the referrer, .... */
type Payload = Record<string, unknown>;

declare global {
  interface Window {
    /** Missing where the script did not load: a blocker, no network. */
    umami?: { track: (fill: (payload: Payload) => Payload) => unknown };
  }
}

/** The times a sheet is looked at, in bands, as Umami counts the values of an event and does not average them. */
const TIME_BANDS = [
  { below: 10, label: '0-10 s' },
  { below: 30, label: '10-30 s' },
  { below: 120, label: '30 s-2 min' },
  { below: Infinity, label: 'over 2 min' },
] as const;

export function timeBand(ms: number): string {
  return TIME_BANDS.find(({ below }) => ms / 1000 < below)!.label;
}

/** The sheet on screen, by its key, and its title. */
function currentPage(): { sheet: string; title: string } {
  const { search } = window.location;

  if (isLegal(search)) {
    return { sheet: 'legal', title: 'Legal' };
  }

  const { key, title } = sheetOf(readSheet(search));

  return { sheet: key, title };
}

/** A page view of the sheet on screen, or an event on it. */
function send(event?: { name: string; data: Payload }): void {
  const { sheet, title } = currentPage();

  window.umami?.track((payload) => ({
    ...payload,
    url: `/${sheet}`,
    title,
    ...(event && { name: event.name, data: { sheet, ...event.data } }),
  }));
}

/** A tab of the detail panel was opened. */
export function countTab(tab: string): void {
  send({ name: 'tab', data: { tab } });
}

/**
 * Counts the sheet the page opened with, and on leaving it the time it was on screen: a link to another sheet loads the
 * page anew. A page the browser brings back (the back button) counts again. Returns what stops it.
 */
export function watchUsage(): () => void {
  let seen = 0;
  /** Since when it has been on screen; `null` while it is not. */
  let since: number | null = null;

  const resume = (): void => {
    since = document.visibilityState === 'visible' ? performance.now() : null;
  };
  const pause = (): void => {
    seen += since === null ? 0 : performance.now() - since;
    since = null;
  };
  const open = (): void => {
    seen = 0;
    resume();
    send();
  };
  const onVisibility = (): void => {
    pause();
    resume();
  };
  const onShow = ({ persisted }: PageTransitionEvent): void => {
    if (persisted) {
      open();
    }
  };
  const onHide = (): void => {
    pause();

    // A tab opened in the background and closed was never looked at.
    if (seen > 0) {
      send({ name: 'time', data: { time: timeBand(seen) } });
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pageshow', onShow);
  window.addEventListener('pagehide', onHide);
  open();

  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pageshow', onShow);
    window.removeEventListener('pagehide', onHide);
  };
}
