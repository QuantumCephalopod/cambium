"""Owner checks for the finite musical field. No mount or network dependency."""
import hashlib
import itertools
import json
from pathlib import Path


def validate(data, body, common):
    here = Path(body) / "public" / "f33lings"
    atlas = json.loads((here / "atlas.json").read_text(encoding="utf-8"))
    a, s = atlas["A"], atlas["S"]
    indices = set(range(1, 65))

    def require(test, label):
        if not test:
            raise ValueError("Invalid F33lings " + label)

    revision = hashlib.sha256(b"".join((here / file).read_bytes() for file in ("crystal.js", "crystal.css", "atlas.json"))).hexdigest()[:16]
    require("crystal.js?v=" + revision in (Path(body) / "render.js").read_text(encoding="utf-8"), "edition")
    require(set(atlas) == {"A", "S"}, "atlas")
    for kind, members in [("a", a), ("s", s)]:
        require(set(members) == set(map(str, indices)), "indices")
        for key, entry in members.items():
            n = int(key)
            require(n == entry["n"] and len(entry["amp"]) == 112, "waveform")
            meaning = entry.get("meaning", {})
            require(set(meaning) == {"de", "en"} and all(isinstance(s, str) and s.strip() for s in meaning.values()), "reading")
            require(0 < entry["gain"] <= 1, "gain")
            path = here / f"{kind}{n:02d}.mp3"
            require(path.is_file() and not path.is_symlink() and path.stat().st_size > 10000, "track")
    require({x["address"] for x in a.values()} ==
            {''.join(x) for x in itertools.product("αRGB", repeat=3)}, "colour addresses")
    cells = {}
    for entry in s.values():
        group = entry["address"]
        corners = {v["n"] for v in a.values() if v["address"].startswith(group)}
        require(len(corners) == 4, "cell")
        require(set(entry["refs"]) == corners - {entry["missing"]} and
                len(entry["refs"]) == 3, "opposite vertex")
        require(entry["glyph"] == "".join(a[str(k)]["glyph"] for k in entry["refs"]), "glyph order")
        cells.setdefault(group, []).append(entry)
    require(len(cells) == 16 and {v["missing"] for v in s.values()} == indices, "faces")
    for group in cells.values():
        require(len(group) == 4 and len({v["territory"] for v in group}) == 1, "territory")
        edges = {tuple(sorted(set(l["refs"]) & set(r["refs"])))
                 for l, r in itertools.combinations(group, 2)}
        require(len(edges) == 6 and all(len(e) == 2 for e in edges), "edges")

if __name__ == "__main__":
    validate({}, Path(__file__).parent, {})
