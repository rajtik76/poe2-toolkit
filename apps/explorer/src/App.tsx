import { useCallback } from 'react';
import type { Fetchers } from './data/treeBundle';
import { useTree } from './data/useTree';
import { Footer, SheetNav } from './shell/SheetNav';
import { TreeScreen } from './tree/TreeScreen';
import { readSelectedNode, withSelectedNode } from './tree/urlState';

export function App({ base, fetchers }: { base: string; fetchers: Fetchers }) {
  const { source, resources, error } = useTree(base, fetchers);
  const keepInUrl = useCallback((skill: number | null) => {
    window.history.replaceState(null, '', withSelectedNode(window.location.href, skill));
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
        <SheetNav patch={source?.patch ?? null} />
        {content}
      </div>
      <Footer />
    </div>
  );
}
