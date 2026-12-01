#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
if [[ $# -ne 2 ]]; then
  echo "Usage: bash scripts/ship.sh /absolute/path/to/practice-screenshot.png 'expected-piece-placement'" >&2
  exit 2
fi
screenshot=$(realpath -- "$1")
placement=$2
[[ -f "$screenshot" ]] || { echo 'Screenshot not found.' >&2; exit 1; }
case "$screenshot" in "$PWD"/*) echo "Keep the private test screenshot outside the source directory." >&2; exit 1;; esac
for c in node npm git gh wrangler stockfish curl python3; do command -v "$c" >/dev/null || { echo "Missing command: $c" >&2; exit 1; }; done
# Refuse to publish to an unintended account or overwrite a repository.
gh auth status
[[ $(gh api user --jq .login) == rnk7v ]] || { echo 'Unexpected GitHub account.' >&2; exit 1; }
wrangler whoami
if [[ -d .git ]]; then
  echo 'Use the fresh extracted release directory, not an existing Git worktree.' >&2
  exit 1
fi
if gh repo view rnk7v/winchess --json nameWithOwner >/dev/null 2>&1; then
  echo 'rnk7v/winchess already exists; refusing to overwrite it.' >&2
  exit 1
fi
npm run prepare:pages
npm ci --ignore-scripts --no-audit --no-fund
npm audit --audit-level=high
mkdir -p public/models public/ort
cp node_modules/@scoriiu/fenshot/model/chess-tiles-v2.onnx public/models/
cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.{mjs,wasm} public/ort/
if [[ -z ${CHESSSCAN_BROWSER:-} ]]; then
  for name in brave brave-browser chromium google-chrome; do
    if command -v "$name" >/dev/null; then export CHESSSCAN_BROWSER=$(command -v "$name"); break; fi
  done
fi
if [[ -z ${CHESSSCAN_BROWSER:-} ]]; then npx --no-install playwright install chromium; fi
npm run verify:release -- "$screenshot" "$placement"
# Legal distribution gate, not an automated legal assessment.
printf '\nReview the exact corresponding GPL source and build/network assets for stockfish@19.0.1, model license and all distributed third-party notices.\n'
printf '%s\n' 'dist-pages/engine/SOURCE.txt' 'dist-pages/engine/LICENSE.txt' 'dist-pages/licenses/NOTICES.txt'
printf 'Do not proceed unless you have verified distribution rights and source availability.\n'
read -r -p 'Type VERIFIED to attest completion of that review: ' answer
[[ "$answer" == VERIFIED ]] || { echo 'Publication stopped; local build preserved.'; exit 1; }
# Store release archives outside the repository and outside Junk.
release_dir="$HOME/Projects/WinChess-v1.0.2-release"
mkdir -p "$release_dir"
# Stage only source. Generated outputs, dependencies, local reports and screenshots are excluded.
git init -b main
git add -- .
git diff --cached --check
git commit -m 'Release WinChess v1.0.2'
git tag -a v1.0.2 -m 'WinChess v1.0.2'
git archive --format=zip --output="$release_dir/winchess-v1.0.2-source.zip" HEAD
python3 - "$release_dir/winchess-v1.0.2-production.zip" <<'PY'
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import sys
root=Path('dist-pages')
with ZipFile(sys.argv[1],'w',ZIP_DEFLATED) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file(): z.write(p,p.relative_to(root))
PY
(cd "$release_dir" && sha256sum winchess-v1.0.2-*.zip > SHA256SUMS)
gh repo create rnk7v/winchess --public --source=. --remote=origin --push
git push origin v1.0.2
# Create a fresh Pages project; no automatic takeover of an existing project.
wrangler pages project create winchess --production-branch=production
wrangler pages deploy dist-pages --project-name=winchess --branch=production
printf '\nProduction deployment submitted. Verifying actual public browser workflow...\n'
WINCHESS_TEST_URL=https://winchess.pages.dev npm run test:pages:real -- "$screenshot" "$placement"
printf '\nPASS: deployed browser acceptance test.\nRepository: https://github.com/rnk7v/winchess\nWebsite: https://winchess.pages.dev\nArchives: %s\n' "$release_dir"
