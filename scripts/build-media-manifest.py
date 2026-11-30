from pathlib import Path
import hashlib,json,mimetypes
root=Path(__file__).resolve().parent.parent
manifest=root/'src/lib/media-manifest.json'
# Keep release entries when ignored native build outputs are not on this checkout.
entries=json.loads(manifest.read_text()) if manifest.exists() else {}
artwork=list((root/'public/card-art').glob('*.webp'))+list((root/'public/branding').glob('*.webp'))+list((root/'public/rummy-art').glob('*.webp'))
for p in artwork:
 key='hd/'+str(p.relative_to(root/'public'))
 entries[key]={'path':str(p.relative_to(root)),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'type':'image/webp'}
for p in sorted((root/'public/sharing').glob('*.jpg')):
 key='sharing/'+p.name
 entries[key]={'path':str(p.relative_to(root)),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'type':'image/jpeg'}
for p in sorted((root/'native/out').glob('*')):
 if p.suffix not in ['.exe','.deb']:continue
 key='downloads/'+p.name
 entries[key]={'path':str(p.relative_to(root)),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'type':'application/vnd.microsoft.portable-executable' if p.suffix=='.exe' else 'application/vnd.debian.binary-package'}
(root/'src/lib/media-manifest.json').write_text(json.dumps(entries,indent=2)+'\n')
print(f'Media manifest: {len(entries)} originals and installers; {sum(e["bytes"] for e in entries.values()):,} bytes')
