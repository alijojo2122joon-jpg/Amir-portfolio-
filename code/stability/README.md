# Storefront stability pass

The main store uses separate scripts for:
- `app.js`: search, filters, gallery, and resumable releases.
- `storefront-ui.js`: activity budget and visibility state.
- `storefront-media.js`: existing soundtrack and deferred video posters.
- `intro.js`: six-second intro, always fails open.
- `leather-motion.js`: limited decorative scroll motion.
- `voice-guidance.js`: recorded interface messages.

The old winter, fluid and dynamically generated PCB layers were redundant with the
leather system. The store now uses only the static leather shapes and a small
scroll response, with fewer moving layers on mobile and no motion in data-saving
or weak-device mode. Native lazy images and explicit hidden states keep the
catalog visible without depending on animation observers. All download URLs,
sizes, checksums and release formats remain unchanged.

Run:
```sh
node code/stability/test-stability.cjs
node code/intro/test-intro.cjs
node code/motion/test-motion.cjs
node code/voice/test-guidance.cjs
```
Browser smoke tests still need to cover desktop and mobile viewport, filters,
gallery, voice, intro completion, and one small real download after deployment.
