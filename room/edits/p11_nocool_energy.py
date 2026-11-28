# 0.13.2: no cooling needed: the delivered-energy line leaves out cooling, moisture removal and the cooling COP
import pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "src" / "page.html"
s = p.read_text()
old = 'Delivered energy: heating ${fmt(c.qh / st.copH)}, cooling ${fmt(S.coolParts(c).es)}, removing moisture ${fmt(S.coolParts(c).el)} (COP ${S.coolParts(c).cop} for its cooling class)${c.fanE'
new = 'Delivered energy: heating ${fmt(c.qh / st.copH)}${coolVerdict(show, sc, a).v === "none" ? "" : `, cooling ${fmt(S.coolParts(c).es)}, removing moisture ${fmt(S.coolParts(c).el)} (COP ${S.coolParts(c).cop} for its cooling class)`}${c.fanE'
assert s.count(old) == 1; s = s.replace(old, new)
old3 = '    ["0.13.1", "28 Nov 2026",'
new3 = '    ["0.13.2", "28 Nov 2026", "When no cooling is needed, the delivered-energy line of the facade tab leaves out cooling, moisture removal and the cooling COP."],\n' + old3
assert s.count(old3) == 1; s = s.replace(old3, new3)
p.write_text(s); print("ok")
