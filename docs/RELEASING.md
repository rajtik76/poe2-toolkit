# Releasing

All packages share one version and are released together, unchanged ones too:

1. Read the docs of every package that changed since the last release (its
   `README.md` and `DATA.md`, and the Explorer's `README.md` and Docs notes in
   `apps/explorer/src/docs/`) against `git diff <last release>..main -- packages/<pkg>`.
   `npm run check:docs`, which CI runs, finds a function or a table no doc names, a
   broken link and an example that does not compile. It cannot tell whether a sentence
   still says what the code does: that is this step.
2. `node scripts/set-version.mjs <version>`, then `npm install`. CI fails when the
   versions differ (`npm run check:versions`).
3. `npm run schema:update` takes over dat-schema's latest build as the one ggpk ships. It
   blesses the live patch with the old build, then decodes it with the new one and runs every
   suite, all in a temporary folder, and puts the old file back when anything fails. Name the
   new build in ggpk's `CHANGELOG.md`.
4. Write the changes since the last release under `## [<version>]` in every
   `packages/<pkg>/CHANGELOG.md`; a package without any says so.
5. Bless the golden data with this working copy and run the suites on it:
   `npm run build`, `node scripts/golden-fixtures/setup.mjs --bless`, then `npm test`. It
   shows before the release what step 7 would show after it: a suite that reads only the
   last release's data, its keys or its fields. Fix the suite in the same release.
   Two checks start from nothing, as the deploy and a new user do: `npm run check:extract`
   decodes the live patch with the schema ggpk ships, and then with dat-schema's latest build,
   whose failure is only a warning (the push, CI and the release run it; the daily workflow
   fails on both), and
   `npm run check:image:fresh` builds the Explorer's image from the commit (the push runs it,
   with Docker running).
6. Commit it all and push `main` once. Do not tag by hand: the workflow creates the
   tags.
7. Once npm has every package at the new version, bless the golden data with it and run
   the suites: `node scripts/golden-fixtures/setup.mjs --bless --bless-release`, then
   `npm test`. A suite that held a change back as newer than the golden data fails now
   that the release has it: compare it with the golden data like the rest. The weekly
   Golden workflow fails on it otherwise.

A push to `main` that touches a `packages/*/package.json` runs
`.github/workflows/release.yml`, once for all of them. It builds
and tests the workspaces,
publishes the versions missing from npm in dependency order, then tags each one
`<package>-v<version>` and publishes its GitHub Release with that changelog
section as the notes. A version without changelog notes stops the run before
anything is published. Versions already on npm and already released are skipped,
so rerunning a partial release is safe. The Actions tab also allows releasing a
single package or a dry run.

Each npm package needs its own saved **Trusted Publisher** connection in its
Settings tab: GitHub Actions, owner `rajtik76`, repository `poe2-toolkit`, workflow
filename `release.yml`, and an empty environment. Enable **Allow npm publish**
for automatic publication. **Allow npm dist-tag** is not required. Publishing
access can remain **Require two-factor authentication and disallow bypass 2fa
tokens**. Use **Set up connection** in the Trusted Publisher form and complete
2FA; **Update Package Settings** saves the separate publishing access settings.
No npm token is needed in GitHub secrets.

A package that is not on npm yet has no Settings tab to connect: its first
version is published by hand, with an npm token of an account that may publish
under `@poe2-toolkit` (`npm publish --access public` in its folder, after
`npm run build`). Then save its Trusted Publisher connection as above; every
later version goes through the workflow, with provenance.
