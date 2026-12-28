"""Writes validation.html, the site's validation page, from validation/README.md: the summary table and the known
limits are read from there, so the page and the repository cannot disagree. Rerun after changing that file.
Usage (from the repository root): python3 shared/mkvalidation.py"""
import html, pathlib, re, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import addbar as A, textpage as T
ROOT = pathlib.Path(__file__).resolve().parent.parent; GH = 'https://github.com/gvnbetti/clima-toolbox'
md = (ROOT / 'validation' / 'README.md').read_text()

def inline(t):  # the little Markdown the README uses: `code`, **bold**
    t = html.escape(t)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    return re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', t)

rows = [[c.strip() for c in l.strip().strip('|').split('|')] for l in md.splitlines() if l.startswith('|')]
head = rows[0]; body = [r for r in rows[2:] if len(r) == len(head)]
trs = ''
for model, used, ref, res, folder in body:
    f = folder.strip('`').strip('/')
    trs += (f'<tr><th scope="row">{inline(model)}<span>{inline(used)}</span></th><td>{inline(ref)}</td><td>{inline(res)}</td>'
            f'<td><a href="{GH}/tree/main/validation/{f}">Report</a></td></tr>')
lim = re.search(r'## Known limits\n(.*?)\n\n', md, re.S).group(1)
items = ''.join(f'<li>{inline(" ".join(x.split()))}</li>' for x in re.split(r'\n- ', '\n' + lim.strip())[1:])
refs = md[md.index('<!-- refs:'):].split('-->', 1)[1].strip().split('\n\n')
def refhtml(t):
    t = html.escape(t)
    t = re.sub(r'\*([^*]+)\*', r'<i>\1</i>', t)
    return re.sub(r'(https?://[^\s,<]+[^\s,<.])', r'<a href="\1">\1</a>', t)
refs_html = ''.join(f'<p class="ref">{refhtml(r)}</p>' for r in refs)
date = re.findall(r'([0-9]+ \w+\s+[0-9]{4})', md[md.index('The results were produced'):][:100])[-1].replace('\n', ' ')
res_files = [str(p.relative_to(ROOT)) for p in (ROOT / 'validation').rglob('*') if p.suffix in ('.md', '.json') and '_work' not in p.parts and p.name != 'README.md' and 'history' not in p.parts]
commit = subprocess.run(['git', 'log', '-1', '--format=%h', '--', *res_files], cwd=ROOT, capture_output=True, text=True).stdout.strip()

page = f'''  <p>The main models in Clima Toolbox are checked against an established simulation tool, an open reference implementation, a published test or an exact solution. The parts not yet checked are listed under <a href="#limits">Known limits</a>. The checks compare models with models: they show that each tool computes what it claims and agrees with the tools the field relies on. They do not compare the tools with measured buildings or outdoor spaces.</p>
  <p>Each report in the repository gives the base cases, the assumptions, the reference and the scripts, so every result can be rerun.</p>
  <p class="stamp">Clima Toolbox {A.VERSION}: results of {date}, code at commit <a href="{GH}/commit/{commit}">{commit}</a></p>

  <h2>Results</h2>
  <div class="tw"><table><thead><tr><th>Model</th><th>Compared with</th><th>Result</th><th></th></tr></thead><tbody>{trs}</tbody></table></div>

  <h2 id="limits">Known limits</h2>
  <ul>{items}</ul>

  <h2>References</h2>
  {refs_html}

  <h2>Methods</h2>
  <p>What each app computes, with its models, assumptions and limits: <a href="methods.html">Methods</a>. Full overview of the studies in the repository: <a href="{GH}/tree/main/validation">validation</a>.</p>
'''
body_, links = T.sections(page)
T.write('validation.html', 'validation', 'Validation', links, body_)
print(f'validation.html: {len(body)} models, {items.count("<li>")} limits, commit {commit}')
