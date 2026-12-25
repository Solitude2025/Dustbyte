import base64, hashlib, json, re, zipfile
from pathlib import Path
from html.parser import HTMLParser

root = Path(__file__).resolve().parent.parent
page = (root / 'index.html').read_text(encoding='utf-8')
class Audit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls, self.css, self.scripts = [], '', 0
        self.styling = False
    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            self.scripts += 1
        self.styling = tag == 'style'
        for key, url in attrs:
            if key in ('href','src','poster','srcset'):
                self.urls.append(url)
    def handle_endtag(self, tag):
        self.styling = False
    def handle_data(self, data):
        if self.styling:
            self.css += data
audit = Audit()
audit.feed(page)
audit.close()
assert audit.scripts == 1 and 'window.dev=' not in page and '尘境突袭' in page
assert '@import' not in audit.css
urls = audit.urls + [v.strip('\'" ') for v in re.findall(r'url\(([^)]*)\)',audit.css)]
assert len(urls) == 4 and all(u.startswith('data:') for u in urls), [v[:60] for v in urls]
for u in urls:
    if 'base64,' in u:
        blob = base64.b64decode(u.split('base64,')[1], validate=True)
        if 'image/png' in u[:18]:
            assert blob == (root / 'src/regions.png').read_bytes()
        else:
            assert blob[:4] == b'wOF2'
print('Release HTML checked, embedded assets', [u.split(',')[0] for u in urls])
json.loads((root / 'Dustbyte-Outpost.json').read_text(encoding='utf-8'))
assert json.loads((root/'Dustbyte-Boss.json').read_text(encoding='utf-8'))['wave']['rebuild']
play = ['Dustbyte.exe','Dustbyte-Boss.json','index.html','README.md','Dustbyte-Outpost.json','WebView2-LICENSE.txt','WebView2-NOTICE.txt']
binary=(root/'Dustbyte.exe').read_bytes()
assert binary.startswith(b'MZ')
for asset in ('index.html','WebView2-LICENSE.txt','WebView2-NOTICE.txt'):
    assert (root/asset).read_bytes() in binary, asset
source = play + ['Dustbyte-Rebuild.json','.gitignore','package.json','package-lock.json'] + sorted(p.relative_to(root).as_posix() for f in ['src','tools','tests'] for p in (root/f).rglob('*') if p.is_file())
for name, entries in [('Dustbyte.zip',play),('Dustbyte-source.zip',source)]:
    assert len(entries) == len(set(entries))
    dest = root / name
    with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for e in entries:
            entry = zipfile.ZipInfo(e)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry,(root/e).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    with zipfile.ZipFile(dest) as archive:
        assert archive.namelist() == entries and archive.testzip() is None
        for e in entries:
            assert archive.read(e) == (root/e).read_bytes()
        assert all(not e.startswith(('check/','node_modules/','/','..')) for e in entries)
    print('Verified',name,len(entries),'entries',dest.stat().st_size,'bytes',hashlib.sha256(dest.read_bytes()).hexdigest())

