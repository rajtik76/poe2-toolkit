import { Button } from '@headlessui/react';
import { useState } from 'react';
import { ExternalLink, NEW_TAB } from '../ui/ExternalLink';
import { IconButton } from '../ui/IconButton';
import { CrossIcon, DownIcon, PanelIcon, SearchIcon } from '../ui/icons';
import { NARROW, useMedia } from '../ui/useMedia';
import { useStored } from '../ui/useStored';
import { EXILE_LOGO, EXILE_SITE } from './exile';
import { ExileCard } from './ExileLinks';
import { AUTHOR_SITE, LEGAL_HREF, TOOLKIT_REPO } from './links';
import { SHEET_GROUPS, sheetHref, sheetOf, SHEETS } from './sheets';
import type { Sheet, SheetKey } from './sheets';

/** Where a menu beside the sheet leaves its panels no room: styles.css lays an open one over the sheet. */
const TIGHT = '(max-width: 1120px)';

/** Whether the menu is open: as the browser remembers it, but in a tight window closed on every page, as it covers the sheet. */
function useNavOpen(): [boolean, (open: boolean) => void] {
  const tight = useMedia(TIGHT);
  const [tightOpen, setTightOpen] = useState(false);
  const [open, setOpen] = useStored<boolean>('nav-open', true);

  return tight ? [tightOpen, setTightOpen] : [open, setOpen];
}

function ProductName() {
  return (
    <>
      <span className="product-name">POE2-TOOLKIT</span>
      <span className="product-app">Explorer</span>
    </>
  );
}

function Brand() {
  return (
    <a href={sheetHref('overview')} className="product">
      <ProductName />
    </a>
  );
}

/** The menu closed on a narrow screen: the sheet's name, which opens the choice of another, and the search. */
function NavBar({ current, onOpen }: { current: SheetKey | null; onOpen: () => void }) {
  return (
    <nav className="sheet-nav nav-bar" aria-label="Sheets, hidden">
      <Button className="nav-current" aria-expanded={false} onClick={onOpen}>
        {current === null || current === 'overview' ? <ProductName /> : <strong>{sheetOf(current).label}</strong>}
        <DownIcon />
      </Button>
      <a href={sheetHref('search')} className="ui-icon-button" aria-label="Search everything">
        <SearchIcon />
      </a>
    </nav>
  );
}

function SheetLink({ sheet, current }: { sheet: Sheet; current: SheetKey | null }) {
  return (
    <a href={sheetHref(sheet.key)} className="sheet-link" {...(sheet.key === current && { 'aria-current': 'page' as const })}>
      {sheet.label}
    </a>
  );
}

/** The box that opens the search sheet with what was typed: a plain form, its fields the sheet's own parameters. */
export function SearchBox() {
  return (
    <form className="nav-search" action="./" role="search">
      <SearchIcon />
      <input type="hidden" name="sheet" value="search" />
      <input name="q" aria-label="Search everything" placeholder="Search everything" enterKeyHint="search" autoComplete="off" />
    </form>
  );
}

/** The menu on the left: the search, the sheets by group (none current on a page that is no sheet), exile2exile, the patch. Hidden, it leaves a narrow strip, on a narrow screen a bar. */
export function SheetNav({ patch, current }: { patch: string | null; current: SheetKey | null }) {
  const [open, setOpen] = useNavOpen();
  const narrow = useMedia(NARROW);

  if (!open && narrow) {
    return <NavBar current={current} onOpen={() => setOpen(true)} />;
  }

  if (!open) {
    return (
      <nav className="sheet-nav nav-strip" aria-label="Sheets, hidden">
        <IconButton label="Show the menu" onClick={() => setOpen(true)}>
          <PanelIcon side="left" />
        </IconButton>
        <a href={sheetHref('search')} className="ui-icon-button" aria-label="Search everything">
          <SearchIcon />
        </a>
        <a href={EXILE_SITE} className="exile-mark" {...NEW_TAB}>
          <img src={EXILE_LOGO} alt="Open exile2exile" width={30} height={17} />
        </a>
      </nav>
    );
  }

  return (
    <nav className="sheet-nav" aria-label="Sheets">
      <div className="nav-head">
        <Brand />
        <IconButton label="Hide the menu" onClick={() => setOpen(false)}>
          {narrow ? <CrossIcon /> : <PanelIcon side="left" />}
        </IconButton>
      </div>
      <SearchBox />
      <div className="sheet-links">
        <SheetLink sheet={sheetOf('overview')} current={current} />
        {SHEET_GROUPS.map((group) => (
          <div key={group} className="sheet-group" role="group" aria-label={group}>
            <span aria-hidden="true">{group}</span>
            {SHEETS.filter((sheet) => sheet.group === group).map((sheet) => (
              <SheetLink key={sheet.key} sheet={sheet} current={current} />
            ))}
          </div>
        ))}
      </div>
      <div className="nav-foot">
        <ExileCard />
        <p>
          {patch !== null && (
            <span className="patch">
              Patch <span className="value">{patch}</span>
            </span>
          )}
          <ExternalLink href={TOOLKIT_REPO}>GitHub</ExternalLink>
          <a href={LEGAL_HREF}>Legal</a>
        </p>
        <p>Game data and art belong to Grinding Gear Games. Not affiliated with or endorsed by them.</p>
        <a href={AUTHOR_SITE} className="made-by" {...NEW_TAB}>
          Made by <img src="brand/rajtmajer-wordmark-white.svg" alt="Vladislav Rajtmajer" height={16} />
        </a>
      </div>
    </nav>
  );
}
