import { NEW_TAB } from '../ui/ExternalLink';
import { OutArrow } from '../ui/icons';
import { EXILE_LOGO, EXILE_PICTURE, EXILE_SITE } from './exile';
import type { ExileUse } from './exile';

/** The filled link into exile2exile. Its orange is on nothing else of the site. */
export function ExileButton({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="exile-button" {...NEW_TAB}>
      {children}
      <OutArrow />
    </a>
  );
}

/** The menu's card of exile2exile: its picture, its logo and that it runs on the toolkit. */
export function ExileCard() {
  return (
    <a href={EXILE_SITE} className="exile-card" {...NEW_TAB}>
      <img className="exile-picture" src={EXILE_PICTURE} alt="" />
      <span className="exile-card-text">
        <img src={EXILE_LOGO} alt="" width={34} height={19} />
        <span>
          <strong>exile2exile</strong>
          <span>Uses this toolkit</span>
        </span>
        <OutArrow />
      </span>
    </a>
  );
}

/** Under a sheet's drawing: what players do with it in exile2exile, and the way there. */
export function ExileStrip({ use }: { use: ExileUse }) {
  return (
    <aside className="exile-strip" aria-label="In exile2exile">
      <img src={EXILE_LOGO} alt="exile2exile" width={44} height={24} />
      <p>{use.line}</p>
      <ExileButton href={use.href}>{use.open}</ExileButton>
    </aside>
  );
}
