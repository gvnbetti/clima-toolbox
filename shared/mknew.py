"""Puts the pages of the new design into the folder new/ of a checkout of main, so that they can be used at climatoolbox.org/new/
beside the present site, until the move. The weather files and the station list are not copied: the pages read those of the live site.
Tools that are not in the new design yet open the present version. Search engines are asked not to list the pages.
Usage, on the branch new-design: python3 shared/mknew.py <checkout of main>"""
import pathlib, re, shutil, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import addbar as A
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]).resolve() / 'new'
assert OUT.parent != ROOT and (OUT.parent / 'CNAME').exists(), 'give the folder of a checkout of main'
DONE = A.NEW                                    # tools in the new design
PAGES = [p for k, _, p in A.SHORT if k not in DONE]
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir()

def page(src, up):
    """up: the way from the page to the folder that holds it on the branch ('' or '../')"""
    s = (ROOT / src).read_text()
    title = re.search(r'<title>(.*?)</title>', s)[1]
    s = re.sub(r'<!-- seo -->.*?<!-- /seo -->', lambda m: f'<title>{title}</title>\n<meta name="robots" content="noindex">', s, count=1, flags=re.S)
    assert 'noindex' in s and 'canonical' not in s, src
    for p in PAGES:
        s = re.sub(r'href="' + re.escape(up + p) + r'(?=["#i])', f'href="../{up}{p}', s)
    (OUT / src).parent.mkdir(parents=True, exist_ok=True); (OUT / src).write_text(s)

page('index.html', '')
for f in ['methods.html', 'validation.html', 'questions.html', 'about.html', 'impressum.html'] + [str(p.relative_to(ROOT)) for p in sorted((ROOT / 'methods').glob('*.html'))]: page(f, '../' * f.count('/'))
if 'room' in DONE: shutil.copytree(ROOT / 'room/build', OUT / 'room/build', ignore=shutil.ignore_patterns('index.html')); page('room/build/index.html', '../../')
for k in sorted(DONE - {'room'}):
    shutil.copytree(ROOT / k, OUT / k, ignore=shutil.ignore_patterns('index.html', 'epw', 'stations.js')); page(f'{k}/index.html', '../')
# the weather files and the station list stay where the live site has them
for f in OUT.rglob('*'):
    if f.suffix not in ('.js', '.html') or f.name == 'export.js': continue
    s = f.read_text(); t = s
    for q in '"\'`': t = t.replace(q + 'data/epw/', q + '../../macro/data/epw/').replace(q + 'data/stations.js', q + '../../macro/data/stations.js').replace(q + '../macro/data/epw/', q + '../../macro/data/epw/').replace(q + '../macro/data/stations.js', q + '../../macro/data/stations.js')
    t = re.sub(r'https://climatoolbox\.org/(?=(?:methods|validation|about|impressum|questions)[./])', 'https://climatoolbox.org/new/', t)
    if t != s: f.write_text(t); print('  addresses:', f.relative_to(OUT))
for d in ('ui', 'home'): shutil.copytree(ROOT / 'shared' / d, OUT / 'shared' / d, ignore=shutil.ignore_patterns('axon.js', '*.json'))
(OUT / 'shared/icons').mkdir(); shutil.copy(ROOT / 'shared/icons/toolbox.svg', OUT / 'shared/icons/'); shutil.copy(ROOT / 'shared/climamods.js', OUT / 'shared/')
(OUT / 'README.md').write_text('# Copy of the branch `new-design`, written by `shared/mknew.py` there. Do not edit here.\n\nThe new design of Clima Toolbox, at climatoolbox.org/new/ until it replaces the present site.\n')
print('new/ written:', sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file()) // 1024, 'KB')
