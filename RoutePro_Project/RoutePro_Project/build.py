from pathlib import Path
import re
ROOT=Path(__file__).resolve().parent
T=(ROOT/'index.template.html').read_text(encoding='utf-8')
css=(ROOT/'src/styles/routepro.css').read_text(encoding='utf-8')
jsdir=ROOT/'src/js'
js='\n\n'.join(f"/* ===== MODULE: {p.name} ===== */\n"+p.read_text(encoding='utf-8') for p in sorted(jsdir.glob('*.js')))
T=T.replace('<!-- ROUTEPRO_STYLES -->','<style>\n'+css+'\n</style>')
T=T.replace('<!-- ROUTEPRO_APP_SCRIPT -->','<script>\n'+js+'\n</script>')
if '<!-- ROUTEPRO_' in T: raise SystemExit('Template marker not resolved')
(ROOT/'dist').mkdir(exist_ok=True)
(ROOT/'dist/RoutePro.html').write_text(T,encoding='utf-8')
print('Build selesai: dist/RoutePro.html')
