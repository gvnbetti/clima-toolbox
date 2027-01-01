#!/usr/bin/env python3
"""Draws the figures of docs/methods/room-clima-search.md from a real search (trace.js). Writes docs/methods/img/search-*.svg.
  node validation/search/trace.js && python3 validation/search/figures.py"""
import json, math, os, pathlib
HERE = pathlib.Path(__file__).resolve().parent; IMG = HERE.parents[1] / 'docs/methods/img'; IMG.mkdir(exist_ok=True)
D = json.load(open(pathlib.Path(os.environ.get('WORK', HERE.parent / '_work')) / 'search/trace.json')); R, ST = D['rows'], D['steps']
INK, GREY, PALE, BLUE, OR = '#000', '#767676', '#dcdcdc', '#1f4f9c', '#c8571b'
F = 'font-family="Helvetica, Arial, sans-serif"'
def t(x, y, s, size=14, fill=INK, anchor='start', weight=400): return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}">{s}</text>'
def save(name, w, h, body, label): (IMG / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}" {F}><rect width="{w}" height="{h}" fill="#fff"/>{body}</svg>\n')

# ---- the stages of the search: spread, mix, follow the front, lowest carbon
mix = 60 + sum(ST[1:5]); single = next(i for i in range(5, len(ST)) if ST[i] == 5 or i == 9); front = sum(ST[:single]); n = len(R)
best = max(range(n), key=lambda i: R[i]['q']); okc = [i for i in range(n) if R[i]['ok']]; low = min(okc, key=lambda i: R[i]['K'])
W, H, L, T, PW, PH = 360, 344, 50, 62, 296, 232; EX, CY = (6, 26), 16000
X = lambda e: L + PW * (min(max(e, EX[0]), 27.6) - EX[0]) / (27.6 - EX[0]); Y = lambda c: T + PH * (1 - math.sqrt(min(c, CY) / CY))
cells = {(round(X(e) / 2.5), round(Y(c) / 2.5)) for c, e in D['all']}
back = f'<path fill="{PALE}" d="' + ''.join(f'M{x * 2.5 - 1.25:.4g} {y * 2.5 - 1.25:.4g}h2.5v2.5h-2.5z' for x, y in sorted(cells)) + '"/>'
def panel(k, title, sub, a, b, mark=None):
    s = back + t(12, 22, f'{k}. {title}', 17, weight=700) + t(12, 42, sub, 13)
    s += f'<path d="M{L} {T}V{T + PH}H{L + PW}" fill="none" stroke="{INK}"/>'
    for e in (10, 15, 20, 25): s += f'<path d="M{X(e):.1f} {T + PH}v4" stroke="{INK}"/>' + t(X(e), T + PH + 18, e, 12, anchor='middle')
    for c in (500, 2000, 5000, 10000, 15000): s += f'<path d="M{L - 4} {Y(c):.1f}h4" stroke="{INK}"/>' + t(L - 7, Y(c) + 4, f'{c:,}', 12, anchor='end')
    s += t(L + PW, T + PH + 36, 'Energy, kWh/m²a', 12, anchor='end') + t(L + 6, T + 10, 'Overheating, K·h a year', 12)
    s += f'<path d="M{L} {Y(D["limit"]):.1f}H{L + PW}" stroke="{INK}" stroke-dasharray="4 3"/>' + t(L + PW, Y(D['limit']) - 5, 'limit', 12, anchor='end')
    dot = lambda i, r, c: f'<circle cx="{X(R[i]["E"]):.1f}" cy="{Y(R[i]["C"]):.1f}" r="{r}" fill="{c}"/>'
    s += ''.join(dot(i, 1.5, GREY) for i in range(a)) + ''.join(dot(i, 2.1, BLUE if k < 4 else OR) for i in range(a, b))
    for i, lab, c, dx, dy in mark or []:
        x, y = X(R[i]['E']), Y(R[i]['C']); s += f'<path d="M{x:.1f} {y:.1f}L{x + dx} {y + dy}" stroke="{INK}"/><circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="{c}" stroke="#fff" stroke-width="1.5"/>' + ''.join(t(x + dx + (4 if dx > 0 else -4), y + dy + 4 + 15 * q, w, 13, anchor='start' if dx > 0 else 'end', weight=700 if q == 0 else 400) for q, w in enumerate(lab))
    save(f'search-{k}.svg', W, H, s, f'{title}: {sub}')
def met(k): return sum(R[i]['ok'] for i in range(k))
panel(1, 'Spread', f'60 designs; {met(60) or "none"} meets every target', 0, 60)
panel(2, 'Vary', f'+ {mix - 60} designs; {met(mix)} meet every target', 60, mix)
panel(3, 'Follow the front', f'+ {front - mix} designs; {met(front)} meet every target', mix, front)
panel(4, 'Lowest carbon', f'+ {n - front} designs; {n} of {len(D["all"]):,} simulated', front, n, [(best, ['Best design'], INK, 40, -62), (low, ['Lowest carbon'], OR, 26, -100)])

# ---- one step: single changes and a pair, on the measures of a design
M = [('Window', ['20 %', '35 %', '50 %', '65 %', '80 %'], 2), ('Shading', ['none', 'overh. 0.5', 'overh. 1.0', 'fins', 'frame'], 2), ('Glass g', ['0.60', '0.45', '0.30'], 2), ('Wall U', ['0.28', '0.21', '0.15'], 2),
     ('Mass', ['light', 'medium', 'heavy'], 2), ('Blinds', ['none', 'interior', 'exterior'], 0), ('Day air', ['none', 'tilt', 'open'], 2), ('Night air', ['none', 'tilt'], 1)]
W, H, x0, dx = 720, 392, 62, 86; yy = lambda m, j: 108 + 220 * (1 - (j + 0.5) / len(m[1])); P = [(x0 + dx * i, yy(m, m[2])) for i, m in enumerate(M)]
s = t(16, 28, 'One design is a line: one choice per measure', 20, weight=700) + t(16, 52, f'Each blue dot is one single change: {sum(len(m[1]) - 1 for m in M)} neighbours of this design. Orange: a pair of changes.', 15)
pair = {2: 1, 4: 1}; Q = [(x0 + dx * i, yy(m, pair.get(i, m[2]))) for i, m in enumerate(M)]
s += f'<path d="M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in Q) + f'" fill="none" stroke="{OR}" stroke-width="2" stroke-dasharray="6 4"/><path d="M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in P) + f'" fill="none" stroke="{INK}" stroke-width="3"/>'
for i, m in enumerate(M):
    x = x0 + dx * i; s += f'<path d="M{x} 96V340" stroke="{PALE}"/>' + t(x, 88, m[0], 15, anchor='middle', weight=700)
    for j, lab in enumerate(m[1]):
        on, pr = j == m[2], pair.get(i) == j; s += f'<circle cx="{x}" cy="{yy(m, j):.1f}" r="{7 if on or pr else 5}" fill="{INK if on else OR if pr else BLUE}"/>' + f'<text x="{x}" y="{yy(m, j) + 21:.1f}" font-size="13" text-anchor="middle" stroke="#fff" stroke-width="4" paint-order="stroke">{lab}</text>'
s += f'<path d="M16 372h26" stroke="{INK}" stroke-width="3"/>' + t(48, 377, 'the design', 14) + f'<circle cx="150" cy="372" r="5" fill="{BLUE}"/>' + t(162, 377, 'single change', 14) + f'<path d="M280 372h26" stroke="{OR}" stroke-width="2" stroke-dasharray="6 4"/>' + t(312, 377, 'pair of changes (only in the step for lowest carbon)', 14)
save('search-step.svg', W, H, s, 'One design as a line across its measures, its single changes and one pair of changes')

# ---- the whole way, top to bottom
B = [('Every combination', '12,150 designs for this room', 'from 8 measures with 2 to 5 choices each', PALE), ('Daylight first', f'{len(D["all"]):,} designs left', '25 window and shading variants are simulated; designs below the EN 17037 minimum drop out', PALE),
     ('1. Spread', '60 designs', 'every choice appears about equally often', BLUE), ('2. Vary', f'{mix - 60} designs, in 4 rounds of 30', 'one or two random changes to the best trade-offs so far', BLUE),
     ('3. Follow the front', f'{front - mix} designs', 'every single change of every trade-off within reach of the targets', BLUE), ('4. Lowest carbon', f'{n - front} designs', 'every change and useful pair of changes of the lowest-carbon design', OR),
     ('Score', f'{len(okc)} designs meet every target', 'ranked by daylight, comfort and energy, weighted by your priority', INK), ('Misuse test', 'up to 60 designs', 'no night ventilation, blinds never lowered, 30 % more internal heat', INK), ('Recommendation', '1 design per room', 'glass, insulation and mass shared by the whole building', INK)]
W, bh, gap = 640, 84, 26; s = ''; y = 12; pos = []
for i, (a, b, c, col) in enumerate(B):
    pos.append(y); s += f'<rect x="12.5" y="{y + .5}" width="520" height="{bh}" fill="#fff" stroke="{INK}"/><rect x="12.5" y="{y + .5}" width="10" height="{bh}" fill="{col}"/>' + t(36, y + 31, a, 20, weight=700) + t(518, y + 31, b, 17, anchor='end')
    ws = c.split(); l1 = ''
    while ws and len(l1) + len(ws[0]) < 70: l1 += (' ' if l1 else '') + ws.pop(0)
    s += t(36, y + 54, l1, 15.5) + (t(36, y + 73, ' '.join(ws), 15.5) if ws else '')
    if i < len(B) - 1: s += f'<path d="M272 {y + bh + 1}v{gap - 8}" stroke="{INK}" stroke-width="2"/><path d="M265 {y + bh + gap - 9}h14l-7 9z" fill="{INK}"/>'
    y += bh + gap
for i, lab in ((3, ['4 times']), (4, ['until no', 'better', 'trade-off']), (5, ['until no', 'design', 'is lower'])):
    a = pos[i]; s += f'<path d="M533 {a + 66}h18v-48h-10" fill="none" stroke="{INK}" stroke-width="2"/><path d="M543 {a + 11}v14l-9 -7z" fill="{INK}"/>' + ''.join(t(560, a + 47 - 9 * (len(lab) - 1) + 18 * q, w, 15) for q, w in enumerate(lab))
save('search-flow.svg', W, y - gap + 12, s, 'The search from every combination to the recommendation, with the number of designs at each step')
print('spread 60, vary', mix - 60, ', front', front - mix, ', carbon', n - front, '; meet all', met(60), met(mix), met(front), len(okc), '; best', R[best], '; lowest', R[low])
