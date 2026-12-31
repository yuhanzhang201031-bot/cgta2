#!/usr/bin/env python3
"""把 V165、Claude 合集、GPT 175 三份源码比一遍，只读，不改任何源码。
用法：python3 -I 对比175.py V165目录 合集源码目录 GPT175目录 输出目录"""
import sys, os, subprocess, tempfile
from pathlib import Path
base, ours, theirs, out = map(Path, sys.argv[1:5]); out.mkdir(parents=True, exist_ok=True)
SKIP = {'node_modules', 'dist', '.git', '.openai', 'maps'}
def files(r):
    s = {}
    for d, ds, fs in os.walk(r):
        ds[:] = [x for x in ds if x not in SKIP]
        for f in fs:
            p = Path(d, f)
            if not p.is_symlink(): s[str(p.relative_to(r))] = p.read_bytes()
    return s
b, o, t = files(base), files(ours), files(theirs)
rows = {'只有 Claude 改过': [], '只有 GPT 改过，直接拿过来': [], '两边改得一样': [], '两边都改过，能自动合': [], '两边都改过，要手工合': [], '两边都新建了同名文件': [], '一边删一边改': []}
for f in sorted(set(b) | set(o) | set(t)):
    x, y, z = b.get(f), o.get(f), t.get(f)
    if y == x and z == x: continue
    if y == z: rows['两边改得一样'].append(f)
    elif z == x: rows['只有 Claude 改过'].append(f)
    elif y == x: rows['只有 GPT 改过，直接拿过来'].append(f)
    elif x is None: rows['两边都新建了同名文件'].append(f)
    elif y is None or z is None: rows['一边删一边改'].append(f)
    else:
        with tempfile.TemporaryDirectory() as d:
            ps = []
            for n, v in (('o', y), ('b', x), ('t', z)): p = Path(d, n); p.write_bytes(v); ps.append(str(p))
            r = subprocess.run(['git', 'merge-file', '-p', '-q', *ps], capture_output=True).returncode
        rows['两边都改过，能自动合' if r == 0 else '两边都改过，要手工合'].append(f if r in (0, 255) else f'{f}（{r} 处冲突）')
txt = '# V165、Claude 合集、GPT 175 对比\n\n' + ''.join(f'## {k}：{len(v)} 个\n\n' + ''.join(f'- {f}\n' for f in v) + '\n' for k, v in rows.items())
(out / '对比结果.md').write_text(txt, encoding='utf8')
print(*(f'{k}\t{len(v)}' for k, v in rows.items()), sep='\n')
