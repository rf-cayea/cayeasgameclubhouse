#!/usr/bin/env python3
"""Release approved artwork/installers. Credentials are accepted only over hidden stdin."""
import concurrent.futures,json,sys,termios,urllib.request,urllib.error,hashlib
from pathlib import Path
root=Path(__file__).resolve().parent.parent
print('Ready for asset release JSON on stdin (input is hidden).',flush=True)
old=None
if sys.stdin.isatty():
 old=termios.tcgetattr(sys.stdin.fileno());new=termios.tcgetattr(sys.stdin.fileno());new[3]&=~termios.ECHO;termios.tcsetattr(sys.stdin.fileno(),termios.TCSADRAIN,new)
try:config=json.loads(sys.stdin.readline())
finally:
 if old:termios.tcsetattr(sys.stdin.fileno(),termios.TCSADRAIN,old)
origin=config['origin'].rstrip('/')
if origin!='https://cayeasgameclubhouse.site':raise SystemExit('Unexpected release origin.')
headers={'OAI-Sites-Authorization':'Bearer '+config['site_token'],'X-Clubhouse-Upload-Token':config['upload_token']}
manifest=json.loads((root/'src/lib/media-manifest.json').read_text())
def upload(pair):
 key,item=pair;payload=(root/item['path']).read_bytes()
 if len(payload)!=item['bytes'] or hashlib.sha256(payload).hexdigest()!=item['sha256']:raise RuntimeError('Local release checksum mismatch: '+key)
 request=urllib.request.Request(origin+'/api/owner/assets/'+key,data=payload,method='PUT',headers={**headers,'Content-Type':item['type']})
 with urllib.request.urlopen(request,timeout=90)as response:result=json.load(response)
 if not result.get('ok')or result.get('sha256')!=item['sha256']:raise RuntimeError('Release response mismatch: '+key)
 return {'key':key,'bytes':item['bytes']}
if config.get('prefix'):manifest={key:item for key,item in manifest.items() if key.startswith(config['prefix'])}
with concurrent.futures.ThreadPoolExecutor(max_workers=4)as pool:uploaded=list(pool.map(upload,manifest.items()))
checks=[]
for key,item in manifest.items():
 if not key.startswith('downloads/'):continue
 with urllib.request.urlopen(urllib.request.Request(origin+'/'+key,headers=headers),timeout=60)as response:
  data=response.read();valid=hashlib.sha256(data).hexdigest()==item['sha256']
  checks.append({'filename':key.split('/')[-1],'download_checksum_verified':valid,'content_type':response.headers.get('Content-Type')})
  if not valid:raise RuntimeError('Deployed download checksum mismatch.')
with urllib.request.urlopen(urllib.request.Request(origin+'/api/backend/health',headers=headers),timeout=60)as response:health=json.load(response)
print(json.dumps({'uploaded':len(uploaded),'total_bytes':sum(i['bytes']for i in uploaded),'downloads':checks,'backend':health}),flush=True)
