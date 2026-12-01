# WinChess 2.0.2

**Download the browser extension:** https://winchess.pages.dev/extension/ — ready-to-use ZIP, setup steps, SHA-256 checksum and source links. No npm or GitHub account required for installation. The Pages build includes and verifies the download automatically. Python 3 is required to build the release archive, not to use it.

Version 2.0.2 supports named computer-opponent pages and same-document navigation into computer practice, unique legal takeback recovery, stricter screenshot orientation review, separated resampling scales, PNG/JPEG/WebP dimension checks before decode, and lower layout/preview churn. The extension is not enabled on human games. Browser source orientation memory is a suggestion only when current evidence is weak. The historical v1 notes below describe older releases, not the current behavior.

Version 2.0 hardens consecutive bot rounds: keep the overlay enabled and retain settings while a verified new initial board resets game history. Ordinary DOM remounts retain confirmed history; recovery is possible from the last legal position. Stockfish receives validated move history rather than only FEN. Adaptive and longer searches are optional; the default stays Balanced. The overlay remains bot-only. A standard initial board must be observed for reliable rematch recognition; board snapshots cannot always distinguish a rematch from a legal return to the starting arrangement.

Version 2.0 preserves the screenshot workflow and adds two optional modes:

- **Screen capture:** browser permission picker, local-only sampled frames, a bounded 12-frame buffer, approximate duplicate detection, and review after sharing stops. Leaving this mode stops tracks and discards frames. Portal support and the real browser picker require manual testing.
- **Training overlay:** a first-party legal chess board with optional automatic Stockfish recommendations, both-side study, local bot games, FEN loading, undo, promotion and rotation. Overlay geometry uses the board's own 8×8 coordinate system rather than screen pixels. Recommendations are canceled when positions or modes change.
- **External overlay:** optional unpacked Chromium extension for the Chess.com computer-practice route only. It checks rendered piece coordinates, tracks legal positions from the initial board, and draws locally computed recommendations over the original board. It fails closed on unsupported layouts, uncertain history and non-bot routes. No automatic moves or human-game integration. See [extension setup](extension/README.md).

Release verification includes the existing regression suite, browser tests and packaged extension smoke test. Live computer-page compatibility and real screen sharing also require manual acceptance. Version metadata alone is not evidence of a completed deployment or licensing clearance. No additional dependencies.


Local-first screenshot-based chess position analysis for puzzles, permitted bot games and post-game review. Previously ChessScan. The installed native Stockfish (19 recommended) and browser Stockfish.js 19.0.1 Lite are different engine builds; the browser edition is not equivalent in strength. No analytics, account, image upload server or paid backend.

## v1.0.4 automatic orientation maintenance release

Auto-detect remembers the last source orientation supported by multiple strong, agreeing recognition passes in the current tab. When subsequent scans have weak orientation evidence but both orientations are legal, the remembered source orientation can be used as an explicitly labeled assumption. Strong new evidence overrides it. Assumptions, conflicting scans, fallback regions and weak recognition do not update orientation memory. Display rotation remains independent. Changing the source orientation selector or reloading the page clears this in-memory evidence; explicit source orientation preferences still persist. An ambiguous screenshot requires review or explicit source selection, including when memory suggests an orientation. This is a heuristic, not proof that all boards have the right orientation.

## v1.0.3 maintenance release

Board view, screenshot orientation and side to move are independent. Rotate view changes only the display, including coordinates and move arrows, and is remembered locally across scans and reloads. Select the screenshot orientation explicitly when recognition cannot infer it; automatic pawn-based orientation is a heuristic and can be wrong, especially in endgames. In this release, weak orientation evidence requires manual review even with remembered orientation. The preferred side to move and search mode are also remembered. FEN and tracked game history remain canonical. The browser acceptance test now exercises repeat uploads, view rotation, reload and editing.

Existing licensing limitations remain documented; this maintenance release does not certify redistribution compliance or comprehensive recognition accuracy.

## Upgrade on Arch Linux

Stop existing servers. Extract this archive and copy its contents over `~/Projects/winchess` (or use a fresh directory). Run `bash setup.sh`; this installs the locked dependencies, copies model assets, runs all regression tests and builds the native app. Keep the package-lock.json for future `npm ci` installs. Use the committed lockfile; `npm ci` already installs the browser engine and Playwright. `npm start` serves on http://127.0.0.1:4180. Native Stockfish must be installed separately. The default native settings are 2 threads and 64 MiB hash where resources permit, reduced under memory pressure. Override via the existing CHESSSCAN_THREADS / CHESSSCAN_HASH environment variables. The repeated v0.9 benchmark showed comparable depth and higher throughput than one thread; it does not prove stronger moves.

## Position analysis

Paste or upload a screenshot. Verify placement. Verified scans start analysis automatically. When the side to move is ambiguous, the selected preference (White initially) is assumed and explicitly labeled; change the selector to reanalyze. Forced legal turns and tracked history override the preference for that position only. Low-confidence or conflicting scans still require manual review. Castling and en passant rights are unknown from a standalone image and must be supplied if relevant. A high confidence score is not a probability that the entire board is correct. Scale agreement uses the same model; it is not independent recognition. Game history is for practice or completed-game reconstruction and is bounded to two half-moves between screenshots; ambiguous histories are rejected. All search modes from 0.7 are preserved, with 4.5 s default. The final move is an engine recommendation, not guaranteed optimal play.

## Release verification (required before public deployment)

1. Run `bash setup.sh` and `npm run test:engine:real` with the server stopped.
2. Run `npm run prepare:pages && npm run build:pages && npm run audit:release`.
3. Run `npm run preview:pages`, open http://127.0.0.1:4181 and test a known screenshot. Confirm correct pieces, turn, automatic legal recommendation without clicking Analyze, arrow, and no errors. Test mobile layout and a black-oriented screenshot.
4. Playwright is installed by `npm run prepare:pages`. In another terminal run `CHESSSCAN_BROWSER=/usr/bin/brave npm run test:pages:real -- /absolute/path/to/test.png 'expected-piece-placement'` (use the actual executable path from command -v brave or chromium, or install Playwright Chromium and omit the variable). Include a known expected placement to verify recognition, not merely legal FEN. The script tests both Lite variants and the app pipeline. Do not deploy on failure.
5. Review `dist-pages/engine/SOURCE.txt`, `LICENSE.txt`, and `dist-pages/licenses/NOTICES.txt`. Stockfish.js 19.0.1 release: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1. Confirm recipients can obtain complete corresponding source, build scripts and required network files matching the exact distributed binaries under GPLv3. Verify the ONNX model license and all other distributed dependency notices. Generated notices are not a substitute for this review.
6. Only after the above, create a Cloudflare Pages project named winchess if available: `wrangler pages project create winchess --production-branch production`, then `wrangler pages deploy dist-pages --project-name winchess --branch production`. Verify actual HTTPS deployment, isolation headers and screenshot workflow. Use `dist-pages`, not native `dist`. No deployment is performed by the installer.

## Benchmarks

`npm run benchmark:hardware -- --repeat=3`, `npm run benchmark:quality -- --quick`, `npm run benchmark:adaptive -- --reference`. Benchmarks are diagnostic, not a proof of strength. No comprehensive recognition corpus or competitor comparison has been completed.

## Final release limitations

The static Pages build intentionally uses Stockfish Lite (full WASM is about 99 MB, over the 25 MiB individual asset limit). Native full-strength Stockfish remains available. No full-engine split binary loader is shipped. The v2.0.1 release log reports 127 passing tests plus packaged extension, native engine and production browser verification. The v2.0.2 changes require a fresh release gate. Third-party compliance and broad recognition accuracy remain separate review items. No claim of best-in-class accuracy or playing strength is made.

## Organized release tree

- `src/`: browser application and styling
- `lib/`: recognition, chess state, and engine modules
- `tests/`: regression tests and mock UCI fixtures
- `benchmarks/`: performance and quality tools
- `scripts/`: deployment, licensing notices and release checks
- `public/`: static assets (runtime assets generated during setup)
- `reports/`: generated local reports (not deployed)

All npm commands remain available. The hardware and release audit reports are now written under `reports/`.

## v1.0.2 guarded publication

Use a fresh release directory under `~/Projects/winchess`. Run `bash scripts/ship.sh /absolute/path/to/practice-screenshot.png 'expected-piece-placement'` with a known screenshot from a permitted analysis context. The command verifies authentication, locks Stockfish.js and Playwright, installs reproducibly, audits dependencies, builds both targets, runs all regression and native engine tests, starts a temporary local Pages preview and verifies both WASM engines and the automatic screenshot pipeline. It requires a manual licensing review before it creates a public GitHub repo and production Pages project. It does not overwrite an existing repository. After deployment it repeats the browser test against the public URL. Source and production ZIPs are created in `~/Projects/WinChess-v1.0.2-release`.

Strict CSP and permissions policy are shared by native hosting, preview and Pages. Actual compatibility of the enforced CSP with the shipped WASM requires the real browser check. The archive contains the pre-existing lockfile for base dependencies; the release command adds the exact browser packages to that lock before publication. No production authorization or browser success is implied by dependency-free tests.
