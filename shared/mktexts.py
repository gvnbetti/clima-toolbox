"""Writes about.html and impressum.html from docs/about.html and docs/impressum.html (the text alone).
Usage (from the repository root): python3 shared/mktexts.py"""
import html, re
import textpage as T, seo
# the reference, ready to copy; from shared/seo.py, so it is the same everywhere (<!-- cite --> in docs/about.html)
TITLE = seo.CITE.split('). ', 1)[1].split(' [Computer', 1)[0]
BIB = f"""@software{{betti2026climatoolbox,
  author    = {{Betti, Giovanni}},
  title     = {{{{{TITLE}}}}},
  year      = {{2026}},
  publisher = {{Zenodo}},
  doi       = {{{seo.DOI}}},
  url       = {{{seo.BASE}}}
}}"""
box = lambda name, t: f'<div class="cite"><h3>{name}</h3><button type="button" class="link" aria-label="Copy the reference, {name}">Copy</button><pre>{html.escape(t, quote=False)}</pre></div>'
CITE = box('APA', seo.CITE) + '\n  ' + box('BibTeX', BIB) + """
  <script>document.querySelectorAll(".cite button").forEach(function(b){b.onclick=async function(){var p=b.nextElementSibling;try{await navigator.clipboard.writeText(p.textContent);b.textContent="Copied"}catch(e){getSelection().selectAllChildren(p);b.textContent="Selected, now copy"}setTimeout(function(){b.textContent="Copy"},2500)}})</script>"""
for f, cur, name in (('about', 'about', 'About'), ('impressum', 'impressum', 'Impressum')):
    body, links = T.sections((T.ROOT / 'docs' / f'{f}.html').read_text().replace('<!-- cite -->', CITE))
    # <div lang="de"> ... </div>: the language goes to each block, which the style sheet expects right under main
    body = re.sub(r'<div lang="(\w+)">\n(.*?)\n</div>', lambda m: re.sub(r'(?m)^  <(h2|h3|p|ul|address)(?![^>]*lang=)\b', rf'  <\1 lang="{m[1]}"', m[2]), body, flags=re.S)
    if f == 'about': links.append(('questions.html', 'Common questions'))
    T.write(f'{f}.html', cur, name, links, body); print(f'{f}.html')
