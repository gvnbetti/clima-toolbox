"""Writes about.html and impressum.html from docs/about.html and docs/impressum.html (the text alone).
Usage (from the repository root): python3 shared/mktexts.py"""
import textpage as T
for f, cur, name in (('about', 'about', 'About'), ('impressum', 'impressum', 'Impressum')):
    body, links = T.sections((T.ROOT / 'docs' / f'{f}.html').read_text())
    if f == 'about': links.append(('questions.html', 'Common questions'))
    T.write(f'{f}.html', cur, name, links, body); print(f'{f}.html')
