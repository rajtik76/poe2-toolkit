import { useCallback } from 'react';
import { ClassesScreen } from './classes/ClassesScreen';
import { readPick, withPick } from './classes/pick';
import type { ClassPick } from './classes/pick';
import type { Fetchers } from './data/treeBundle';
import { useTree } from './data/useTree';
import { Footer, SheetNav } from './shell/SheetNav';
import { readSheet } from './shell/sheets';
import { TreeScreen } from './tree/TreeScreen';
import { readSelectedNode, withSelectedNode } from './tree/urlState';

export function App({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const { source, resources, error } = useTree(base, fetchers);
  const sheet = readSheet(window.location.search);
  const keepInUrl = useCallback((skill: number | null) => {
    window.history.replaceState(null, '', withSelectedNode(window.location.href, skill));
  }, []);
  const keepPickInUrl = useCallback((pick: ClassPick) => {
    window.history.replaceState(null, '', withPick(window.location.href, pick));
  }, []);

  let content;

  if (error !== null) {
    content = (
      <div className="notice">
        <p>The tree data did not load: {error}</p>
        <p>
          Generate it with <code>npm run data -w @poe2-toolkit/explorer</code>.
        </p>
      </div>
    );
  } else if (source === null) {
    content = <div className="notice">Loading the tree…</div>;
  } else if (sheet === 'classes') {
    content = (
      <ClassesScreen
        source={source}
        base={base}
        resources={resources}
        initialPick={readPick(window.location.search)}
        onPick={keepPickInUrl}
      />
    );
  } else {
    content = (
      <TreeScreen
        source={source}
        base={base}
        resources={resources}
        initialNode={readSelectedNode(window.location.search)}
        onSelect={keepInUrl}
      />
    );
  }

  return (
    <div className="page">
      <div className="sheet">
        <SheetNav patch={source?.patch ?? null} current={sheet} />
        {content}
      </div>
      <Footer />
    </div>
  );
}
