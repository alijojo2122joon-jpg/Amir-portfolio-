# Econogreen Apps entrance

The entrance is intentionally independent from the storefront and its download functions.

- `intro.css`: original graphite/ceramic circuit-board scene, responsive CSS and six-second choreography.
- `intro.js`: lifecycle and accessibility (Skip, Escape, reduced-motion, session replay), deterministic particle geometry, phase interpolation, WebGL point renderer and Canvas fallback. No remote dependencies, asset requests, audio or tracking.
- `index.html`: two versioned asset references only. Existing catalog, download URLs, media, worker functions and update manifests are unchanged.

## Timeline

0–1.45s: particle field gathers. 1.45–3.30s: circuitry/device formation. 3.30–5.05s: particles morph into the Econogreen paw. 5.05–5.42s: mark settles. 5.42–6.00s: fade into the store.

## Manual QA

1. Open `/` in a fresh session, or open `/?replay-intro=1` to replay. Confirm the six-second scene contains no rendered text. A small accessible Skip icon remains.
2. Let playback end; ensure the existing catalog, navigation, search, and download links become usable. Check that reloading in the same session does not replay unless requested.
3. Replay and test Skip/Escape. Try deep links such as `/#downloads` and a reduced-motion device; they must bypass the entrance.
4. On a device without WebGL, ensure Canvas renders and automatically reduces particle density if slow. No download or application functionality should be changed.

Run the dependency-free lifecycle smoke test with `node code/intro/test-intro.cjs` from the repository root. It uses mocked DOM/rendering, not a GPU or physical phone; verify real rendering separately.
