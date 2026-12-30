# Changelog

## 0.2.0-alpha.4 · Saved files and local export

- Keep verified previews on demand, optionally keep future accepted previews, reopen files, queue a copy to send again and delete stored copies.
- Export to a writable drive where approved. Support the system share sheet, including Save to Files on compatible Apple devices.
- Expand image, text, audio and video formats, native PDF viewing and save-only receipt for unsupported files.
- Use bounded native checksum preparation with an incremental fallback. Remove an extra wait between asynchronous checkpoint reads.
- Add restart, storage failure, mocked sharing and checksum regression tests.

## 0.2.0-alpha.3 · Public testing and update notifications

- Compare the displayed build with the waiting service worker after a refresh. Clear stale notices across tabs and reload once when the user accepts an update.
- Protect drafts, queued files, connections and transfers while an update waits.
- Show the build in Diagnostics and include it in copied issue reports.
- Expand the README and issue templates with two-device tests, redacted screenshots, exact platform versions and TV saving guidance.
- Add a real service worker upgrade test for normal refresh, multiple tabs and identical builds.

## 0.2.0-alpha.2 · TV, touch and controller support

- Enable sending on TV and console browsers with file pickers. Create Carriage Share inside an approved directory where possible.
- Keep pasted notes and links in their editor. Add clipboard buttons, native keyboard shortcuts, phone keyboard input and localized pairing digits.
- Add controller navigation, TV color keys, media controls, focus recovery and an in-app reference.
- Group related actions and help buttons, improve small and large layouts and replace the blue tap flash with shaped press feedback.
- Replace unsolicited browser downloads on recognized TVs with temporary in-page viewing and playback after verification.
- Add a manual preview setting for unrecognized browsers and clear guidance for unsupported formats.
- Keep TV file selection explicit, disable unsupported items and avoid automatic ZIP bundling.
- Add TV transfer tests for remote input, safe text display, image decoding, audio, video and missing browser APIs.
- Preserve issue templates and Sponsors configuration in future source ZIPs.

Hardware compatibility varies. The test profiles run in Edge, without physical Tizen or webOS hardware.

## 0.2.0-alpha.1 · Automatic recovery

- Bound the wait for server confirmation, detached stale socket callbacks and added automatic HTTP failover.
- Check receiver progress and repair missing data, file offers and completion acknowledgments.
- Restore a single active approved browser download after a short receiver reload when the pairing and checkpoint survive.
- Preserve the ordered pairing and negotiation batch when the Pages route returns HTTP 404. Other ambiguous network errors only replay safe messages.
- Added deterministic failure tests and two-browser interruption tests. No changes to the live Worker or its bindings.

### Release checks

The original 15-second timeout occurred while waiting for the receiver to register after reload. That run has no handshake trace. In an isolated reproduction the old client opened two sockets and issued no HTTPS request by 15 seconds. On the final preview three silent-socket loads reached the real polling service in 3.55–3.77 seconds. These are sample measurements on one network.

Edge also completed direct, WebSocket and HTTPS transfers, automatic same-tab checkpoint recovery, simulated loss of an offer or chunk, and pairing with injected 404 responses. The tests compare downloaded bytes. The original manual pause and retry path, named ZIP creation and rejection of a corrupted packet passed. Eight simulated layouts passed. Physical mobile networks, TV browsers and consoles still need community testing.

## 0.2.0-alpha · Carriage Public Alpha

- Split the browser source into UI, navigation, discovery, direct connection, storage and transfer modules. Bundle browser dependencies at build time.
- Introduced a private signaling service behind the Pages origin with WebSocket and HTTP fallback. Removed PeerJS and runtime CDN loads.
- Added private pairing, request approval, blocking, code rotation, discovery controls and a name prompt.
- Matched the two pairing cards, added contextual help and a fourth transfer screen with pause, progress, rate and ETA.
- Added per-recipient selection, receiver renaming, folder modes, queue ordering, undo, integrity verification and retry.
- Added separate versioned deployment and source packages, browser tests and contribution guidance.
