#!/bin/sh
set -eu
project_dir=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$project_dir"
: "${CLUBHOUSE_NATIVE_TOOLCHAIN:?Set CLUBHOUSE_NATIVE_TOOLCHAIN to the extracted Debian compiler/tool directory}"
mkdir -p native/build native/out public/downloads
python3 - <<'PY'
from PIL import Image
im=Image.open('public/branding/icon-512.png').convert('RGBA')
im.save('native/build/clubhouse.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
PY
cat > native/build/launcher.rc <<'RC'
1 ICON "clubhouse.ico"
1 VERSIONINFO
 FILEVERSION 0,2,0,0
 PRODUCTVERSION 0,2,0,0
 FILETYPE 1
 BEGIN
 BLOCK "StringFileInfo" BEGIN BLOCK "040904b0" BEGIN
 VALUE "CompanyName", "Cayea Digital"
 VALUE "FileDescription", "Cayea's Game Clubhouse online desktop client"
 VALUE "FileVersion", "0.2.0"
 VALUE "ProductName", "Cayea's Game Clubhouse"
 END END
 BLOCK "VarFileInfo" BEGIN VALUE "Translation", 0x409, 1200 END
 END
RC
compiler_dir="$CLUBHOUSE_NATIVE_TOOLCHAIN/usr/bin"
export PATH="$compiler_dir:$PATH"
gcc_internal="$CLUBHOUSE_NATIVE_TOOLCHAIN/usr/lib/gcc/x86_64-w64-mingw32/14-posix"
(cd native/build && "$compiler_dir/x86_64-w64-mingw32-windres" launcher.rc -O coff -o launcher-res.o)
"$compiler_dir/x86_64-w64-mingw32-gcc-posix" -B"$gcc_internal/" -Os -s -static -municode -mwindows native/windows/launcher.c native/build/launcher-res.o -o native/build/CayeasGameClubhouse.exe -lshell32 -ladvapi32
(cd native/windows && NSISDIR="$CLUBHOUSE_NATIVE_TOOLCHAIN/usr/share/nsis" "$compiler_dir/makensis" -V2 installer.nsi)
package_dir=native/build/deb
mkdir -p "$package_dir/DEBIAN" "$package_dir/usr/bin" "$package_dir/usr/share/applications" "$package_dir/usr/share/icons/hicolor/512x512/apps" "$package_dir/usr/share/doc/cayeas-game-clubhouse"
gcc -Os -s -Wall -Wextra native/linux/launcher.c -o "$package_dir/usr/bin/cayeas-game-clubhouse"
cp public/branding/icon-512.png "$package_dir/usr/share/icons/hicolor/512x512/apps/cayeas-game-clubhouse.png"
cp native/README.txt "$package_dir/usr/share/doc/cayeas-game-clubhouse/README"
cat > "$package_dir/DEBIAN/control" <<'CONTROL'
Package: cayeas-game-clubhouse
Version: 0.2.0
Section: games
Priority: optional
Architecture: amd64
Maintainer: Cayea Digital
Depends: libc6 (>= 2.34), xdg-utils
Description: Cayea's Game Clubhouse online desktop client
 Installs a native launcher and desktop integration for the private Clubhouse.
 Requires internet and authorized sign-in; uses installed Edge, Chrome or
 Chromium for an app window, with the default browser as fallback.
CONTROL
cat > "$package_dir/usr/share/applications/cayeas-game-clubhouse.desktop" <<'DESKTOP'
[Desktop Entry]
Version=1.0
Type=Application
Name=Cayea's Game Clubhouse
Comment=Private card, dice, board and puzzle games by Cayea Digital
Exec=cayeas-game-clubhouse
Icon=cayeas-game-clubhouse
Terminal=false
Categories=Game;
StartupNotify=true
DESKTOP
chmod 755 "$package_dir/usr/bin/cayeas-game-clubhouse"
dpkg-deb --root-owner-group --build "$package_dir" native/out/cayeas-game-clubhouse_0.2.0_amd64.deb

python3 - <<'PY'
import hashlib,json
from pathlib import Path
entries=[]
for p in sorted(Path('native/out').iterdir()):
 if p.suffix in ['.exe','.deb']:
  entries.append({'filename':p.name,'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
Path('public/downloads/checksums.json').write_text(json.dumps({'version':'0.2.0','artifacts':entries},indent=2)+'\n')
print(json.dumps(entries))
PY
