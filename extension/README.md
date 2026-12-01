# WinChess bot practice overlay — v2 preview

For Chromium-based browsers (Chrome/Brave, minimum version 116). Build the Pages assets first, then run `npm run build:extension`. Open `brave://extensions` or `chrome://extensions`, enable Developer mode, select Load unpacked, and select the generated `dist-extension` directory. Reload https://www.chess.com/play/computer, start a new game against a bot, and click **Enable overlay** in the WinChess panel. My side uses the board perspective; Both sides is intended for bot study. The extension has no human-game integration and does not move pieces.

It reads the rendered pieces and square classes on the computer page, checks the visual positions against both orientations, and reconstructs legal game history from the standard starting position (up to two missing half-moves). Start at the initial board for reliable tracking. If the board layout or move history cannot be confirmed, the arrow is hidden and the status explains the problem. Site changes can require compatibility updates. The engine uses packaged single-threaded Stockfish Lite and no remote analysis service. It does not use screen sharing; the website's normal, capture, and internal training modes remain available separately.

Permissions: a content script matching the computer-practice page and the offscreen document permission for the local engine. No tabs, storage, broad host, or screen-capture permission. Exact URL checks are applied both before rendering and on engine requests. The extension is a local unpacked preview, not a Chrome Web Store release.

Stockfish licensing and source materials are included in the package. The existing distribution licensing caveats remain pending independent review.
