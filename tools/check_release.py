#!/usr/bin/env python3
"""Validate and package Weather Cards with Python stdlib only. Does not certify hardware."""
import argparse, hashlib, json, os, re, subprocess, sys, zipfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'apps' / 'wthrcards'

def check(ok, msg):
    if not ok: raise SystemExit('FAIL: ' + msg)

def load(p): return json.loads(p.read_text(encoding='utf-8'))

def validate():
    m=load(APP/'metadata.json')
    v=m['version']
    check(re.fullmatch(r'\d+\.\d{2}',v), 'BangleApps version format')
    check(m['id']=='wthrcards' and m['supports']==['BANGLEJS2'], 'identity/support')
    check(m['dependencies']=={'weather':'app'}, 'runtime dependencies changed')
    log=(APP/'ChangeLog').read_text(encoding='utf-8'); versions=re.findall(r'(?m)^(\d+\.\d+):',log)
    check(versions and versions[-1]==m['version'], 'ChangeLog latest entry')
    seq=[tuple(map(int,x.split('.'))) for x in versions]
    check(all(a<b for a,b in zip(seq,seq[1:])), 'ChangeLog must increase')
    names=[x['name'] for x in m['storage']]; check(len(names)==len(set(names)), 'duplicate storage name')
    check(set(names)=={'wthrcards.app.js','wthrcards.settings.js','wthrcards.img','wthrcards.defaults.json'}, 'storage identity')
    check(m['data']==[{'name':'wthrcards.json'}], 'user data preservation')
    check(m['storage'][0]['url']==f"weather_cards_{v}.js", 'lowercase versioned source name')
    for x in m['storage']:
        name=x['name']; url=x['url']; check(len(name)<=28 and re.fullmatch(r'[A-Za-z0-9._-]+',name), 'invalid storage filename '+name)
        check(Path(url).name==url and (APP/url).is_file(), 'missing/unsafe storage URL '+url)
    for url in [m['icon'],m['readme']]+[s['url'] for s in m['screenshots']]:
        check(Path(url).name==url and (APP/url).is_file(), 'missing asset '+url)
    check(v in (ROOT/'MASTER_PROMPT.md').read_text(encoding='utf-8'), 'master version')
    defaults=load(APP/'wthrcards.defaults.json'); check(defaults['windStrongKmh']<defaults['windVeryStrongKmh'] and defaults['rainCardPercent']<=defaults['rainAlertPercent'],'threshold order')
    # Restrict dependencies to native Storage and the official Weather module.
    src=(APP/m['storage'][0]['url']).read_text(encoding='utf-8')
    check(set(re.findall(r'require\(["\']([^"\']+)["\']\)',src))=={'Storage','weather'}, 'runtime require contract')
    check(not re.search(r'Bangle\.(http|setGPSPower|setBarometerPower|setLCDPower|buzz)\s*\(',src),'unexpected direct network/sensor/wake/vibration')
    check((ROOT/'LICENSE').is_file(), 'license missing')
    print('PASS manifest, single manifest version, ChangeLog, files, defaults and runtime contract')
    return v,m

def run_tests(m):
    env={**os.environ,'TZ':'UTC'}
    for path in [APP/m['storage'][0]['url'],APP/'settings.js',APP/'app-icon.js']:
        subprocess.run(['node','--check',str(path)],check=True,env=env)
    for name in ['regression.js','weather_integration.js']:
        subprocess.run(['node',str(ROOT/'tests'/name)],check=True,env=env)

def pack(v,m):
    out=ROOT/'dist';out.mkdir(exist_ok=True)
    path=out/f"weather_cards_{v}_bangleapps.zip"
    files=sorted(p for p in APP.iterdir() if p.is_file())
    with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for p in files:
            info=zipfile.ZipInfo('apps/wthrcards/'+p.name,date_time=(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,p.read_bytes())
        # Root license accompanies app-only package without installation on watch.
        info=zipfile.ZipInfo('LICENSE',date_time=(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16;z.writestr(info,(ROOT/'LICENSE').read_bytes())
    with zipfile.ZipFile(path) as z:
        check(z.testzip() is None,'ZIP CRC'); check(all(z.read('apps/wthrcards/'+p.name)==p.read_bytes() for p in files),'ZIP content')
    digest=hashlib.sha256(path.read_bytes()).hexdigest();(out/'SHA256SUMS').write_text(f'{digest}  {path.name}\n',encoding='ascii')
    print('PASS package',path.name,digest)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--package',action='store_true');args=ap.parse_args()
    v,m=validate();run_tests(m)
    if args.package:pack(v,m)
if __name__=='__main__':main()
