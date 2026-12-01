# Releasing Reply Chime

`0.1.0` is the first local preview. Wait for written Windows acceptance and complete a clean-profile installation before tagging or publishing. The first version with all acceptance criteria met is `1.0.0`. New presets and settings are minor releases. Bug fixes are patches. Breaking schema, package identity or installation changes are major versions.

1. Set the real GitHub `repository.url` in `package.json`. Choose the version. Update the lockfile, changelog, and any version or compatibility examples that changed.
2. Run `npm ci`, `npm run build`, `npm test`, and `npm pack --dry-run`. Check the package allowlist and ensure the bundled client is tracked.
3. Commit the release version using a Conventional Commit. Run `npm run pack`. Verify the resulting tarball, source ZIP and `SHA256SUMS`.
4. Obtain approval to push and release. Push the commit to `main`, create the annotated tag `git tag -a v1.0.0 -m "v1.0.0"`, and push that tag. Use the version you actually committed.
5. GitHub Actions runs the verification and opens a draft with the three assets. If you instead make a release manually, upload the TGZ, ZIP, and checksums from the tagged commit. Release notes include DSH versions, operating systems verified and any known limits.
6. Download the draft TGZ as a maintainer and install it on a clean profile or another machine before publishing. After publication, repeat as an ordinary downloader.

`npm run pack` archives the committed tree. Commit source and generated changes before running it. The previous temporary plugin's declaration is outside this repository. Check that the release contains no personal paths, settings, logs or DSH internal documentation.
