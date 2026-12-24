"""Rebuild resources from public inputs only. Run from the repository root."""
import hashlib
import io
import json
from pathlib import Path
import runpy
import sys
import tarfile
import urllib.request

SOURCE = "https://registry.npmjs.org/@fastmotion/sfx/-/sfx-0.7.0.tgz"
ARCHIVE = "79fd675e36e1e9b9f4343d64f7a156e7aff3cbc549d56126179ae19436c186dd"
STEMS = "0af443f3323c0565c85b6d2491c78acf6f4551708cbf42c55d5b3b2d71edf017"


def digest(b):
    return hashlib.sha256(b).hexdigest()


def sources():
    output = Path("ui/wyzowl.bin")
    if output.is_file() and digest(output.read_bytes()) == STEMS:
        return
    if len(sys.argv) > 1:
        data = Path(sys.argv[1]).read_bytes()
    else:
        with urllib.request.urlopen(SOURCE, timeout=90) as r:
            data = r.read(32 << 20)
    if digest(data) != ARCHIVE:
        raise ValueError("Unexpected @fastmotion/sfx 0.7.0 archive")
    offsets = json.loads(Path("ui/audio-map.js").read_text().split("=", 1)[1].strip().rstrip(";"))
    parts = {}
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tg:
        for entry in tg:
            key = Path(entry.name).stem
            if key in offsets and entry.isfile() and entry.name.endswith(".flac"):
                parts[key] = tg.extractfile(entry).read()
    raw = b"".join(parts[k] for k in sorted(offsets, key=offsets.get))
    if digest(raw) != STEMS:
        raise ValueError("Incorrect FLAC selection")
    output.write_bytes(raw)


if __name__ == "__main__":
    sources()
    runpy.run_path("brand/winres.py")

