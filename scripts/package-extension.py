"""Build and verify the public, unpacked extension ZIP from the exact tested files."""
import hashlib
import json
from pathlib import Path
import shutil
import zipfile

root = Path("dist-extension")
pages = Path("dist-pages")
version = json.loads(Path("package.json").read_text())["version"]
manifest = json.loads((root / "manifest.json").read_text())
assert manifest["version_name"] == version, "Extension and site versions differ"
assert manifest["permissions"] == ["offscreen"]
assert manifest["content_scripts"][0]["matches"] == [
    "https://www.chess.com/*", "https://chess.com/*"]
assert manifest["host_permissions"] == ["https://www.chess.com/*", "https://chess.com/*"]
required = {"manifest.json", "content.js", "background.js", "scope.js",
            "engine.html", "engine.js", "overlay.css", "README.md",
            "stockfish/stockfish-19-lite-single.js", "stockfish/stockfish-19-lite-single.wasm",
            "stockfish/LICENSE.txt", "stockfish/SOURCE.txt",
            "licenses/NOTICES.txt", "licenses/SUPPLEMENT.txt",
            "stockfish-source/source.zip", "stockfish-source/nn-61e7af4bb97d.nnue"}
files = {p.relative_to(root).as_posix(): p for p in root.rglob("*") if p.is_file()}
assert required <= files.keys(), required - files.keys()
assert not any(p.is_symlink() for p in root.rglob("*"))
for name in ("js", "wasm"):
    asset = f"stockfish-19-lite-single.{name}"
    assert files["stockfish/" + asset].read_bytes() == (pages / "engine" / asset).read_bytes()
network = files["stockfish-source/nn-61e7af4bb97d.nnue"]
assert hashlib.sha256(network.read_bytes()).hexdigest() == "61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b"
with zipfile.ZipFile(files["stockfish-source/source.zip"]) as source:
    assert source.testzip() is None
    assert any((n == "build.js" or n.endswith("/build.js")) for n in source.namelist())
    assert any((n == "src/uci.cpp" or n.endswith("/src/uci.cpp")) for n in source.namelist())
downloads = pages / "downloads"
downloads.mkdir(exist_ok=True)
name = f"winchess-extension-v{version}.zip"
out = downloads / name
def pack(selected):
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for filename in sorted(selected):
            entry = zipfile.ZipInfo(filename, (2020, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, files[filename].read_bytes())
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        assert set(z.namelist()) == set(selected)
        for filename in selected:
            assert z.read(filename) == files[filename].read_bytes()
pack(files)
# Cloudflare Pages imposes a 25 MiB individual-file limit. Source remains
# separately available from the same server and is identified in SOURCE.txt.
if out.stat().st_size > 25 * 1024 * 1024:
    pack({n: p for n, p in files.items() if not n.startswith("stockfish-source/")})
assert out.stat().st_size <= 25 * 1024 * 1024, "Extension ZIP exceeds Pages limit"
digest = hashlib.sha256(out.read_bytes()).hexdigest()
(downloads / "SHA256SUMS.txt").write_text(f"{digest}  {name}\n")
(downloads / "extension.json").write_text(json.dumps({
    "version": version, "file": name, "bytes": out.stat().st_size, "sha256": digest
}, indent=2) + "\n")
guide = pages / "extension"
guide.mkdir(exist_ok=True)
template = Path("scripts/extension-install.html").read_text()
html = template.replace("@VERSION@", version).replace("@ZIP@", name).replace("@SHA256@", digest).replace("@SIZE@", f"{out.stat().st_size / (1024*1024):.1f} MiB")
assert "@VERSION@" not in html and "@ZIP@" not in html
(guide / "index.html").write_text(html)
shutil.copyfile("scripts/extension-install.css", guide / "install.css")
print(f"PASS: public extension ZIP verified: {out} ({out.stat().st_size} bytes; SHA-256 {digest})")
