#!/bin/bash
# makes dist/omochi-setup.exe on Linux (electron-builder's own installer needs Wine, this one does not)
set -e
cd "$(dirname "$0")"
rm -rf dist
# the ears are different for every system: npm brings only those of this one
[ -d node_modules/sherpa-onnx-win-x64 ] || ( cd "$(mktemp -d)"; npm pack sherpa-onnx-win-x64@2.0.4 >/dev/null 2>&1; tar xzf *.tgz; mv package "$OLDPWD/node_modules/sherpa-onnx-win-x64" )
npx electron-builder --win dir --x64 --publish never "$@" >eb.log 2>&1 || { tail -20 eb.log; exit 1; }
rm -f eb.log
( cd dist/win-unpacked
  find . -type f | sed 's|^\./||;s|/|\\|g;s|.*|  Delete "$INSTDIR\\&"|'
  find . -mindepth 1 -type d | sort -r | sed 's|^\./||;s|/|\\|g;s|.*|  RMDir "$INSTDIR\\&"|' ) > dist/files.nsh
N=$(command -v makensis || find ~/.cache/electron-builder -name makensis -type f | grep linux | head -1)
[ -x "$(command -v makensis)" ] || export NSISDIR=$(find ~/.cache/electron-builder -type d -name Stubs | head -1 | xargs dirname)
VER=${VER:-$(node -p "require('./package.json').version")}
"$N" -V2 -INPUTCHARSET UTF8 -DVER=$VER setup.nsi
ls -la dist/omochi-setup.exe
node -e "
const fs=require('fs'),f='dist/omochi-setup.exe',b=fs.readFileSync(f),h=require('crypto').createHash('sha512').update(b).digest('base64');
fs.writeFileSync('dist/latest.yml','version: $VER\nfiles:\n  - url: omochi-setup.exe\n    sha512: '+h+'\n    size: '+b.length+'\npath: omochi-setup.exe\nsha512: '+h+'\nreleaseDate: \''+new Date().toISOString()+'\'\n')"
