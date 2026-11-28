# 0.13.1: the facade-tab cooling row names the criterion when no cooling is needed, and the peak as the demand to remove the remaining hours
import re, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "src" / "page.html"
s = p.read_text()
old = '<span class="cvd ${xc.v}">${VSHORT[xc.v]}</span> <small>peak ${fmt(xc.peak)} W/m²</small></b>'
new = '<span class="cvd ${xc.v}">${VSHORT[xc.v]}</span> <small>${xc.v === "none" ? noCoolTxt(xc) : "peak " + fmt(xc.peak) + " W/m²"}</small></b>'
assert s.count(old) == 1; s = s.replace(old, new)
old2 = '  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);'
new2 = '''  // 0.13.1: no cooling needed, but some hours remain above the band: say how many, and the peak demand to remove them
  function noCoolTxt(x) {
    const why = x.useDin ? `DIN 4108-2: ${fmt(Math.round(x.dkh))} of ${fmt(dinLim())} K·h/a; ${pct(x.share)} of occupied hours above the band` : `${pct(x.share)} of occupied hours above the band (${fmt(st.maxOut)}% allowed)`;
    return x.peak > 0 && x.share > 0 ? `${why}. To remove those hours: peak cooling demand ${fmt(x.peak)} W/m²` : why;
  }
''' + old2
assert s.count(old2) == 1; s = s.replace(old2, new2)
old3 = '    ["0.13.0", "28 Nov 2026",'
new3 = '    ["0.13.1", "28 Nov 2026", "When no cooling is needed, the facade tab shows the time above the comfort band and the peak cooling demand to remove those hours, instead of the peak alone."],\n' + old3
assert s.count(old3) == 1; s = s.replace(old3, new3)
p.write_text(s); print("ok")
