"""Writes questions.html from docs/questions.md, in the look of the About page. Usage (from the repository root): python3 shared/mkquestions.py"""
import re
import markdown
import textpage as T
body = markdown.markdown((T.ROOT / 'docs/questions.md').read_text(), extensions=['toc', 'sane_lists'])
body = re.sub(r'(?<![">])(https?://climatoolbox\.org/)(?=\.)', r'<a href="\1">\1</a>', body)
body = re.sub(r'<h1[^>]*>.*?</h1>\n?', '', body, flags=re.S)
body, links = T.sections(body)
T.write('questions.html', 'about', 'Questions', links, body); print('questions.html:', len(links), 'questions')
