// 生成 electron-updater 的 latest.yml（指向安装版 exe）
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const version = require('../package.json').version;
const file = `EOSA-KOOK-Bot-Pro-${version}-x64-Setup.exe`;
const p = path.join(__dirname, '..', 'dist', file);
const buf = fs.readFileSync(p);
const sha512 = crypto.createHash('sha512').update(buf).digest('base64');
const yml = [
  `version: ${version}`,
  'files:',
  `  - url: ${file}`,
  `    sha512: ${sha512}`,
  `    size: ${buf.length}`,
  `path: ${file}`,
  `sha512: ${sha512}`,
  `releaseDate: '${new Date().toISOString()}'`,
  '',
].join('\n');
fs.writeFileSync(path.join(__dirname, '..', 'dist', 'latest.yml'), yml);
console.log(yml);
