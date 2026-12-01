# WinChess audit status — v2.0.2 candidate

The original v1.0.2 audit is historical. The v2.0.1 release log reports 127 passing regression tests, zero reported npm vulnerabilities, real native engine and browser handshakes, an extracted-extension synthetic DOM test, screenshot verification and public ZIP integrity checks.

## Changes for v2.0.2

- Named computer-opponent route support, SPA entry, cancellation on route exit, and browser fixture coverage.
- Unique legal history rewind; never invent a mid-game root or ambiguous move history.
- Conservative orientation threshold; weak or assumed orientation requires review.
- Separated resampling scales, bounded PNG/JPEG/WebP header checks, focus restoration and capture URL reuse.
- Standard-start training sessions pass exact legal history to Stockfish.
- Scroll and resize layout reads coalesced.
- Locked dependencies preserved, minimum Node version documented, release gate retained.

These changes require the complete release suite before publication. A test against a simulated Chess.com board is not a live DOM compatibility result.

## Remaining review items

- First-party license selection requires the copyright holder's authorization; independent GPL corresponding-source and third-party notice review is not complete.
- The existing known screenshot is not a representative recognition corpus; confidence thresholds remain uncalibrated and all transforms use the same model.
- Custom starting positions and ambiguous takebacks remain unsupported by the extension. Real named-bot navigation, real screen sharing and multi-round behavior require manual browser acceptance.
- Engine cancellation currently destroys an active worker to guarantee stale-output isolation; graceful stop/drain reuse is an optimization that requires protocol and real-engine tests before changing this.
- No benchmark establishes a best-in-class strength or validates all adaptive search settings. Lite is deliberately smaller and weaker than full Stockfish.
- Capture deduplication remains approximate; clocks and animations can generate near-duplicates. Broad OS/browser compatibility, stronger distribution signing and automatic browser-store updates are not certified.
- The locally authenticated deployment script is author-specific; do not treat its presence as evidence that the release has shipped.

No new license is assigned by this audit. No claim of zero defects or independent legal clearance is made.
