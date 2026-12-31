import json, re, sys, numpy as np
idx = json.load(open(sys.argv[1] + '/index.json'))
for jid in sys.argv[2:]:
    t = open(f'{jid}-prof.txt').read()
    top = re.search(r'fin top\s+drw ([\d.]+)\s+mdl ([\d.]+)', t); td, tm = float(top[1]), float(top[2])
    pts = []
    for l in t.splitlines():
        if l.startswith('h ') and 'None' not in l: pts.append([float(x) for x in re.findall(r'\d+\.\d+', l)])
    P = np.array(pts, float)[1:]                       # skip the lowest height (fillets, stabs)
    sp = idx[jid]['spec']; f = sp['fins'][0]; L = sp['L']
    # measured length unit -> spec metres, from the model's own fin (its LE line vs the spec LE line)
    lm = np.polyfit(P[:, 0], P[:, 3], 1); ld = np.polyfit(P[:, 0], P[:, 1], 1); trd = np.polyfit(P[:, 0], P[:, 2], 1); trm = np.polyfit(P[:, 0], P[:, 4], 1)
    c = tm - (f['y'] + f['h'])                        # measured height of spec y = 0
    hn = f['h'] + (td - tm)
    def at(p, Y): return np.polyval(p, Y + c)
    # corrections relative to the model's own measured line keep any offset in the measurement out
    le0 = f['le0'] + at(ld, f['y']) - at(lm, f['y']); le1 = f['le1'] + at(ld, f['y'] + hn) - at(lm, f['y'] + f['h'])
    te0 = f['le0'] + f['c0'] + at(trd, f['y']) - at(trm, f['y']); te1 = f['le1'] + f['c1'] + at(trd, f['y'] + hn) - at(trm, f['y'] + f['h'])
    te0, te1 = min(te0, L - .03), min(te1, L - .03)
    print(f"{jid:6s} L {L}  now le0 {f['le0']:.2f} le1 {f['le1']:.2f} c0 {f['c0']:.2f} c1 {f['c1']:.2f} h {f['h']:.2f}  ->  le0 {le0:.2f} le1 {le1:.2f} c0 {te0-le0:.2f} c1 {te1-le1:.2f} h {hn:.2f}")
