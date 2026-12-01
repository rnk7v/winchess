#!/usr/bin/env bash
# Release only after verifying the exact public ZIP, local installation and both sites.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
version=2.0.2
tag="v$version"
repo=rnk7v/winchess
site=https://winchess.pages.dev
portfolio="$HOME/Projects/rnk7v"
screenshot="$HOME/Pictures/winchess-test.png"
placement='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
release="$HOME/Projects/WinChess-v$version-release"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
trap 'echo "Release stopped at line $LINENO. Do not treat a partial run as a successful release." >&2' ERR

test -f "$screenshot"
test -z "$(git status --porcelain)"
test -z "$(git -C "$portfolio" status --porcelain)"
for bin in git gh wrangler npm node python3 curl brave stockfish sha256sum; do command -v "$bin" >/dev/null; done
gh auth status
wrangler whoami
git fetch origin
git merge-base --is-ancestor origin/main HEAD
test "$(node -p "require('./package.json').version")" = "$version"
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/release/v2.0.2)"
export CHESSSCAN_BROWSER="$(command -v brave)"
export WINCHESS_EXTENSION_BROWSER="$CHESSSCAN_BROWSER"

echo '=== Local verification and exact downloadable extension ==='
npm ci --ignore-scripts --no-audit --no-fund
npm audit --audit-level=high
npm run verify:release -- "$screenshot" "$placement"
git diff --exit-code HEAD

echo '=== Verify upstream Stockfish browser binaries ==='
for flavor in lite lite-single; do
  for suffix in js wasm; do
    name="stockfish-19-$flavor.$suffix"
    curl -fsSL --retry 2 "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/$name" -o "$tmp/$name"
    cmp "$tmp/$name" "dist-pages/engine/$name"
  done
done

echo '=== Preview deployment before changing production ==='
wrangler pages deploy dist-pages --project-name=winchess --branch=release-v2-0-2 2>&1 | tee "$tmp/deploy.log"
preview="$(grep -oE 'https://[a-z0-9-]+\.winchess\.pages\.dev' "$tmp/deploy.log" | tail -1)"
test -n "$preview"
WINCHESS_TEST_URL="$preview" npm run test:pages:real -- "$screenshot" "$placement"

echo '=== Publish verified version and production deployment ==='
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  test "$(git rev-parse "$tag^{commit}")" = "$(git rev-parse HEAD)"
else
  git tag -a "$tag" -m "WinChess $version — bot compatibility and recognition hardening"
fi
git push --atomic origin HEAD:main "refs/tags/$tag"
wrangler pages deploy dist-pages --project-name=winchess --branch=production
WINCHESS_TEST_URL="$site" npm run test:pages:real -- "$screenshot" "$placement"

echo '=== Create and verify release archives ==='
mkdir -p "$release"
git archive --format=zip --output="$release/winchess-v$version-source.zip" HEAD
python3 - "$release/winchess-v$version-production.zip" <<'PY'
from pathlib import Path
import sys, zipfile
root = Path("dist-pages")
with zipfile.ZipFile(sys.argv[1], "w", compression=zipfile.ZIP_DEFLATED) as z:
    for p in sorted(root.rglob("*")):
        if p.is_file():
            z.write(p, p.relative_to(root).as_posix())
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
PY
zip="winchess-extension-v$version.zip"
cp "dist-pages/downloads/$zip" "$release/$zip"
cp dist-pages/downloads/SHA256SUMS.txt "$release/SHA256SUMS.txt"
(
  cd "$release"
  sha256sum -c SHA256SUMS.txt
  sha256sum "winchess-v$version-source.zip" "winchess-v$version-production.zip" "$zip" > SHA256SUMS
  sha256sum -c SHA256SUMS
)
if ! gh release view "$tag" -R "$repo" >/dev/null 2>&1; then
  gh release create "$tag" -R "$repo" --verify-tag --title "WinChess $version" --notes "Ready-to-install Chromium extension for Chess.com computer practice only. No screen sharing or account required. Extract the ZIP and follow https://winchess.pages.dev/extension/. Stockfish GPL license, source and notices: https://winchess.pages.dev/extension/." "$release/$zip" "$release/SHA256SUMS.txt"
fi
mkdir "$tmp/github"
gh release download "$tag" -R "$repo" -p "$zip" -p SHA256SUMS.txt -D "$tmp/github"
cmp "$tmp/github/$zip" "$release/$zip"
cmp "$tmp/github/SHA256SUMS.txt" "$release/SHA256SUMS.txt"
curl -fsSL --retry 2 "$site/downloads/$zip" -o "$tmp/public.zip"
cmp "$tmp/public.zip" "$release/$zip"

echo '=== Update and verify personal portfolio ==='
git -C "$portfolio" switch main
git -C "$portfolio" pull --ff-only
python3 - "$portfolio/index.html" <<'PY'
from pathlib import Path
import re, sys
p = Path(sys.argv[1])
s = p.read_text()
start = s.index('<article class="project" id="winchess">')
end = s.index('</article>', start)
card = s[start:end]
card, count = re.subn(r'Application · v[0-9.]+', 'Application · v2.0.2', card)
assert count == 1
if 'href="https://winchess.pages.dev/extension/"' not in card:
    target = '<a href="https://winchess.pages.dev/">Open ↗</a>'
    assert target in card
    card = card.replace(target, target + '<a href="https://winchess.pages.dev/extension/">Extension ↗</a>')
p.write_text(s[:start] + card + s[end:])
PY
git -C "$portfolio" diff --check
if ! git -C "$portfolio" diff --quiet; then
  git -C "$portfolio" add index.html
  git -C "$portfolio" commit -m "Publish WinChess v2.0.2 extension download"
  git -C "$portfolio" push origin main
fi
ok=0
for attempt in $(seq 1 45); do
  if curl -fsSL --max-time 15 "https://rnk7v.pages.dev/?release=$version-$attempt" -o "$tmp/portfolio.html" && python3 - "$tmp/portfolio.html" <<'PY'
from pathlib import Path
import sys
s = Path(sys.argv[1]).read_text()
i = s.index('id="winchess"')
card = s[i:s.index('</article>', i)]
assert 'Application · v2.0.2' in card and 'https://winchess.pages.dev/extension/' in card
PY
  then ok=1; break; fi
  sleep 5
done
test "$ok" = 1

echo "PASS: WinChess $version deployment, public extension download, installed ZIP smoke test, GitHub release assets, source links and live portfolio verified."
echo "Archives: $release"
echo "Public installation: $site/extension/"
echo "Manual acceptance: install the published ZIP in a fresh browser profile, play consecutive bot games, and test real screen sharing. Legal review of third-party notices remains documented."
