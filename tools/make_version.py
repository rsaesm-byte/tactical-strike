"""Gera version.json (versão + lista de arquivos do jogo) a partir de src/core/updater.js.
Rodar antes de cada publicação: python3 tools/make_version.py"""
import os, re, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ver = re.search(r"VERSION = '([\d.]+)'", open(os.path.join(ROOT, 'src/core/updater.js')).read()).group(1)
files = ['style.css']
for base in ['src', 'vendor']:
    for d, _, fs in os.walk(os.path.join(ROOT, base)):
        files += [os.path.relpath(os.path.join(d, f), ROOT) for f in fs if f.endswith('.js')]
json.dump({'version': ver, 'files': sorted(files)}, open(os.path.join(ROOT, 'version.json'), 'w'), indent=1)
print(ver, len(files), 'arquivos')
