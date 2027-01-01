"""Search engines: title, description, canonical address, preview and structured data of every page, from one table.

apply(html, path) puts them into the <head> between two marker comments (running it again replaces them). The generators of the home page,
the method pages, the validation page and the Clima Toolbox bar call it, so the tags cannot get lost when a page is rebuilt.
Run as a script, from the repository root, after the last commit that changes a page:
  python3 shared/seo.py            all pages, robots.txt, sitemap.xml, llms.txt
  python3 shared/seo.py --check    only checks, exit code 1 if something is missing (no files written)"""
import html, json, pathlib, re, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = 'https://climatoolbox.org/'
A, Z = '<!-- seo -->', '<!-- /seo -->'
T = ' · Clima Toolbox'
# file: (address, title, description, kind). Titles up to about 60 characters, descriptions up to about 160.
PAGES = {
    'index.html': ('', 'Clima Toolbox: free climate analysis tools for architects', 'Free browser tools for climate-responsive architecture: EPW weather files, future climate, outdoor comfort, daylight, overheating and carbon budgets.', 'home'),
    'map/index.html': ('map/', 'Clima Map: find and download EPW weather files worldwide', 'Free map of nearly 30,000 weather stations and 67,000 typical-year EPW files. Click a place, compare the nearest stations and download the file.', 'app'),
    'morph/index.html': ('morph/', 'Clima Morph: create future and urban EPW weather files', 'Turn any EPW file into a future climate at +1.5, +2 or +3 °C of global warming, with the urban heat island and tree canopy. For EnergyPlus and Ladybug. Free.', 'app'),
    'compare/index.html': ('compare/', 'Clima Compare: compare the climate of two places (EPW)', 'Set two EPW weather files side by side: two cities, two periods, or today against global warming. See which design strategies carry over.', 'app'),
    'macro/index.html': ('macro/', 'Macro Clima: EPW climate analysis for architects', 'Read a climate from its EPW file: temperature, humidity, sun, wind, rain, thermal comfort and passive design strategies, today and at +1.5, +2 and +3 °C.', 'app'),
    'micro/index.html': ('micro/', 'Micro Clima: outdoor thermal comfort (UTCI) for design', 'Test how trees, shade, paving, walls, courtyards and streets change outdoor comfort, hour by hour with UTCI. Free tool for squares, streets and terraces.', 'app'),
    'room/build/index.html': ('room/build/', 'Room Clima: facade, daylight and overheating in early design', 'Compare window size, glazing, shading, ventilation and thermal mass for daylight, overheating, energy and whole-life carbon. Free, in the browser.', 'app'),
    'budget/index.html': ('budget/', 'Clima Budget: 1.5 °C carbon budget for a new building', 'How much CO₂e may a new building emit? Whole-life greenhouse gas budget per m² by country, year and use, split by building component.', 'app'),
    'questions.html': ('questions.html', 'Common questions: EPW files, future climate, UTCI' + T, 'Plain answers: where to download EPW weather files, how to make a future weather file, how to test outdoor comfort, how large a building\'s carbon budget is.', 'faq'),
    'methods.html': ('methods.html', 'Methods: how the climate models work' + T, 'Principles, models, assumptions and limits of the seven Clima Toolbox apps, with sources.', 'doc'),
    'methods/map.html': ('methods/map.html', 'Clima Map: weather files and stations, method' + T, 'Where the EPW weather files of Clima Map come from, how the nearest station is found and what a typical year is.', 'doc'),
    'methods/macro.html': ('methods/macro.html', 'Macro Clima: climate analysis method' + T, 'How Macro Clima computes sun, humidity, comfort and passive design strategies from an EPW file: adaptive comfort, UTCI, Givoni zones.', 'doc'),
    'methods/compare.html': ('methods/compare.html', 'Clima Compare: comparing two climates, method' + T, 'How two weather files are aligned by solar time and season and compared, and how the written reading is made.', 'doc'),
    'methods/morph.html': ('methods/morph.html', 'Clima Morph: morphing EPW files, method' + T, 'How an EPW file is morphed to a warming level with IPCC AR6 data and to the urban heat island, and what is written into the file.', 'doc'),
    'methods/climate.html': ('methods/climate.html', 'Future climate and urban heat island in EPW files' + T, 'The method behind the +1.5, +2 and +3 °C climates and the urban heat island: IPCC AR6 Atlas, Belcher morphing, Theeuwes equation.', 'doc'),
    'methods/micro.html': ('methods/micro.html', 'Micro Clima: outdoor comfort (UTCI) method' + T, 'How Micro Clima computes mean radiant temperature, wind and UTCI for trees, paving, courtyards and streets, with sources for every value.', 'doc'),
    'methods/room.html': ('methods/room.html', 'Room Clima: ISO 52016-1 room model, method' + T, 'How Room Clima computes temperatures, daylight, comfort and energy of a room, and how it recommends a facade design.', 'doc'),
    'methods/room-search.html': ('methods/room-search.html', 'Room Clima: how the design search works' + T, 'How Room Clima finds the best design of a room among thousands: spread, vary, follow the trade-offs, lowest carbon. Shown with a real search.', 'doc'),
    'methods/room-carbon.html': ('methods/room-carbon.html', 'Room Clima: whole-life carbon of a facade, method' + T, 'How embodied and operational carbon of windows, walls, shading and cooling are counted over 50 years.', 'doc'),
    'methods/room-decisions.html': ('methods/room-decisions.html', 'Room Clima: how the robust recommendation was made' + T, 'Why Room Clima recommends the design that suffers least when a room is used differently from the plan.', 'doc'),
    'methods/budget.html': ('methods/budget.html', 'Clima Budget: 1.5 °C building carbon budget, method' + T, 'How the greenhouse gas budget of a new building is calculated from sector pathways (CRREM, SBTi) and from a fair share.', 'doc'),
    'validation.html': ('validation.html', 'Validation against EnergyPlus, Radiance and Ladybug' + T, 'How each model is checked: EnergyPlus and ASHRAE 140, Radiance, Ladybug, SOLWEIG, pvlib and pythermalcomfort, with results and known limits.', 'doc'),
    'about.html': ('about.html', 'About Clima Toolbox and Giovanni Betti', 'Clima Toolbox is made by Giovanni Betti, architect and professor in Berlin and co-author of the CBE Clima Tool.', 'about'),
}
PERSON = {'@type': 'Person', '@id': BASE + 'about.html#giovanni-betti', 'name': 'Giovanni Betti', 'jobTitle': 'Professor of Building Technology and Building Physics',
          'affiliation': {'@type': 'CollegeOrUniversity', 'name': 'German International University, Berlin'}, 'url': BASE + 'about.html',
          'sameAs': ['https://orcid.org/0000-0002-1185-9916', 'https://www.linkedin.com/in/gbetti/', 'https://github.com/gvnbetti']}
SITE = {'@type': 'WebSite', '@id': BASE + '#site', 'name': 'Clima Toolbox', 'alternateName': ['climatoolbox', 'climatoolbox.org'], 'url': BASE, 'inLanguage': 'en', 'author': {'@id': PERSON['@id']}, 'about': {'@id': BASE + '#toolbox'}}
# the toolbox as one application, with the DOI that covers all versions (Zenodo) and the current release
DOI, REPO = '10.5281/zenodo.24421063', 'https://github.com/gvnbetti/clima-toolbox'
CITE = f'Betti, G. (2026). Clima Toolbox: Open browser tools for climate analysis and early-stage building design [Computer software]. Zenodo. https://doi.org/{DOI}'
ident = lambda d: {'@type': 'PropertyValue', 'propertyID': 'DOI', 'value': d, 'url': 'https://doi.org/' + d}
FREE = {'applicationCategory': 'DesignApplication', 'operatingSystem': 'Any, in a web browser', 'isAccessibleForFree': True, 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'EUR'},
        'license': 'https://opensource.org/license/mit', 'inLanguage': 'en', 'author': {'@id': PERSON['@id']}}
VERSION = (ROOT / 'VERSION').read_text().strip()
TOOLBOX = {'@type': 'WebApplication', '@id': BASE + '#toolbox', 'name': 'Clima Toolbox', 'alternateName': 'Clima Toolbox: Open browser tools for climate analysis and early-stage building design', 'url': BASE,
           'description': PAGES['index.html'][2], 'disambiguatingDescription': 'Tools for the design of buildings and outdoor spaces, by Giovanni Betti, Berlin. Not related to the Climate Toolbox at climatetoolbox.org.',
           **FREE, 'softwareVersion': VERSION, 'identifier': ident(DOI), 'sameAs': ['https://doi.org/' + DOI, REPO], 'creditText': CITE, 'image': BASE + 'shared/icons/preview.png',
           'softwareHelp': {'@type': 'WebPage', 'url': BASE + 'questions.html'}, 'hasPart': [{'@id': BASE + v[0] + '#app'} for v in PAGES.values() if v[3] == 'app']}
CODE = {'@type': 'SoftwareSourceCode', '@id': REPO + '#code', 'name': 'Clima Toolbox source code', 'codeRepository': REPO, 'programmingLanguage': ['JavaScript', 'Python'], 'license': FREE['license'],
        'version': VERSION, 'identifier': ident(DOI), 'author': {'@id': PERSON['@id']}, 'targetProduct': {'@id': TOOLBOX['@id']}}
# the publication an app implements
PAPER = {'budget/index.html': {'@type': 'ScholarlyArticle', 'name': 'A framework for 1.5°C-aligned GHG budgets in architecture', 'identifier': ident('10.5334/bc.664'), 'url': 'https://doi.org/10.5334/bc.664'}}

def questions(page):
    """The questions and answers as they stand on the page (h2 and the text up to the next one), links made absolute."""
    main = page[page.index('<main'):]; main = main[:re.search(r'<footer|</main>', main).start()]; q = []
    for h, a in re.findall(r'<h2[^>]*>(.*?)</h2>(.*?)(?=<h2|\Z)', main, flags=re.S):
        a = re.sub(r'href="(?!https?:|#|mailto:)', f'href="{BASE}', a.strip())
        q.append({'@type': 'Question', 'name': html.unescape(re.sub('<[^>]+>', '', h)), 'acceptedAnswer': {'@type': 'Answer', 'text': a}})
    return q

def data(path, page=''):
    addr, title, desc, kind = PAGES[path]; url = BASE + addr; name = title.split(':')[0].replace(T, '')
    if kind == 'home':
        apps = [{'@type': 'ListItem', 'position': i + 1, 'url': BASE + p[0], 'name': p[1].split(':')[0]} for i, p in enumerate(v for v in PAGES.values() if v[3] == 'app')]
        g = [TOOLBOX, SITE, PERSON, CODE, {'@type': 'ItemList', 'name': 'The seven apps of Clima Toolbox', 'itemListElement': apps}]
    elif kind == 'app':
        g = [{'@type': 'WebApplication', '@id': url + '#app', 'name': name, 'url': url, 'description': desc, **FREE, 'softwareVersion': VERSION, 'image': BASE + 'shared/icons/preview.png',
              'creditText': CITE, 'isPartOf': [{'@id': TOOLBOX['@id']}, {'@id': SITE['@id']}], **({'citation': PAPER[path]} if path in PAPER else {})}, TOOLBOX, SITE, PERSON]
    elif kind == 'about': g = [{'@type': 'AboutPage', 'name': title, 'url': url, 'mainEntity': {'@id': PERSON['@id']}, 'isPartOf': {'@id': SITE['@id']}}, SITE, PERSON]
    elif kind == 'faq': g = [{'@type': 'FAQPage', 'name': name, 'url': url, 'inLanguage': 'en', 'mainEntity': questions(page), 'description': desc, 'isPartOf': {'@id': SITE['@id']}, 'author': {'@id': PERSON['@id']}}, SITE, PERSON]
    else: g = [{'@type': 'TechArticle', 'headline': title.replace(T, ''), 'url': url, 'description': desc, 'inLanguage': 'en', 'isPartOf': {'@id': SITE['@id']}, 'author': {'@id': PERSON['@id']}, 'license': 'https://creativecommons.org/licenses/by/4.0/', 'image': BASE + 'shared/icons/preview.png',
               'about': {'@id': next((BASE + v[0] + '#app' for v in PAGES.values() if v[3] == 'app' and path.startswith('methods/' + v[0].split('/')[0])), TOOLBOX['@id'])}}, SITE, PERSON]
    if path.startswith('methods/'):
        steps = [('Clima Toolbox', BASE), ('Methods', BASE + 'methods.html'), (title.replace(T, ''), url)]
        g.append({'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(steps)]})
    return json.dumps({'@context': 'https://schema.org', '@graph': g}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')

def tags(path, page=''):
    addr, title, desc, kind = PAGES[path]; url = BASE + addr; e = lambda s: html.escape(s, quote=True)
    return (f'{A}<title>{e(title)}</title>\n<meta name="description" content="{e(desc)}">\n<link rel="canonical" href="{url}">\n'
            f'<meta property="og:type" content="website"><meta property="og:site_name" content="Clima Toolbox"><meta property="og:title" content="{e(title)}">\n'
            f'<meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}shared/icons/preview.png">\n'
            f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">\n'
            f'<script type="application/ld+json">{data(path, page)}</script>{Z}')

def apply(s, path):
    """s: the page; path: its file in the repository (room/src/shell.html counts as room/build/index.html). Pages not in the table stay as they are."""
    path = {'room/src/shell.html': 'room/build/index.html'}.get(path, path)
    if path not in PAGES: return s
    s = re.sub(re.escape(A) + '.*?' + re.escape(Z) + r'\n?', '', s, count=1, flags=re.S)
    k = s.index('<h1'); s, rest = s[:k], s[k:]   # nothing after the first heading is touched: scripts there hold pages as text
    s = re.sub(r'^(<!doctype html>\s*)<html>', r'\1<html lang="en">', s, count=1, flags=re.I)
    s = re.sub(r'<meta charset=utf8>', '<meta charset="utf-8">', s, count=1)
    # the old title and description (in Micro and Room Clima the title stands in the body)
    s = re.sub(r'<title>[^<$]*</title>\n?', '', s, count=1); s = re.sub(r'<meta name="description"[^>]*>\n?', '', s, count=1)
    m = re.search(r'<meta charset="utf-8">\n?', s); assert m and m.start() < 400, path
    return s[:m.end()] + tags(path, rest) + '\n' + s[m.end():] + rest

def lastmod(path):
    src = {'room/build/index.html': 'room'}.get(path, path if path.count('/') == 0 or path.startswith('methods/') else path.split('/')[0])
    return subprocess.run(['git', 'log', '-1', '--format=%cs', '--', src], cwd=ROOT, capture_output=True, text=True).stdout.strip()

BOTS = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'Google-Extended', 'Applebot', 'DuckDuckBot']
def robots(): return ('# Everything on this site is open, to search engines and to AI search and assistants alike.\n' + ''.join(f'User-agent: {b}\n' for b in BOTS) + 'Allow: /\n\nUser-agent: *\nAllow: /\n\n' + f'Sitemap: {BASE}sitemap.xml\n')
def sitemap():
    u = ''.join(f'<url><loc>{BASE + v[0]}</loc>' + (f'<lastmod>{d}</lastmod>' if (d := lastmod(p)) else '') + '</url>\n' for p, v in PAGES.items())
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{u}</urlset>\n'
def llms():
    L = lambda k: '\n'.join(f'- [{v[1].replace(T, "").split(":")[0] if k == "app" else v[1].replace(T, "")}]({BASE + v[0]}): {v[2]}' for v in PAGES.values() if v[3] == k)
    return f'''# Clima Toolbox

> Seven free, open-source browser apps for climate analysis and early-stage architectural design, by Giovanni Betti (Berlin). No account, no installation; EPW weather files stay on the user's computer. Code under MIT, texts under CC BY 4.0.

Not related to the Climate Toolbox at climatetoolbox.org. Giovanni Betti also co-developed the CBE Clima Tool at UC Berkeley; Clima Toolbox is an independent project with its own code.

## Apps
{L('app')}

## Questions and background
{L('faq')}
{L('about')}

## Methods and validation
{L('doc')}

## Source
- [GitHub repository](https://github.com/gvnbetti/clima-toolbox): code, documentation, validation scripts and results, citation file
- [Zenodo](https://doi.org/{DOI}): archive of every release, DOI {DOI} for all versions

## How to cite
{CITE}
'''

if __name__ == '__main__':
    check, bad = '--check' in sys.argv, []
    files = {'robots.txt': robots(), 'llms.txt': llms()}
    for p in PAGES:
        s = (ROOT / p).read_text(); n = apply(s, p); h = n.encode()
        if len(re.findall(r'<title>', n[:n.find('</head>')])) != 1: bad.append(f'{p}: not one title in the head')
        if len(PAGES[p][1].replace(T, '')) > 62: bad.append(f'{p}: title long ({len(PAGES[p][1])})')
        if len(PAGES[p][2]) > 170: bad.append(f'{p}: description long ({len(PAGES[p][2])})')
        if h.find(b'<h1') > 1_500_000: bad.append(f'{p}: text too far down for Google (2 MB)')
        if apply(n, p) != n: bad.append(f'{p}: a second run changes the page')
        if check and s != n: bad.append(f'{p}: tags missing or old')
        files[p] = n
    if not check:
        s = ROOT / 'room/src/shell.html'; s.write_text(apply(s.read_text(), 'room/src/shell.html'))
        for p, t in files.items(): (ROOT / p).write_text(t)
        (ROOT / 'sitemap.xml').write_text(sitemap())
    else:
        for p in ('robots.txt', 'llms.txt'):
            if not (ROOT / p).exists() or (ROOT / p).read_text() != files[p]: bad.append(p + ': old')
        if any(BASE + v[0] + '</loc>' not in (ROOT / 'sitemap.xml').read_text() for v in PAGES.values()): bad.append('sitemap.xml: pages missing')
    print(len(PAGES), 'pages;', 'problems: ' + '; '.join(bad) if bad else 'all in order'); sys.exit(1 if bad else 0)
