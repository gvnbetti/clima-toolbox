"""Writes questions.html from docs/questions.md, in the look of the About page. Usage (from the repository root): python3 shared/mkquestions.py"""
import pathlib, re, sys
import markdown
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import addbar as A, seo
ROOT = pathlib.Path(__file__).resolve().parent.parent
css = re.search(r'<style>.*?</style>', (ROOT / 'about.html').read_text(), re.S).group(0)
body = markdown.markdown((ROOT / 'docs/questions.md').read_text(), extensions=['toc', 'sane_lists'])
body = re.sub(r'(?<![">])(https?://climatoolbox\.org/)(?=\.)', r'<a href="\1">\1</a>', body)
page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="icon" href="shared/icons/toolbox.svg" type="image/svg+xml">
<link rel="stylesheet" href="shared/fonts/fonts.css">
{css}
</head>
<body>{A.bar('questions')}
<main>
{body}
  <footer><a href="index.html">Clima Toolbox</a> · <a href="about.html">About</a> · <a href="methods.html">Methods</a> · <a href="impressum.html">Impressum and privacy</a></footer>
</main>
</body>
</html>
'''
(ROOT / 'questions.html').write_text(seo.apply(page, 'questions.html')); print('questions.html:', body.count('<h2'), 'questions')
