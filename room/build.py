"""Builds Room Clima: index.html (page with engine, weather data, JSZip and html2canvas inline) and worker.js
(engine + worker tail), from v16/src. No request leaves the page: the weather, JSZip and html2canvas are
bundled; type and style come from ../../shared/ui and room.css beside the page."""
import base64, re, sys, pathlib

R = pathlib.Path(__file__).resolve().parent
S, V, B = R / 'src', R / 'vendor', R / 'build'
B.mkdir(exist_ok=True)

shell = (S / 'shell.html').read_text()
wx = (S / 'wxdata.line').read_text()
engine = (V / 'clima-thermal-0.1.0' / 'clima-thermal.global.js').read_text()  # the thermal engine, a library of its own: github.com/gvnbetti/clima-thermal
core = (S.parent.parent / 'shared' / 'climamods.js').read_text() + '\n' + engine + '\n' + (S / 'register.js').read_text() + '\n' + (S / 'core.js').read_text()  # shared core first: the worker needs it too
page = (S / 'page.html').read_text()

jszip = (V / 'jszip-3.10.1' / 'package' / 'dist' / 'jszip.min.js').read_text()
jszip = jszip.replace('</script', '<\\/script')
h2c = (V / 'html2canvas-1.4.1' / 'package' / 'dist' / 'html2canvas.min.js').read_text().replace('</script', '<\\/script')  # 0.19.0 (#34): image of the facade tab

m = re.search(r'const WTAIL = `(.*?)`;', page, re.S)
assert m, 'worker tail not found'
wtail = m.group(1)

mods = '\n'.join('<script>' + (S.parent.parent / 'macro' / f).read_text().replace('</script', '<\\/script') + '</script>' for f in ('future.js', 'regions.js'))  # one copy, in Macro Clima
html = '\n'.join([shell, wx, '<script>/* JSZip 3.10.1, MIT or GPLv3 */\n' + jszip + '\n</script>',
                  '<script>/* html2canvas 1.4.1, MIT */\n' + h2c + '\n</script>', mods,
                  '<script id="core">' + core + '</script>', '<script>' + (S / 'axon.js').read_text() + '</script>', page, '</body></html>'])
for bad in ('fonts.googleapis', 'fonts.gstatic', 'cdnjs.cloudflare'):
    assert bad not in html, bad
(B / 'index.html').write_text(html)
import shutil; [shutil.copy(S / f, B / f) for f in ('room.css', 'example.zip')]
(B / 'worker.js').write_text(core + '\n' + wtail)
print('index.html', len(html.encode()), 'bytes; worker.js', len((core + wtail).encode()), 'bytes')
