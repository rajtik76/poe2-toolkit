import { ExternalLink, NEW_TAB } from '../ui/ExternalLink';
import { Label } from '../ui/Label';
import { Numbered } from '../ui/Numbered';
import { AUTHOR_SITE, LEGAL_HREF, TOOLKIT_REPO } from './links';
import { SHEETS } from './sheets';
import type { SheetKey } from './sheets';

/** The nav on top: the product, the sheets (none current on a page that is no sheet), the patch. */
export function SheetNav({ patch, current }: { patch: string | null; current: SheetKey | null }) {
  return (
    <nav className="sheet-nav" aria-label="Sheets">
      <div className="product">
        <ExternalLink href={TOOLKIT_REPO} className="product-name">
          POE2-TOOLKIT
        </ExternalLink>
        <span className="product-app">Explorer</span>
      </div>
      <div className="sheet-tabs">
        {SHEETS.map((sheet) =>
          'href' in sheet ? (
            <a key={sheet.number} href={sheet.href} className="sheet-tab" {...(sheet.key === current && { 'aria-current': 'page' as const })}>
              <Numbered number={sheet.number}>{sheet.label}</Numbered>
            </a>
          ) : (
            <span key={sheet.number} className="sheet-tab" aria-disabled="true" title="Not built yet">
              <Numbered number={sheet.number}>{sheet.label}</Numbered>
            </span>
          ),
        )}
      </div>
      {patch !== null && (
        <div className="patch">
          <Label>Patch</Label>
          <span className="value">{patch}</span>
          <span className="dot" aria-hidden="true" />
        </div>
      )}
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-notes">
        <span>
          Source: <ExternalLink href={TOOLKIT_REPO}>poe2-toolkit on GitHub</ExternalLink>
        </span>
        <span>
          Game data and art belong to Grinding Gear Games. Not affiliated with or endorsed by Grinding Gear Games.{' '}
          <a href={LEGAL_HREF}>Legal</a>
        </span>
      </div>
      <a href={AUTHOR_SITE} className="made-by" {...NEW_TAB}>
        Made by <img src="brand/rajtmajer-wordmark-white.svg" alt="Vladislav Rajtmajer" height={20} />
      </a>
    </footer>
  );
}
