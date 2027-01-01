#!/usr/bin/env bash
# Linux 交叉打包 Windows exe（安装版+便携版）+ latest.yml 更新清单
# 前置：node/npm、makensis（apt install nsis）。Windows 上请用 npm run dist:win。
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
npm run check
npx electron-builder --win --dir --publish never
mkdir -p dist/win-unpacked/resources
cat > dist/win-unpacked/resources/app-update.yml <<'YML'
provider: github
owner: OwenTydon
repo: eosawiki-kkbotpro-desktop
releaseType: release
updaterCacheDirName: eosawiki-kkbotpro-desktop-updater
YML
test -f dist/win-unpacked/resources/app-update.yml
rm -f "dist/EOSA-KOOK-Bot-Pro-${VERSION}-x64-Setup.exe" "dist/EOSA-KOOK-Bot-Pro-${VERSION}-x64-Portable.exe" dist/latest.yml
makensis -DVERSION="${VERSION}" -DPAYLOAD="$PWD/dist/win-unpacked" -DOUTFILE="$PWD/dist/EOSA-KOOK-Bot-Pro-${VERSION}-x64-Setup.exe" build/nsis/installer.nsi
makensis -DVERSION="${VERSION}" -DPAYLOAD="$PWD/dist/win-unpacked" -DOUTFILE="$PWD/dist/EOSA-KOOK-Bot-Pro-${VERSION}-x64-Portable.exe" build/nsis/portable.nsi
node scripts/make-latest-yml.js
ls -lh dist/*.exe dist/latest.yml
cat dist/latest.yml
