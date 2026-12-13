#!/usr/bin/env python3
"""Builds dist/index.html (and ./index.html) from src/. Run: python3 build.py"""
import json, os
R = os.path.dirname(os.path.abspath(__file__))
rd = lambda f: open(os.path.join(R, 'src', f), encoding='utf-8', newline='').read()
JS = ['core.js', 'ui1.js', 'ui2.js', 'ui3.js', 'ui5.js', 'ui6.js', 'ui4.js']
sample = rd('sample.json').replace('</', '<\\/')
out = (rd('_head.html') + '\n' + rd('part1.html') + '\n' + rd('part2.html')
       + '<script type="application/json" id="sampleData">' + sample + '</script>\n'
       + '<script src="https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js"></script>\n<script>\n'
       + ''.join(rd(f) for f in JS) + '</script>\n\n</body></html>')
open(os.path.join(R, 'index.html'), 'w', encoding='utf-8', newline='').write(out)
print('wrote index.html', len(out))
