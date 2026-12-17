# Releasing a package

To release a package, bump its version in `packages/<pkg>/package.json` and
write the changes since its last release under `## [<version>]` in
`packages/<pkg>/CHANGELOG.md`, in the same commit. Push it to `main`. Do not tag
by hand: the workflow creates the tags.

A push to `main` that touches a `packages/*/package.json` runs
`.github/workflows/release.yml`, once however many packages it bumps. It builds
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
