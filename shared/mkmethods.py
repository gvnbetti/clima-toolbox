"""Writes the site's method pages from docs/methods/*.md, so the site and the repository say the same thing:
methods.html (the overview, from README.md) and methods/<app>.html. Links between method pages become links between
site pages; links into the repository and repository paths in code become links to GitHub. Rerun after editing a
method page. Needs Python-Markdown (pip install markdown).
Usage (from the repository root): python3 shared/mkmethods.py"""
import pathlib, re, sys, markdown
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import textpage as T
ROOT = pathlib.Path(__file__).resolve().parent.parent; SRC = ROOT / 'docs' / 'methods'
GH = 'https://github.com/gvnbetti/clima-toolbox'
PAGES = [('README.md', 'methods.html', 'Overview'), ('clima-map.md', 'methods/map.html', 'Map'),
         ('clima-morph.md', 'methods/morph.html', 'Morph'), ('clima-compare.md', 'methods/compare.html', 'Compare'),
         ('macro-clima.md', 'methods/macro.html', 'Macro'), ('climate-scenarios.md', 'methods/climate.html', 'Future and urban climate'),
         ('micro-clima.md', 'methods/micro.html', 'Micro'), ('room-clima.md', 'methods/room.html', 'Room'),
         ('room-clima-search.md', 'methods/room-search.html', 'Room, search'), ('room-clima-carbon.md', 'methods/room-carbon.html', 'Room, carbon'),
         ('room-clima-decisions.md', 'methods/room-decisions.html', 'Room, decisions'), ('clima-budget.md', 'methods/budget.html', 'Budget')]
SITE = {md: out for md, out, _ in PAGES}

def links(h, out):
    up = '../' * out.count('/')
    def fix(m):
        href = m.group(1)
        base, _, frag = href.partition('#')
        name = pathlib.PurePosixPath(base).name
        if base and not base.startswith(('http', 'mailto')):
            if name in SITE and '/' not in base.rstrip('/'): href = up + SITE[name] + ('#' + frag if frag else '')
            else:  # anything else in the repository: open it on GitHub
                p = (SRC / base).resolve().relative_to(ROOT); href = f'{GH}/{"tree" if base.endswith("/") or (ROOT / p).is_dir() else "blob"}/main/{p.as_posix()}'
        return f'href="{href}"'
    h = re.sub(r'href="([^"]+)"', fix, h)
    h = re.sub(r'src="(img/[^"]+)"', rf'src="{up}docs/methods/\1"', h)  # figures stay beside the text they belong to
    h = h.replace(f'href="{GH}/tree/main/validation">Validation<', f'href="{up}validation.html">Validation<')
    def code(m):  # repository paths written as code become links
        t = m.group(1); p = t.split(' ')[0]
        if re.match(r'^(validation|room|macro|micro|map|shared|docs)/[\w./-]*$', p) and (ROOT / p).exists():
            return f'<a href="{GH}/{"tree" if (ROOT / p).is_dir() else "blob"}/main/{p.rstrip("/")}"><code>{t}</code></a>'
        return m.group(0)
    return re.sub(r'<code>([^<]+)</code>', code, h)

for i, (md, out, label) in enumerate(PAGES):
    text = (SRC / md).read_text()
    text = re.sub(r'^> Draft for .*\n\n?', '', text, flags=re.M)  # editorial notes stay in the repository
    # Python-Markdown needs a blank line before a list (GitHub does not): add it where a list follows a paragraph
    text = re.sub(r'(?m)^((?![-*] |\d+\. |\s|\|).+)\n(?=(?:[-*] |\d+\. ))', r'\1\n\n', text)
    title = re.match(r'# (.+)', text).group(1)
    body = markdown.markdown(text, extensions=['tables', 'sane_lists'])
    if '<h2>References</h2>' in body:  # APA list: hanging indent, live links
        a, b = body.split('<h2>References</h2>', 1)
        b = re.sub(r'(?<![">])(https?://[^\s<]+[^\s<.,])', r'<a href="\1">\1</a>', b).replace('<p>', '<p class="ref">')
        body = a + '<h2>References</h2>' + b
    body = links(body, out).replace('<table>', '<div class="tw"><table>').replace('</table>', '</table></div>')
    up = '../' * out.count('/')
    body = re.sub(r'<h1[^>]*>(.*?)</h1>', lambda m: '<h2 class="name">' + ('Overview' if i == 0 else m[1]) + '</h2>', body, count=1, flags=re.S)
    link = lambda k: f'<a href="{up}{PAGES[k][1]}">{PAGES[k][2]}</a>'
    prev = link(i - 1) if i else '<span></span>'
    nxt = link(i + 1) if i + 1 < len(PAGES) else f'<a href="{up}validation.html">Validation</a>'
    body += f'\n<p class="src">Source: <a href="{GH}/blob/main/docs/methods/{md}">docs/methods/{md}</a></p>\n<div class="next">{prev}{nxt}</div>'
    T.write(out, 'methods', 'Methods', [(up + o, l) for _, o, l in PAGES], body, up + out)
    print(out)
