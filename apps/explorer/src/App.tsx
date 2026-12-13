import { useCallback } from 'react';
import { ClassesScreen } from './classes/ClassesScreen';
import { readPick, withPick } from './classes/pick';
import type { ClassPick } from './classes/pick';
import type { Fetchers } from './data/fetchers';
import { useGems } from './data/useGems';
import { useTree } from './data/useTree';
import { GemsScreen } from './gems/GemsScreen';
import { readGemPick, withGemPick } from './gems/urlState';
import type { GemPick } from './gems/urlState';
import { LoadNotice, Page } from './shell/Page';
import { readSheet } from './shell/sheets';
import type { SheetKey } from './shell/sheets';
import { TreeScreen } from './tree/TreeScreen';
import { readSelectedNode, withSelectedNode } from './tree/urlState';

/** Keeps a pick in the URL without a new history entry, so a pick can be linked. */
function useUrlKeeper<T>(withValue: (href: string, value: T) => string): (value: T) => void {
  return useCallback((value: T) => window.history.replaceState(null, '', withValue(window.location.href, value)), [withValue]);
}

/** The sheets drawn from the passive tree: the tree itself and the classes. */
function TreeSheets({ sheet, base, fetchers }: { sheet: Exclude<SheetKey, 'gems'>; base: string; fetchers: Fetchers }) {
  const { source, resources, error } = useTree(base, fetchers);
  const keepNode = useUrlKeeper(withSelectedNode);
  const keepPick = useUrlKeeper<ClassPick>(withPick);

  let content;

  if (source === null) {
    content = <LoadNotice what="tree" error={error} />;
  } else if (sheet === 'classes') {
    content = <ClassesScreen source={source} base={base} initialPick={readPick(window.location.search)} onPick={keepPick} />;
  } else {
    content = (
      <TreeScreen
        source={source}
        base={base}
        resources={resources}
        initialNode={readSelectedNode(window.location.search)}
        onSelect={keepNode}
      />
    );
  }

  return (
    <Page sheet={sheet} patch={source?.patch ?? null}>
      {content}
    </Page>
  );
}

/** The gems sheet, which needs none of the tree. */
function GemsSheet({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const { source, error } = useGems(base, fetchers);
  const keepPick = useUrlKeeper<GemPick>(withGemPick);

  return (
    <Page sheet="gems" patch={source?.patch ?? null}>
      {source === null ? (
        <LoadNotice what="gems" error={error} />
      ) : (
        <GemsScreen source={source} base={base} initialPick={readGemPick(window.location.search)} onPick={keepPick} />
      )}
    </Page>
  );
}

/** The explorer: each sheet loads only the data it shows, from its own folder under `base`. */
export function App({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const sheet = readSheet(window.location.search);

  return sheet === 'gems' ? (
    <GemsSheet base={`${base}/gems`} fetchers={fetchers} />
  ) : (
    <TreeSheets sheet={sheet} base={`${base}/tree`} fetchers={fetchers} />
  );
}
