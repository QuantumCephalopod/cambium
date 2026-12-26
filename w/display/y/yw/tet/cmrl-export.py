"""Export the measured CMRL data from the pinned TET-CMRL-T4.html recording."""

import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path


SOURCE_SHA256 = "237992d5a43329a5e27154d89356319812da78dfb1531b9ccf9d7ef5263720e9"


def unpack(encoded):
    return json.loads(gzip.decompress(base64.b64decode(encoded, validate=True)))


def environment(encoded):
    tracks, recordings = unpack(encoded)
    indices = {}
    rows = []
    for template, _, k, n, k_control, n_control in recordings:
        # Both controls are recorded traces. Keep the four independent bindings
        # even where their bytes coincide with a trace from another program.
        refs = [indices.setdefault(tracks[i], len(indices))
                for i in (k, n, k_control, n_control)]
        rows.append([json.loads(template)["source"], *refs])
    return {"tracks": list(indices), "rows": rows}


def extract(html):
    if hashlib.sha256(html).hexdigest() != SOURCE_SHA256:
        raise ValueError("Expected the verified TET-CMRL-T4.html recording")
    # Read JSON literals only. Never execute the HTML or publish its Runner UI.
    text = html.decode("utf-8")
    data, _ = json.JSONDecoder().raw_decode(text, text.index("const data=") + len("const data="))
    native, _ = json.JSONDecoder().raw_decode(text, text.index("const nativeT4=") + len("const nativeT4="))
    probes = []
    for script, _ in unpack(native["probes"]):
        replay = json.loads(script.removeprefix("window.TET_REPLAY=").removesuffix(";"))
        track, = replay["tracks"]
        probes.append([replay["source"], track["data"]])
    return {
        "words": [[word.title() for word in row] for row in data["words"]],
        "env": [environment(encoded) for encoded in data["env"]],
        "probes": probes,
        "sites": native["refs"],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.html.resolve() == args.output.resolve():
        parser.error("Choose an output path distinct from the recording")
    payload = extract(args.html.read_bytes())
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with args.output.open("wb") as target:
        with gzip.GzipFile(filename="", mode="wb", fileobj=target, compresslevel=9, mtime=0) as stream:
            stream.write(raw)


if __name__ == "__main__":
    main()
