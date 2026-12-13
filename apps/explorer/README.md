# poe2-toolkit EXPLORER

A reference viewer for what the toolkit produces, raw: each object at every stage
it passes through, with the code that gets it. It reads like technical
documentation, not a game portal. Private, never published to npm.

Live at **[poe2-toolkit.rajtik.com](https://poe2-toolkit.rajtik.com)**.

<p align="center">
  <a href="https://poe2-toolkit.rajtik.com">
    <img src="https://github.com/rajtik76/poe2-toolkit/releases/download/tree-react-v2.3.0/explorer-demo.gif" alt="poe2-toolkit Explorer: the passive tree and the class hub, each object at every stage with the code that gets it" width="720">
  </a>
</p>

The plan and the decisions behind it are in
[issue #13](https://github.com/rajtik76/poe2-toolkit/issues/13).

The one rule: the app does no transformation of game data of its own. Filtering,
sorting, search and rendering are fine; anything else it needs is a gap in the
toolkit and goes there as an issue, if a real app (exile2exile) works around the
same gap in its own code.

## Run it

```sh
npm run build                            # once, for the extractor's CLI
npm run data -w @poe2-toolkit/explorer   # writes public/data/tree/ (gitignored)
npm run dev -w @poe2-toolkit/explorer
```

`npm run data` reuses the decoded tables and the bundle cache in `.ggpk-extract/`
(`POE2_GGPK_EXTRACT` overrides the path). On a fresh machine run
`node scripts/golden-fixtures/setup.mjs` from the repo root first.

The script refuses to run when the cache holds another patch than the tables,
since the bundle loader would delete the whole cache. A build server with an
empty or disposable cache passes `--allow-cache-reset`.

The toolkit packages resolve from their `src/`, so a library change shows here
at once, without a build or a release.

Other scripts, all with `-w @poe2-toolkit/explorer`:

| Script | What it does |
| --- | --- |
| `npm run build` | Typecheck, then a static build into `dist/` (the data in `public/` is copied along). |
| `npm run preview` | Serve that build locally. |
| `npm test` | Unit and component tests (Vitest, jsdom). They need no game data. |
| `npm run typecheck` | `tsc --noEmit`. |

The site is static: no backend, no database. It is served from
`https://poe2-toolkit.rajtik.com/`.

## Deploy

`Dockerfile` builds the whole thing from the repo root: it installs the
workspace, builds the packages, extracts the passive tree for the patch that is
live at that moment straight from GGG's CDN, builds the site and serves it with
nginx (`nginx.conf`). Nothing from the game is in the repo or the image source.

```sh
docker build -f apps/explorer/Dockerfile .
```

It runs on a self-hosted Coolify server. A push to `main` rebuilds it. A new
game patch does too: `.github/workflows/explorer-patch.yml` compares the live
patch with the deployed `data/tree/meta.json` every half hour and, when they
differ, asks Coolify for one deploy without the build cache. A failed build
leaves the last good site up and is not retried until the next push or patch.

## Screens

The screens are numbered like the sheets of a drawing set; `?sheet=classes`
picks the second. Both built sheets share one layout (`SheetScreen`): the bar on
top, then a list, the drawing and the detail panel. The detail panel shows the
picked object at each stage, the calls that produce it, and a Docs tab: a few
sentences on how the toolkit gets it, linked to the section of tree-core's
README and to the source file. The open tab stays as you pick another object.

1. **Passive tree.** One node at its three stages: the extractor's
   `ExportNode`, the `TreeNode` after `normalizeGggTree`, and the `PlacedNode`
   from `buildScene`, plus a Code tab with the calls that produce each.
   - Left, the parts list: search by name, stat text or id, filter by node
     kind, every node in a virtualised list with a sticky Name / Id header.
   - Middle, `TreeView`: search hits and the picked node get a ring; picking
     from the list pans to the node.
   - Right, the detail panel: the node's kind and id, its stat lines as game
     text, the stage tabs, the code and the docs. It resizes from its left edge
     (drag, or the arrow keys); both side panels can be hidden.
   - The top bar switches class, ascendancy (both from tree-extractor's
     `classes.json`), art or vector render, and node ids. The picked node is in
     the URL (`?node=52`), so it can be linked.
2. **Classes and the hub.** How the centre of the tree is put together and
   where each class starts.
   - Left, the hub, then every class with its ascendancies, from
     `classes.json`.
   - Middle, the hub alone as a still picture: the class portrait in its frame,
     the gold ring turned onto the picked class, and the picked ascendancy's
     disc moved into the hub, its nodes as plain placeholders. Vector render
     shows the frame the core describes (`centre.rim`).
   - Right, the hub (`classes.json`, `CentreArt`, `scene.centre`), a class
     (`ExportClass`, `ClassDef`, its `ClassAnchor`) or an ascendancy (its
     export, `AscendancyDef`, where its disc lands), each with the images
     `hubArt` names. The pick is in the URL (`?sheet=classes&class=0&ascendancy=Lich`).
3. Gems, 4. Items, 5. Search across everything: next.

## Code layout

| Path | What |
| --- | --- |
| `src/data/` | Loading the extractor's output (`meta.json`, `data.json`, `classes.json`, atlases) and normalising it with tree-core. `classes.ts` is the one way the screens read the classes. |
| `src/tree/` | The tree screen: search and filter helpers, the URL state, the code sample, its components. |
| `src/classes/` | The classes screen: the pick and its URL state, the class list, the detail panel, the code sample. |
| `src/inspector/` | The JSON and code views, the tokenizer that colours them, and the stage panel both screens use. |
| `src/docs/` | The Docs tab: the notes per kind of object and their links into tree-core's README and source. |
| `src/shell/` | The sheets, their shared layout and bar, the navigation, the footer and the outbound links. |
| `src/ui/` | Shared controls and their styles, used by every screen. |
| `scripts/extract-tree.mjs` | Writes `public/data/tree/` from the GGPK extract. |
| `Dockerfile`, `nginx.conf` | The production image: extraction at build time, static nginx. |

## UI

Plain CSS, no framework. `src/ui/tokens.css` holds the brand's colours and
fonts as CSS variables. `src/ui/` holds the shared controls: `Field`, `Label`,
`Select`, `SegmentedControl`, `Switch`, `ToggleChip`, `Badge`, `IconButton`,
`SearchInput`, `ExternalLink`, `Tabs`, `CopyButton`, `VirtualList`,
`TitleBlock`, `Sidebar` and the side panels, with their styles in `src/ui/ui.css` under a
`ui-` prefix. A screen builds from those and adds only its layout to
`src/styles.css`.

Two colour rules worth keeping:

- Small text never sits on the saturated brand orange `#FF6A00`; it reads
  poorly there. A filled badge uses the deeper `--orange-deep` instead.
- JSON and code use a classic editor colour scheme on an opaque ground, apart
  from the brand colours, so data reads as code.

## Legal

The hosted site shows Grinding Gear Games' data and art and says so in its
footer. This project is not affiliated with or endorsed by Grinding Gear Games.
The Rajtmajer marks in `public/brand/` and the favicon are the author's own.
