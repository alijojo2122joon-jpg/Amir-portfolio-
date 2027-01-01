# Recorded interface guidance

A separate, dependency-free audio module (`voice-guidance.js` and `voice-guidance.css`) plays owner-approved English voice clips in response to trusted user actions. No external service, tracking, speech API, or audio autoplay is required.

## Assets

The owner-provided 55.25-second master contains 21 complete announcements. The omitted “Voice guidance enabled” is assembled from the matching words present in that recording. All 22 announcements are separated, padded, peak-controlled, and encoded as 24 kHz mono MP3. Three additional clips are derived from the same material for precise platform-specific download instructions. `segments.json` preserves the edit timings. The total audio payload is below 400 KB; files load only when needed.

## Integration

- Download buttons announce the selected platform and advise staying on the page. Native-browser links do not falsely claim a managed in-page download.
- Real download status mutations drive completion, pause, cancellation, and errors; a quick completion is queued behind the instruction rather than cutting it off.
- Search, filters, gallery, About, navigation, and music state have their own clips.
- Voice guidance can be turned off and on, persists locally, uses one audio player, and temporarily lowers existing background music without replacing it. The download engine, release files, and update functions are unmodified.

Run `node code/voice/test-guidance.cjs` from the repository root for dependency-free control routing and state tests. Verify playback, navigation, and the toggle in a real browser after publishing.
