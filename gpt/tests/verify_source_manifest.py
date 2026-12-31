"""Read-only checksum and syntax check. Does not import or execute art scripts."""
from pathlib import Path
import ast
import hashlib
import json
import shutil
import subprocess

gpt = Path(__file__).resolve().parents[1]
manifest = json.loads((gpt / "source-manifest.json").read_text(encoding="utf-8"))
files = manifest["files"]
seen = set()
for entry in files:
    rel = Path(entry["path"])
    assert rel.parts[0] == "gpt" and ".." not in rel.parts
    p = gpt.joinpath(*rel.parts[1:])
    assert p.resolve().is_relative_to(gpt.resolve()) and not p.is_symlink()
    assert str(rel) not in seen, rel
    seen.add(str(rel))
    data = p.read_bytes()
    assert len(data) == entry["bytes"] and hashlib.sha256(data).hexdigest() == entry["sha256"], rel
    if p.suffix == ".py":
        ast.parse(data.decode("utf-8"), filename=str(rel))
    elif p.suffix == ".json":
        json.loads(data)
    elif p.suffix in (".js", ".cjs", ".mjs") and shutil.which("node"):
        subprocess.run(["node", "--check", str(p)], check=True, stdout=subprocess.DEVNULL)
print(f"PASS: {len(files)} authored text sources; checksum, size and applicable syntax verified.")
