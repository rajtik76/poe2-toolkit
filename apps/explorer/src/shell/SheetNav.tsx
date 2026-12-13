import { ExternalLink } from '../ui/ExternalLink';
import { Label } from '../ui/Label';
import { Numbered } from '../ui/Numbered';
import { AUTHOR_SITE, TOOLKIT_REPO } from './links';

/** The screens of the explorer, numbered like the sheets of a drawing set. Only the tree is built so far. */
export const SHEETS = [
  { number: '01', label: 'Tree', ready: true },
  { number: '02', label: 'Gems', ready: false },
  { number: '03', label: 'Items', ready: false },
  { number: '04', label: 'Search', ready: false },
] as const;

export function SheetNav({ patch }: { patch: string | null }) {
  return (
    <nav className="sheet-nav" aria-label="Sheets">
      <div className="product">
        <ExternalLink href={TOOLKIT_REPO} className="product-name">
          POE2-TOOLKIT
        </ExternalLink>
        <span className="product-app">Explorer</span>
      </div>
      {SHEETS.map((sheet) =>
        sheet.ready ? (
          <a key={sheet.number} href="./" className="sheet-tab" aria-current="page">
            <Numbered number={sheet.number}>{sheet.label}</Numbered>
          </a>
        ) : (
          <span key={sheet.number} className="sheet-tab" aria-disabled="true" title="Not built yet">
            <Numbered number={sheet.number}>{sheet.label}</Numbered>
          </span>
        ),
      )}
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
        <span>Game data and art belong to Grinding Gear Games. Not affiliated with or endorsed by Grinding Gear Games.</span>
      </div>
      <a href={AUTHOR_SITE} className="made-by">
        Made by <img src="brand/rajtmajer-wordmark-white.svg" alt="Vladislav Rajtmajer" height={20} />
      </a>
    </footer>
  );
}
