# Contributing

Thanks for taking an interest. This is a small project, so there is no process
to speak of: open an issue if you want to discuss something first, or just send
a pull request.

## The one hard rule: no game data

Nothing derived from Path of Exile 2 belongs in this repository. Not data, not
art, not test fixtures, not hashes of either.

A pull request that commits extracted output, however small or convenient,
cannot be merged. `.ggpk-extract/` and `.golden-fixtures/` are gitignored for
this reason.

## Only the live game

The toolkit follows the live version of the game and nothing older (see
[Scope](README.md#scope-the-live-game-only)). A change that keeps a mechanic the
game has dropped, or that reads an older patch, will not be merged.

## Getting set up

Node 22 or newer. The packages are ESM only.

```sh
npm install        # links all workspaces
npm run build      # builds in dependency order
```

Unit tests run with no game data at all:

```sh
npm test
```

The characterization and 1:1 verification suites need a local extract and golden
fixtures. Generating them takes about a minute and roughly a gigabyte of disk:

```sh
npm run build
npm run fixtures:extract
npm run fixtures:bless
```

See [docs/GOLDEN_FIXTURES.md](docs/GOLDEN_FIXTURES.md) for what those do and what
they cost. Suites that need fixtures skip themselves when the fixtures are
absent, which is also why CI skips them on every push. The weekly Golden
workflow runs them on a throwaway runner, against the last npm release.

## Before you commit

Run the full gate. It is what CI runs, and it is cheap:

```sh
npm run ci
```

That covers build, typecheck, lint, the README package-table check, the docs
against the code (`npm run check:docs`: every public function and table read is
named, every link leads somewhere, every example type-checks), the shared version
and tests with coverage. Coverage thresholds are enforced per package, so a new file with no
tests will fail the build rather than quietly lower the bar. Every package is
held at 100 %, measured without game data. A fallback for something the code
itself guarantees is not a branch to test: state the invariant (`!` and a short
comment) and let a broken one fail loudly. No `v8 ignore`.

CI puts the coverage of every package in the run's summary, and on a pull
request in a comment that each push updates (`npm run coverage:report` prints
it locally after `npm run test:coverage`).

## How the packages fit together

Worth knowing before you put code somewhere:

- `ggpk` is the only package that touches the network, apart from
  `patch-version`, which asks the patch server for the live version and
  nothing else. If you find yourself adding a fetch anywhere else, it probably
  belongs behind `GgpkSource`.
- Extractors take a `GgpkSource` and return typed data. They do no I/O of their
  own and never write to disk; their CLIs do that.
- `tree-core`, `mod-core`, `item-core`, `gem-core` and `paperdoll-core` hold the game's rules, headless and with no
  geometry. They depend on no extractor and not on `ggpk` (`npm run check:layers`): a rule an extractor needs too
  goes into a core package, which the extractor then depends on.
- `stat-descriptions` writes a stat as the game does.
- `tree-scene`, `paperdoll-scene` and `skillpanel-scene` place what the cores hold: a positioned scene
  out, no rendering concerns.
- `tooltip-core` turns a node, a gem, an augment or an item into its tooltip as
  data; `tooltip-react` draws it, in the other views too.
- `tree-react`, `paperdoll-react` and `skillpanel-react` draw what the scene holds
  and report clicks and drags; `tree-react` owns pan and zoom too. Engine logic
  does not belong here.

Each package has its own README describing its contract in detail.

## Commits and releases

Commit messages follow Conventional Commits, scoped by package where it makes
sense: `fix(ggpk): ...`, `feat(item-extractor): ...`, `docs: ...`.

All packages share one version and are released together: see
[docs/RELEASING.md](./docs/RELEASING.md).

## License

By contributing you agree that your work is licensed under the MIT License, the
same as the rest of the project.
