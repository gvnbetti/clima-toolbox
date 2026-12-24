#!/usr/bin/env python3
"""Stamps every local script and style sheet in the pages with its content (?v=...), so that a browser never mixes old and new files.
Run last, after any change: python3 shared/stamp.py  (--check: only report)"""
import glob, hashlib, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pages = [p for pat in ('*.html', '*/index.html', 'room/build/index.html', 'room/src/shell.html', 'methods/*.html', 'validation/*.html', 'docs/*.html') for p in glob.glob(os.path.join(R, pat))]
n, bad = 0, []
for p in sorted(set(pages)):
    s = open(p, encoding='utf-8').read(); base = os.path.join(R, 'room/build') if p.endswith('room/src/shell.html') else os.path.dirname(p)
    def f(m):
        path = os.path.normpath(os.path.join(base, m[2]))
        if not os.path.exists(path): bad.append((os.path.relpath(p, R), m[2])); return m[0]
        return f'{m[1]}{m[2]}?v={hashlib.sha1(open(path, "rb").read()).hexdigest()[:8]}{m[4]}'
    t = re.sub(r'(<(?:script|link)\b[^>]*?(?:src|href)=")((?!https?:|//|data:)[^"?]+\.(?:js|css))(\?v=[^"]*)?(")', f, s)
    if t != s:
        n += 1
        if '--check' not in sys.argv: open(p, 'w', encoding='utf-8').write(t)
print(f'{n} pages', 'to stamp' if '--check' in sys.argv else 'stamped', '; missing:', bad or 'none')
sys.exit(1 if bad or ('--check' in sys.argv and n) else 0)
