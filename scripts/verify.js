const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'renderer/index.html'), 'utf8');
const must = ['面板实时刷新','与服务器对接','发送中心','每日简报','白名单','在线玩家','Talk','检查更新','审核记录','点击查看规划图'];
const missing = must.filter(k => !html.includes(k));
if (missing.length) { console.error('missing UI markers:', missing); process.exit(1); }
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (pkg.build.publish[0].repo !== 'eosawiki-kkbotpro-desktop') process.exit(1);
const all = ['src/main.js','src/preload.js','renderer/desktop-adapter.js'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
if (/fer_bridge_|bot[_-]?token\s*[:=]\s*['"][^'"]+|txadmin.*password\s*[:=]\s*['"][^'"]+/i.test(all)) { console.error('secret-like hardcode'); process.exit(1); }
console.log('verify ok: UI markers', must.length, 'html bytes', Buffer.byteLength(html));
// 自检扩展：关键动效/控件标记与适配层防回归
const extra=['flip-card','ones','recLoop','num-wrap','keyBox','mapViewBtn','talkBtn','updMask','liveRateNow'];
const miss2=extra.filter(k=>!html.includes(k)); if(miss2.length){console.error('missing extra',miss2);process.exit(1)}
const adapter=fs.readFileSync(path.join(root,'renderer/desktop-adapter.js'),'utf8');
if(adapter.includes("copyText(t.textContent")){console.error('key copy must not copy masked text');process.exit(1)}
if(!adapter.includes('downloadUpdate')||!adapter.includes('installUpdate')){console.error('update wiring missing');process.exit(1)}
console.log('verify extra ok',extra.length);
