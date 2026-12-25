"""Reproducible offline executable from the same HTML. Run from a VS x64 build shell."""
import hashlib, re, subprocess, urllib.request, zipfile, json
from pathlib import Path
from PIL import Image, ImageColor
import os, base64
root=Path(__file__).resolve().parent.parent
os.chdir(root)
sdk=Path('check/webview-sdk')
sdk.parent.mkdir(exist_ok=True)
fixture=base64.b64encode(Path('tests/legacy-factory.json').read_bytes()).decode('ascii')
parts=' '.join('L"'+fixture[i:i+2048]+'"' for i in range(0,len(fixture),2048))
Path('check/fixture.h').write_text('#define LEGACY_FIXTURE '+parts+'\n',encoding='ascii')
package=Path('check/webview2.nupkg')
version='1.0.4370.26'
if not package.exists():
    urllib.request.urlretrieve(f'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{version}/microsoft.web.webview2.{version}.nupkg',package)
assert hashlib.sha256(package.read_bytes()).hexdigest()=='1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4'
with zipfile.ZipFile(package) as z:
    for name in z.namelist():
        if name in ['LICENSE.txt','NOTICE.txt','build/native/x64/WebView2LoaderStatic.lib'] or name.startswith('build/native/include/'):
            z.extract(name,sdk)
# Reuse the pixel helmet artwork for Windows file icons.
art=Path('src/icons.js').read_text(encoding='utf-8')
colors=dict(re.findall(r"([A-Za-z]):'(#[a-fA-F0-9]{6})'",art.split('const cache')[0]))
rows=re.findall(r"'([.A-Za-z]{20,})'",art.split('function helmet()')[1].split('function equipment')[0])
ico=Image.new('RGBA',(32,32))
for y,row in enumerate(rows):
    for x,c in enumerate(row):
        if c in colors:ico.putpixel((x+1,y+3),ImageColor.getrgb(colors[c]))
ico.resize((256,256),Image.Resampling.NEAREST).save('check/helmet.ico',sizes=[(i,i) for i in (16,32,48,64,128,256)])
subprocess.run(['rc','/nologo','/fo','check/windows.res','tools/windows.rc'],check=True)
subprocess.run(['cl','/nologo','/EHsc','/MT','/O2','/W3','/utf-8','/std:c++17','/DUNICODE','/D_UNICODE','/ICheck/webview-sdk/build/native/include','/Fo:check/windows.obj','tools/windows.cpp',
    '/link','/SUBSYSTEM:WINDOWS','/OUT:Dustbyte.exe','/DYNAMICBASE','/NXCOMPAT','/OPT:REF','/OPT:ICF','check/windows.res',str(sdk/'build/native/x64/WebView2LoaderStatic.lib'),'user32.lib','shell32.lib','ole32.lib','oleaut32.lib','shlwapi.lib','gdi32.lib','version.lib','advapi32.lib','uuid.lib'],check=True)
assert Path('index.html').read_bytes() in Path('Dustbyte.exe').read_bytes()
print('Bundled HTML byte match verified.')

