"""The page of a text: a column with the name and the list of pages or sections, the text beside it. Used by mkmethods.py,
mkvalidation.py, mkquestions.py and mktexts.py. Style: shared/ui/ui.css and shared/ui/text.css."""
import pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import addbar as A, seo
ROOT = pathlib.Path(__file__).resolve().parent.parent

def sections(body):
    """gives every h2 an id; returns the text and links to its sections"""
    out = []
    def f(m):
        att, t = m.group(1), m.group(2); i = re.search(r'id="([^"]+)"', att); name = re.sub(r'<[^>]+>', '', t)
        k = i.group(1) if i else re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
        out.append((f'#{k}', name)); return f'<h2 id="{k}">{t}</h2>'
    return re.sub(r'<h2([^>]*)>(.*?)</h2>', f, body, flags=re.S), out

def write(out, cur, name, links, body, here=None):
    """out: address on the site; cur: entry of the bar; name: the word in the column; links: [(href, text)]; here: the current one"""
    up = '../' * out.count('/')
    # every mention of the three carbon budget papers links to them, unless it stands in a link already
    paper = {'Betti': 'https://journal-buildingscities.org/articles/10.5334/bc.664', 'Woytowicz': 'https://doi.org/10.1088/1755-1315/1554/1/012121', 'Forster': 'https://doi.org/10.5194/essd-18-3889-2026'}
    body = ''.join(x if x.startswith('<a ') else re.sub(r'Betti et al\.(?: \(2025\)|,? 2025(?![\da-z]))|Woytowicz et al\.(?: \(2025\)|,? 2025)?|Forster et al\.(?: \(2026\)|,? 2026)', lambda m: f'<a href="{paper[m[0].split()[0]]}">{m[0]}</a>', x) for x in re.split(r'(<a .*?</a>)', body, flags=re.S))
    nav = ''.join(f'<a href="{h}"{" aria-current=page" if h == here else ""}>{t}</a>' for h, t in links)
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="{up}shared/ui/ui.css">
<link rel="stylesheet" href="{up}shared/ui/text.css">
</head>
<body>
<div class="page"><div class="frame">
{A.newbar(cur, up)}
<div class="text">
<aside><h1>{name}</h1><nav aria-label="{name}">{nav}</nav></aside>
<main>
{body}
<footer><a href="{up}questions.html">Common questions</a><a href="{up}impressum.html">Impressum and privacy</a><a href="https://github.com/gvnbetti/clima-toolbox">Source on GitHub</a></footer>
</main>
</div>
</div></div>
</body>
</html>
'''
    page = page.replace('<html lang="en">', f'<html lang="en" data-release="{A.VLAB}">')
    (ROOT / out).parent.mkdir(exist_ok=True); page = seo.apply(page, out)
    if '<title>' not in page: page = page.replace('<meta charset="utf-8">\n', f'<meta charset="utf-8">\n<!-- seo --><title>{name} and privacy, Clima Toolbox</title>\n<meta name="robots" content="noindex"><!-- /seo -->\n', 1)   # not in the table of seo.py
    (ROOT / out).write_text(page)
