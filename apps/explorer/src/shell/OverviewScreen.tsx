import { NEW_TAB } from '../ui/ExternalLink';
import { EXILE_PICTURE, EXILE_REPO, EXILE_SITE, EXILE_USES } from './exile';
import { ExileButton } from './ExileLinks';
import { SHEET_ABOUT } from './overviewSheets';
import { sheetHref, SHEETS } from './sheets';
import type { DataSheetKey, Sheet } from './sheets';

type DataSheet = Extract<Sheet, { key: DataSheetKey }>;

const isData = (sheet: Sheet): sheet is DataSheet => sheet.group !== null;

/** The page the site opens on: exile2exile, which the toolkit runs in, then each sheet with its packages and its place in that app. */
export function OverviewScreen() {
  return (
    <main className="overview">
      <div className="overview-lead">
        <div>
          <h1>See the toolkit at work in exile2exile</h1>
          <p>A free Path of Exile 2 build planner. Its passive tree, gear, skills and tooltips come from the packages you can inspect here.</p>
          <div className="overview-actions">
            <ExileButton href={EXILE_SITE}>Open exile2exile</ExileButton>
            <a href={EXILE_REPO} className="ui-button" {...NEW_TAB}>
              Read its source
            </a>
          </div>
        </div>
        <a href={EXILE_SITE} className="overview-picture" {...NEW_TAB}>
          <img className="exile-picture" src={EXILE_PICTURE} alt="Exile to Exile: free Path of Exile 2 tools, made by a player" width={1200} height={630} />
        </a>
      </div>
      <h2>From the game files to the app</h2>
      <p>Open a sheet to inspect its data and code. Beside each are its packages and what exile2exile uses it for.</p>
      <ul className="overview-sheets">
        {SHEETS.filter(isData).map(({ key, label }) => (
          <li key={key}>
            <a href={sheetHref(key)} className="overview-sheet">
              <strong>{label}</strong>
              <span>{SHEET_ABOUT[key].about}</span>
            </a>
            <span className="overview-packages">{SHEET_ABOUT[key].packages.join(', ')}</span>
            <span className="overview-use">{EXILE_USES[key].place}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
