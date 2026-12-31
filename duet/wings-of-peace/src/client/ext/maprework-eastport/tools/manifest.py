"""Validate a reconstructed HTML against the recorded hash without opening any external files."""
from pathlib import Path
import csv
from build import D,assemble,sha
rows=list(csv.DictReader((D/'FILES.tsv').open(),delimiter='\t'))
for row in rows:
 p=D/row['path']
 assert not p.is_symlink()and p.resolve().is_relative_to(D)and p.stat().st_size==int(row['bytes'])and sha(p.read_bytes())==row['sha256'],row
assert sha(assemble())==(D/'VIEWER.sha256').read_text().split()[0]
print('OK',len(rows),'files, viewer reproduced',sha(assemble()))
