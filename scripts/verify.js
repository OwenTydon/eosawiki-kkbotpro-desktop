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
// 防回归：简报翻牌 tick 类不得被主页刻度条 .tick 样式压扁；右边说明不得截断
if(/(^|\n)\.tick\{/.test(html)){console.error('bare .tick conflicts with flip tick');process.exit(1)}
if(!html.includes('.ticks .tick{')){console.error('ticks scope missing');process.exit(1)}
if(!html.includes('flex:1 1 230px;min-width:0')){console.error('brief note wrap fix missing');process.exit(1)}
console.log('verify brief flip/wrap ok');

// 防回归：不得带示例/演示数据；更新源必须内置公开只读
const banned=['示例申请人','示例角色','预览数据','v0.2.0','Kevin Jones','Jack Talia','Ande Smith','Kree Freeman','42ms'];
const hit=banned.filter(k=>html.includes(k));
if(hit.length){console.error('demo data present',hit);process.exit(1)}
const main=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
if(!main.includes("setFeedURL")||!main.includes("eosawiki-kkbotpro-desktop")){console.error('update feed missing');process.exit(1)}
console.log('verify no-demo + update feed ok');

const motions=['badgeFloat','blink','blip','bob','dashFlow','eqb','feedIn','feedPing','feedPingB','flipIn','iconPop','nodeSquash','numDown','numShake','numUp','onesFlip','packetBack','packetGo','pageIn','pageInBack','ping','ping2','pop','popOut','recIn','recLoop','rippleGo','rise','rollIn','rollOut','rot','rowIn','sheen','sweep','tickWave'];
for(const m of motions){ if(!html.includes('@keyframes '+m)) throw new Error('missing motion '+m); }
console.log('verify motion list ok', motions.length);

// 防回归：令牌先验证后保存、错误显示在连接框内、Talk频道对象不被字符串覆盖
const client=fs.readFileSync(path.join(root,'src/kook-client.js'),'utf8');
if(!client.includes('validateAndSetToken')||!client.includes('normalizeToken')){console.error('token validate missing');process.exit(1)}
if(!adapter.includes('kkTokenErr')||!adapter.includes('验证令牌中')){console.error('token error UI missing');process.exit(1)}
if(html.includes('talkChannel=d.talk?d.talk.channelId')){console.error('talkChannel corrupted to string');process.exit(1)}
console.log('verify token connect ok');

if(!html.includes('taskPauseSw')||!html.includes('已暂停')||!html.includes('!t.paused')){console.error('brief pause missing');process.exit(1)}
console.log('verify brief pause ok');

if(!html.includes('rec-sticky-group')||html.includes('.rec-card{position:sticky')){console.error('rec sticky group missing');process.exit(1)}
console.log('verify rec sticky group ok');

// 防回归：更新说明分段渲染 + 静默原路径更新不弹 Setup
if(!html.includes('id="upd-polish"')||!html.includes('rn-sec')||!html.includes('rn-li')||!html.includes('updPop')){console.error('update notes polish missing');process.exit(1)}
if(!adapter.includes('renderNotes')||adapter.includes("notes.textContent = String(data.notes)")){console.error('update notes renderer missing');process.exit(1)}
if(!main.includes('quitAndInstall(true, true)')){console.error('silent install missing');process.exit(1)}
console.log('verify update notes segmented + silent install ok');

// 防回归：talkGuild 必须先声明再赋值
if(!html.includes('var talkGuild=""')){console.error('talkGuild declared missing');process.exit(1)}
console.log('verify talkGuild declared ok');

// 防回归：令牌卡可缩小到顶栏提醒按钮，展开/缩小动效与按钮动效齐全
if(!adapter.includes('kkTokenMin')||!adapter.includes('kkTokenRemind')||!adapter.includes('kk-minimizing')||!adapter.includes('kkTokenExpand')){console.error('token minimize missing');process.exit(1)}
console.log('verify token minimize ok');

// 防回归：齿轮设置+加密保险箱+密钥默认隐藏切换+tx链接用户名明文
const client2=client;
if(!html.includes('id="settingsBtn"')||!adapter.includes('kkSetPanel')||!adapter.includes('data-eye')||!client2.includes('saveSettings')||!client2.includes('secrets.bin')){console.error('settings gear/vault missing');process.exit(1)}
if(!adapter.includes("kkSetTxUrl').value = s.txUrl")||!adapter.includes('type="password"')){console.error('settings visibility missing');process.exit(1)}
console.log('verify settings gear ok');

// 防回归 v0.1.5：说明进更新清单 + 单行兜底拆分 + 安装包认 --updated 自静默
const mk=fs.readFileSync(path.join(root,'scripts/make-latest-yml.js'),'utf8');
const nsi=fs.readFileSync(path.join(root,'build/nsis/installer.nsi'),'utf8');
if(!mk.includes('releaseNotes: |-')||!mk.includes('RELEASE-v')){console.error('releaseNotes in latest.yml missing');process.exit(1)}
if(!adapter.includes('先解实体再剥标签')||!adapter.includes('单行纯文本兜底')){console.error('notes unescape/split missing');process.exit(1)}
if(!nsi.includes('"--updated"')||!nsi.includes('SetSilent silent')||!nsi.includes('Function .onInit')){console.error('installer self-silent missing');process.exit(1)}
console.log('verify v0.1.5 notes+silent ok');

// 防回归：guildById/sendGuild 未声明 + 令牌弹窗居中不用 translateX
if(html.includes('guildById')){console.error('guildById undefined');process.exit(1)}
if(!html.includes('var sendGuild="",sendChannel=""')){console.error('sendGuild declared missing');process.exit(1)}
if(!adapter.includes('left:0;right:0;margin-inline:auto')||adapter.includes('translateX(-50%) translateY')){console.error('token bar centering missing');process.exit(1)}
console.log('verify guildById + token bar center ok');

// 防回归 v0.1.6：renderLive 外层先声明，子作用域赋值，applyReal 调用不抛未定义
if(!html.includes('var renderLive=null;')||!html.includes('renderLive=function(){')){console.error('renderLive scope fix missing');process.exit(1)}
if(html.includes('function renderLive(){')){console.error('renderLive nested-only definition back');process.exit(1)}
console.log('verify renderLive scope ok');

// 防回归 v0.1.7：连接成功后所有功能不得再无条件报尚未连接；真实接口全接通
if(!html.includes('var kkConnected=false')||!html.includes('kkConnected=true')){console.error('kkConnected truth missing');process.exit(1)}
for(const bad of ['$("#bcSendNow").addEventListener("click",function(){toast(','$("#syncNow").addEventListener("click",function(){toast(','$("#botStatusBtn").addEventListener("click",function(){renderSync();toast("尚未连接']){
  if(html.includes(bad)){console.error('unconditional not-connected toast back',bad);process.exit(1)}}
for(const h of ["hook('bcSendNow'","hook('briefSave'","hook('syncNow'","hook('scanNow'","hook('onlineNow'","__kkTxTest",'kk-talk-change']){
  if(!adapter.includes(h)){console.error('real hook missing',h);process.exit(1)}}
if(!adapter.includes('window.__kkAction')){console.error('action gate missing');process.exit(1)}
console.log('verify v0.1.7 connected functions ok');

// 防回归：新版自动弹窗动效 vs 已是最新不弹窗轻提示
if(!html.includes('#updMask.on .modal{animation:updPop')||!html.includes('updIcRing')||!html.includes('kk-latest-flash')){console.error('update popup motion missing');process.exit(1)}
if(html.includes('inset 0 1px 0 rgba(255,255,255,.09);animation:updPop')){console.error('updPop must only play on open');process.exit(1)}
if(!adapter.includes('openUpdPopup(true)')||!adapter.includes('lastPoppedVersion')||!adapter.includes('popupEnabled')){console.error('auto popup wiring missing');process.exit(1)}
console.log('verify update popup vs latest ok');

// 防回归 v0.1.8：全局刷新不覆盖已选/已填写；播报选择本地持久化
for(const k of ['kkEdit={send:false,brief:false,wl:false,bc:false,talk:false,alert:false}','kkPending','kkPreserveFocus','kkBcCfgV1','bcMarkEdit','bcKeepLocal','syncTaskUI(true)','if(!zoneEditing)renderZones()','wlPublishObj','alertSel']){
  if(!html.includes(k)){console.error('refresh-preserve missing',k);process.exit(1)}}
if(html.includes('bcCfg.guildId=bc.guildId||"";bcCfg.channelId=bc.channelId||""')){console.error('bc unconditional overwrite back');process.exit(1)}
if(html.includes('dailyStats:true}}')){console.error('dailyStats hardcoded back');process.exit(1)}
if(!adapter.includes('settingsDirty')){console.error('settings dirty preserve missing');process.exit(1)}
console.log('verify v0.1.8 refresh preserve ok');

// 防回归 v0.1.8：桌面只传指令、服务器发送，桌面无直发目标频道接口
if(adapter.includes('kookSend')||main.includes('kook:send')||client.includes('async send(')){console.error('desktop direct send back');process.exit(1)}
for(const k of ['FER_PANEL_CMD_V1','publishCommand','sendCmd','send_message','send_status_card','send_briefing_now']){
  if(!(adapter+main+client).includes(k)){console.error('panel cmd missing',k);process.exit(1)}}
console.log('verify v0.1.8 desktop command-only ok');

// 防回归 v0.1.9：发送记录本地生成落盘、回传更新、失败写原因、刷新不覆盖、重启保留；下发成功清草稿
for(const k of ['kkCmdRecordsV1','kkCmdAdd','kkCmdApplyEvents','kkCmdFail','addCmdRecord','failCmdRecord','clearSendDraft','已下发，等待服务器发送','服务器已发送']){
  if(!html.includes(k)){console.error('cmd record missing',k);process.exit(1)}}
for(const k of ["kind: 'send'","kind: 'status'","kind: 'brief'",'clearSendDraft()']){
  if(!adapter.includes(k)){console.error('cmd record hook missing',k);process.exit(1)}}
if(!html.includes('renderPreview,renderSendRecords,renderBriefRecords')){console.error('records refresh rerender missing');process.exit(1)}
console.log('verify v0.1.9 cmd records + clear draft ok');
if(html.includes('#briefPreview .embed')||!html.includes('querySelector(".brief-prev")')){console.error('brief preview selector broken');process.exit(1)}
console.log('verify brief preview text source ok');

// 防回归 v0.1.9：凭据只填一次共用存储，另一边只显示已连接/未连接，状态以真实返回为准
for(const k of ['kkCred={token','setCredStatus','renderCredStatus','已在设置中共用同一份凭据','txGoSettings','__kkSaveBridge']){
  if(!html.includes(k)){console.error('cred unify missing',k);process.exit(1)}}
for(const k of ['syncCred','paintCredSections','kk-cred-edit','__kkSaveBridge']){
  if(!adapter.includes(k)){console.error('cred unify adapter missing',k);process.exit(1)}}
if(!client.includes('txOk')||!client.includes('v.txMsg')){console.error('tx status persist missing');process.exit(1)}
console.log('verify v0.1.9 credential unify ok');

// 防回归 v0.1.9：审核记录全中文，字段缺失显示状态未知，界面不露 undefined/null/NaN
for(const k of ['hist:',"历史记录","状态未知","stTag[r.st]||stTag.unknown",'st:stMap[r.status]||"unknown"','时间未知']){
  if(!html.includes(k)){console.error('wl chinese status missing',k);process.exit(1)}}
if(html.includes('stTag[r.st]+"</div>"')||html.includes('status:r.status==="passed"')){console.error('wl undefined mapping back');process.exit(1)}
console.log('verify v0.1.9 wl chinese status ok');
if(html.includes('id="taskPauseBtn"')||!html.includes('class="switch" id="taskPauseSw"')){console.error('pause switch missing');process.exit(1)}
console.log('verify pause switch ok');
for(const k of ['ensureTaskIds','copy.id="task-"','id:"task-"']){
  if(!html.includes(k)){console.error('task stable id missing',k);process.exit(1)}}
console.log('verify per-task schedule id ok');
for(const k of ['character_name||p.role_name','fivemName:p.name','job_label||p.job','grade_name||p.rank','onduty!=null']){
  if(!html.includes(k)){console.error('character name priority missing',k);process.exit(1)}}
if(html.includes('name:p.name||p.role_name')){console.error('fivem name priority back');process.exit(1)}
console.log('verify character name priority ok');
for(const k of ['dailyStats:bcCfg.dailyStats','每天 00:00 把前日累计降序发到在线监测频道','昨日无玩家进服']){
  if(!html.includes(k)){console.error('daily stats switch missing',k);process.exit(1)}}
console.log('verify daily stats switch publish ok');
for(const k of ['kkLoginFreeze','Date.now()-p.loginAt','fmtClock(p.loginAt)','login_time?p.login_time*1000']){
  if(!html.includes(k)){console.error('login time fixed missing',k);process.exit(1)}}
if(html.includes('fmtClock(Date.now()-p.loginMin*60000)')){console.error('login time drifting back');process.exit(1)}
console.log('verify login time fixed ok');

if((client.match(/async uploadImage/g)||[]).length!==1||(main.match(/kook:uploadImage/g)||[]).length!==1){console.error('uploadImage duplicate');process.exit(1)}
console.log('verify uploadImage single ok');

// 防回归 v0.1.10：硬基线持久化+下发+同步过滤，旧审核记录不复现
for(const k of ['kkWlBaselineV1','wlBaselinePersist','wlAfterBaseline','baselineAt:wlBaseline','filter(function(r){return wlAfterBaseline(r.at?r.at*1000:0)})','remoteWl.baselineAt']){
  if(!html.includes(k)){console.error('wl baseline persist missing',k);process.exit(1)}}
if(html.includes('var curFilter="all",wlBaseline=null')){console.error('wl baseline memory-only back');process.exit(1)}
console.log('verify v0.1.10 wl baseline persist ok');

// 防回归 v0.1.10：配置下发瘦身，图片只带地址、记录不进配置、防超长40000
for(const k of ['slimTask','slimZones','mapUrl:/^https?:']){
  if(!html.includes(k)){console.error('publish slim missing',k);process.exit(1)}}
for(const k of ['stripBigData','配置下发内容仍过长','35000']){
  if(!adapter.includes(k)){console.error('publish strip missing',k);process.exit(1)}}
console.log('verify v0.1.10 publish slim ok');

// 防回归 v0.1.11：规划图识别超时/进度/备用路径/按任务隔离/失败重试
for(const k of ['pendingByTask','recogByTask','kkWithTimeout','识别组件加载','cdn.jsdelivr.net/npm/tesseract.js@5','重新识别这张图','已阻止串到当前任务','旧分区暂保留','createWorker']){
  if(!html.includes(k)){console.error('map recog fix missing',k);process.exit(1)}}
if(html.includes('Tesseract.recognize(kkOcrVariant')){console.error('ocr without timeout back');process.exit(1)}
console.log('verify v0.1.11 map recognition timeout/isolation ok');

// 防回归 v0.1.11：分区编辑卡区名完整换行、南北开关与删除各一行对齐
for(const k of ['zone-grid-edit','zone-edit','pz-name','pz-part','pz-del','data-pz-part-btn','minmax(220px,1fr)']){
  if(!html.includes(k)){console.error('zone edit card layout missing',k);process.exit(1)}}
console.log('verify v0.1.11 zone edit card layout ok');

// 防回归 v0.1.11：图例编码通用化，数字/字母数字/组合原样识别，不写死词库
for(const k of ['kkParseLegendZones','编码不限字母/数字/组合','可能没认全','手动补']){
  if(!html.includes(k)){console.error('generic zone codes missing',k);process.exit(1)}}
console.log('verify v0.1.11 generic zone codes ok');

// 防回归 v0.1.12：区名优先中文滤英文乱码，认不准待手动填写不填入
for(const k of ['kkCleanZoneName','待手动填写','manualName','英文乱码已滤掉不填入','还有区域待手动填写区名']){
  if(!html.includes(k)){console.error('zone name garble filter missing',k);process.exit(1)}}
console.log('verify v0.1.12 zone name garble filter ok');

// 防回归 v0.1.12：编辑输入框无滚动条无缩放图标挡字，地区名完整不压缩
for(const k of ['resize:none;overflow:hidden;scrollbar-width:none','.pz-name::-webkit-scrollbar{display:none','minmax(220px,1fr)','min-height:72px']){
  if(!html.includes(k)){console.error('zone name input layout missing',k);process.exit(1)}}
if(html.includes('.zone-edit .pz-name{width:100%;box-sizing:border-box;resize:vertical')){console.error('pz-name resize handle back');process.exit(1)}
console.log('verify v0.1.12 zone name input no-scrollbar ok');

// 防回归 v0.1.12：北部南部小号双选，高度收窄
for(const k of ['.pz-part button{width:100%;height:30px;padding:3px 0','font-size:13px;font-weight:700;line-height:1.2']){
  if(!html.includes(k)){console.error('pz-part small button missing',k);process.exit(1)}}
console.log('verify v0.1.12 pz-part small ok');
