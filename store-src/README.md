# Econogreen Apps source layout

The four public entry points remain deployable exactly as before: `index.html`, `style.css`, `app.js`, and `functions/download/[app].js`. They are generated, committed artifacts. **Edit the organized source here, not the generated entry points.** The build is dependency-free and does not fetch or copy binaries, media, or release data.

- `html/`: page shell, navigation, hero, catalog controls, individual app cards, footer/dialog.
- `styles/`: CSS in original cascade order; foundation, navigation, hero, catalog, individual motion effects and download UI.
- `javascript/`: initial catalog/gallery controls, persistent range storage and transfer logic, standard downloads, and separate display effects. The initial shared-scope fragments are `.inc.js`; do not load them individually in a browser.
- `server/`: release catalog, history, range response, default version, manifest validation, request router. Keep the worker route and manifest naming unchanged.
- `manifest.json`: explicit concatenation order, including exact whitespace; do not reorder files casually.

## Workflow

From the repository root with Node.js installed:

1. Edit the relevant source fragment(s).
2. Run `node tools/build-store.mjs`.
3. Run `node tools/build-store.mjs --check`, `node --check app.js`, and `node --input-type=module --check < 'functions/download/[app].js'`, and `node tools/test-store-downloads.mjs`.
4. Preview the same homepage and download routes; check search/filter, image gallery, mobile layout, resume/cancel, explicit version and native routes before publishing a behavioral edit.

The initial structural migration intentionally reproduces the original files byte-for-byte. This keeps asset URLs, CSS cascade, listener order, release versions, response headers, and download ranges unchanged. Do not change releases, media files, update feeds, or the existing Pages deployment configuration as part of a design-only edit.
