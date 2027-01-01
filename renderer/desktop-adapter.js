/* 桌面外壳适配层：界面与预览 1:1，功能逻辑照搬；仅窗口控制、剪贴板、真实更新检查走 Electron。
   真实服务器接口留配置位（config/config.example.json），未配置时保持预览演示数据并明确标注未实测。
   不硬编码机器人 token / txAdmin 密码 / 对接密钥；本地加密保险箱按主人要求先不做。 */
(function () {
  if (!window.kkDesktop) return;
  document.documentElement.dataset.desktop = 'electron';
  const st=document.createElement('style');st.textContent='.titlebar{-webkit-app-region:drag}.titlebar button{-webkit-app-region:no-drag}';document.head.appendChild(st);
  ['updDot','navUpd','sideUpd'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});
  document.querySelectorAll('[data-open-upd]').forEach(b=>{if(b.textContent.includes('v0.2.0'))b.textContent='检查更新'});
  const $ = id => document.getElementById(id);
  const bindId = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); fn(); }, true); };
  bindId('winMin', () => window.kkDesktop.minimize());
  bindId('winMax', () => window.kkDesktop.toggleMaximize());
  bindId('winClose', () => window.kkDesktop.close());

  // 检查更新：拦截预览演示逻辑，改走 GitHub Releases（electron-updater）
  const checkTxt = $('checkTxt');
  const setCheck = t => { if (checkTxt) checkTxt.textContent = t; };
  let updateState = 'idle';
  let manualCheck = false, lastPoppedVersion = '', popupEnabled = true;
  window.kkDesktop.getConfig().then(cfg => { popupEnabled = !cfg || !cfg.updates || cfg.updates.popup !== false; }).catch(() => {});
  function openUpdPopup(isNew) {
    const mask = $('updMask'); if (!mask) return;
    mask.classList.remove('on', 'closing', 'upd-new'); void mask.offsetWidth; // 重启动画，每次弹窗都播入场
    if (isNew) mask.classList.add('upd-new');
    mask.classList.add('on');
  }
  async function doCheck() {
    manualCheck = true;
    setCheck('检查中…');
    try {
      const r = await window.kkDesktop.checkUpdate();
      if (r.state === 'dev') setCheck('开发模式');
      else if (r.state === 'error') { setCheck('检查失败'); const lv=$('latestVer'); if(lv)lv.textContent='检查失败（更新源暂不可达）'; }
      else if (updateState === 'idle') setCheck('检查更新');
      if (r.message) console.info('[update]', r.message);
    } catch (_) { setCheck('检查失败'); }
  }
  const checkBtn = $('checkBtn');
  if (checkBtn) checkBtn.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); doCheck(); }, true);
  document.querySelectorAll('[data-check]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); doCheck(); }, true));
  // 更新弹窗：真实版本/说明填入原弹窗，立即更新走真实下载，下载完走重启安装
  // 更新说明分段渲染：Markdown/纯文本都拆成标题、段落、编号卡片，绝不挤成一团
  function renderNotes(raw) {
    const box = $('updNotes'); if (!box) return;
    box.textContent = '';
    let text = String(raw || '')
      // GitHub Atom feed 的说明是转义过的 HTML：必须先解实体再剥标签，否则换行全丢挤成一团
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/\r\n?/g, '\n')
      .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|ul|ol|blockquote)>/gi, '\n')
      .replace(/<h[1-6][^>]*>/gi, '\n## ').replace(/<li[^>]*>/gi, '\n- ').replace(/<[^>]+>/g, '');
    // 单行纯文本兜底：按 emoji 小节标题/已知标题/文件条目硬拆，绝不挤成一团
    if ((text.match(/\n/g) || []).length < 3) {
      text = text
        .replace(/\s+(?=(?:⚙️|⬆️|🛠️|🎨|📥|✨|🔧|🐛|🚀)\s*[\u4e00-\u9fff])/g, '\n\n## ')
        .replace(/\s+(?=(?:本版更新|本版重点|修复与改进|新功能|改进|修复|下载说明|升级建议|自检与未实测|自检|未实测|首次运行)(?:[：:\s]|$))/g, '\n\n## ')
        .replace(/\s+(?=EOSA-KOOK-Bot-Pro-[\d.]+-x64-(?:Setup|Portable)\.exe[：:])/g, '\n- ')
        .replace(/\s+(?=latest\.yml[：:])/g, '\n- ')
        .replace(/\s+(?=\d+[.、]\s*[\u4e00-\u9fff])/g, '\n');
    }
    const inline = (parent, str) => {
      String(str).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).forEach(part => {
        if (!part) return;
        if (part.startsWith('**') && part.endsWith('**')) { const b = document.createElement('b'); b.textContent = part.slice(2, -2); parent.appendChild(b); }
        else if (part.startsWith('`') && part.endsWith('`')) { const c = document.createElement('code'); c.textContent = part.slice(1, -1); parent.appendChild(c); }
        else parent.appendChild(document.createTextNode(part.replace(/\*\*/g, '')));
      });
    };
    let sec = null, list = null, secIdx = 0;
    const newSec = title => {
      sec = document.createElement('section'); sec.className = 'rn-sec'; sec.style.setProperty('--i', secIdx++);
      if (title) { const h = document.createElement('h3'); h.className = 'rn-h'; inline(h, title); sec.appendChild(h); }
      box.appendChild(sec); list = null;
    };
    const addPara = str => { if (!sec) newSec(''); const p = document.createElement('p'); p.className = 'rn-p'; inline(p, str); sec.appendChild(p); list = null; };
    const addItem = (num, str) => {
      if (!sec) newSec('');
      if (!list) { list = document.createElement('ul'); list.className = 'rn-list'; sec.appendChild(list); }
      const li = document.createElement('li'); li.className = 'rn-li';
      const n = document.createElement('span'); n.className = 'rn-n'; n.textContent = num || '✓'; li.appendChild(n);
      const body = document.createElement('span'); inline(body, str); li.appendChild(body); list.appendChild(li);
    };
    text.split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
      let m;
      if ((m = line.match(/^#{1,6}\s+(.*)$/))) newSec(m[1].replace(/\*\*/g, ''));
      else if ((m = line.match(/^[-*•]\s+(.*)$/))) addItem('', m[1]);
      else if ((m = line.match(/^(\d+)[.、)]\s*(.*)$/))) addItem(m[1], m[2]);
      else if (/^(?:⚙️|⬆️|🛠️|🎨|📥|✨|🔧|🐛|🚀)?\s*(本版更新|本版重点|齿轮设置|一键更新|问题修复|界面调整|修复与改进|新功能|改进|修复|下载说明|升级建议|自检与未实测|自检|未实测)[：:]?$/.test(line)) newSec(line.replace(/[：:]$/, ''));
      else if ((m = line.match(/^(修复与改进|新功能|改进|修复|下载说明|升级建议|自检|未实测)[：:]\s*(.+)$/))) { newSec(m[1]); addPara(m[2]); }
      else addPara(line);
    });
    if (!box.children.length) { const d = document.createElement('div'); d.className = 'rn-empty'; d.textContent = '本版更新说明暂未提供，点「立即更新」即可升级。'; box.appendChild(d); }
    box.scrollTop = 0;
  }

  const updNow = $('updNow');
  if (updNow) updNow.addEventListener('click', async e => {
    e.preventDefault(); e.stopImmediatePropagation();
    if (updateState === 'downloaded') { await window.kkDesktop.installUpdate(); return; }
    updNow.textContent = '后台下载中…'; updNow.disabled = true;
    try { await window.kkDesktop.downloadUpdate(); }
    catch (_) { updNow.textContent = '立即更新'; updNow.disabled = false; setCheck('下载失败'); }
  }, true);
  document.querySelectorAll('[data-open-upd]').forEach(b => b.addEventListener('click', e => {
    if (updateState !== 'available' && updateState !== 'downloaded') { e.preventDefault(); e.stopImmediatePropagation(); doCheck(); }
  }, true));
  window.kkDesktop.onUpdateStatus(data => {
    if (!data) return;
    updateState = data.state;
    if (data.state === 'available') {
      setCheck(`新版 v${data.version}`); const lv=$('latestVer'); if(lv)lv.textContent='v'+data.version+' 可更新'; const lc=$('lastCheck'); if(lc)lc.textContent='刚刚'; const vl=$('updVerLine'); if(vl){vl.textContent='';const pill=document.createElement('span');pill.className='ver-pill';pill.textContent='v'+data.version;vl.appendChild(pill);vl.appendChild(document.createTextNode('已准备好，点「立即更新」后台静默安装，不弹安装窗口。'));}
      ['updDot', 'navUpd', 'sideUpd'].forEach(id => { const el = $(id); if (el) el.style.display = ''; });
      const t = $('updTitle'); if (t) t.textContent = `发现新版本 v${data.version}`;
      renderNotes(data.notes);
      // 有新版才自动弹窗（尊重弹窗开关；同一版本自动只弹一次，手动检查可再弹）
      if (popupEnabled && (manualCheck || lastPoppedVersion !== data.version)) { lastPoppedVersion = data.version; openUpdPopup(true); }
      else if (window.__kkBridge && window.__kkBridge.toast) window.__kkBridge.toast(`发现新版本 v${data.version}，点检查更新查看`);
      manualCheck = false;
    }
    if (data.state === 'latest') {
      // 已是最新绝不弹窗：按钮绿光轻闪区分；只有手动检查才轻提示，自动检查静默
      setCheck('已是最新 ✓'); const lv=$('latestVer'); if(lv)lv.textContent='v'+(data.version||'')+'（已是最新）'; const lc=$('lastCheck'); if(lc)lc.textContent='刚刚';
      ['updDot', 'navUpd', 'sideUpd'].forEach(id => { const el = $(id); if (el) el.style.display = 'none'; });
      const cb = $('checkBtn'); if (cb) { cb.classList.remove('kk-latest-flash'); void cb.offsetWidth; cb.classList.add('kk-latest-flash'); }
      if (manualCheck && window.__kkBridge && window.__kkBridge.toast) window.__kkBridge.toast('已是最新版本 v' + (data.version || ''));
      manualCheck = false;
    }
    if (data.state === 'downloading') {
      setCheck(`下载 ${data.percent || 0}%`);
      const bar = $('dlBar'), txt = $('dlTxt'), wrap = $('dlWrap'), acts = $('updActions');
      if (wrap) wrap.style.display = 'block'; if (acts) acts.style.display = 'none';
      if (bar) bar.style.width = (data.percent || 0) + '%';
      if (txt) txt.textContent = `正在下载更新包… ${data.percent || 0}%`;
    }
    if (data.state === 'downloaded') {
      setCheck('后台安装中…');
      const txt = $('dlTxt'); if (txt) txt.textContent = '下载完成，正在后台静默安装到原路径，不弹安装窗口，装完自动重启…';
      const bar = $('dlBar'); if (bar) bar.style.width = '100%';
      if (updNow) { updNow.textContent = '后台安装中…'; updNow.disabled = true; }
      const acts = $('updActions'); if (acts) acts.style.display = 'none';
      const wrap = $('dlWrap'); if (wrap) wrap.style.display = 'block';
      openUpdPopup(false);
      if (!window.__kkSilentInstalling) { window.__kkSilentInstalling = true; setTimeout(() => window.kkDesktop.installUpdate().catch(() => { window.__kkSilentInstalling = false; }), 600); }
    }
    if (data.state === 'error') setCheck('检查失败');
  });

  // 密钥复制走系统剪贴板：必须复制完整 40 位密钥，不能复制掩码显示文本
  async function copyFullKey() {
    const key = window.__kkBridge && typeof window.__kkBridge.getBridgeKey === 'function' ? window.__kkBridge.getBridgeKey() : '';
    if (!/^[A-Za-z0-9]{40}$/.test(key)) return false;
    await window.kkDesktop.copyText(key);
    const btn = $('keyCopy');
    if (btn) { const old = btn.textContent; btn.textContent = '已复制 ✓'; setTimeout(() => { btn.textContent = old; }, 1800); }
    return true;
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('#keyBox, #keyCopy');
    if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation();
    copyFullKey().catch(() => {});
  }, true);

  // 配置频率应用到主页实时显示（真实值显示，改了自动跟上）
  window.kkDesktop.getConfig().then(cfg => {
    const f = cfg && cfg.frequencies;
    if (f && window.__kkBridge && typeof window.__kkBridge.applyLinkRates === 'function' && f.pullSeconds && f.reportSeconds) {
      window.__kkBridge.applyLinkRates(f.pullSeconds, f.reportSeconds);
    }
  }).catch(() => {});
  window.kkDesktop.version().then(v => {
    const tag = $('verTag'); if (tag && v) tag.textContent = 'v' + v;
    const cur = $('curVer'); if (cur && v) cur.textContent = 'v' + v;
  }).catch(() => {});
})();

// 更新提示项开关落盘到 config（蓝图四开关与真实更新行为一致）
(function(){if(!window.kkDesktop)return;const sw=[...document.querySelectorAll('[data-sw]')];if(sw.length<4)return;
window.kkDesktop.getConfig().then(cfg=>{const u=(cfg&&cfg.updates)||{};[u.autoCheck!==false,u.popup!==false,!!u.silentDownload,u.sidebarDot!==false].forEach((on,i)=>sw[i].classList.toggle('on',on))}).catch(()=>{});
sw.forEach(b=>b.addEventListener('click',()=>setTimeout(async()=>{try{const cfg=await window.kkDesktop.getConfig();cfg.updates={autoCheck:sw[0].classList.contains('on'),popup:sw[1].classList.contains('on'),silentDownload:sw[2].classList.contains('on'),sidebarDot:sw[3].classList.contains('on')};await window.kkDesktop.setConfig(cfg)}catch(_){}},0)));})();

/* ===== 真实连接：KOOK 网关长连接秒级事件 + Talk 同步 ===== */
(function () {
  if (!window.kkDesktop || !window.kkDesktop.kookStatus) return;
  var cfgMsgId = '', talkChannel = '1221692995255066', refreshing = false, pending = false, connected = false;
  function toast(m) { if (window.__kkBridge && window.__kkBridge.toast) window.__kkBridge.toast(m); }
  // 凭据统一同步：齿轮设置与各功能页共用同一份本机加密存储，任一处填写/修改全应用同步；
  // 已连接以真实返回为准（令牌看服务器名单、txAdmin 看登录测试、密钥看服务器返回数据）
  function syncCred(s) {
    if (!s || !window.__kkBridge) return;
    if (s.bridgeKey) window.__kkBridge.setBridgeKey(s.bridgeKey);
    window.__kkBridge.setTx(s.txUrl || '', s.txUser || '', !!s.txOk);
    window.__kkBridge.setCredStatus({
      token: { filled: !!s.hasToken, ok: connected, msg: connected ? '已有服务器名单返回' : (s.hasToken ? '暂无服务器返回' : '尚未填写') },
      tx: { filled: !!(s.txUrl && s.txUser && s.hasTxPass), ok: !!s.txOk, msg: s.txMsg || (s.txUrl ? '尚未测试连接' : '尚未填写') },
      bridge: { filled: !!s.hasBridgeKey, msg: s.hasBridgeKey ? '暂无服务器返回数据' : '尚未填写' },
    });
  }
  window.__kkSyncCred = syncCred;

  // 令牌卡片动效：展开/缩小到顶栏提醒按钮 + 按钮动效
  (function(){ if(document.getElementById('kkTokenStyle'))return; var st=document.createElement('style'); st.id='kkTokenStyle'; st.textContent=
  '#kkTokenBar{position:fixed;left:0;right:0;margin-inline:auto;bottom:24px;z-index:9999;width:min(560px,94vw);transform-origin:50% 100%;background:linear-gradient(160deg,rgba(24,34,49,.98),rgba(13,18,24,.98));border:1px solid rgba(34,201,141,.5);border-radius:20px;padding:18px 20px 16px;box-shadow:0 28px 70px rgba(0,0,0,.6),0 0 0 1px rgba(34,201,141,.12),inset 0 1px 0 rgba(255,255,255,.08);color:#e8f2ec;font-size:13.5px;animation:kkTokenIn .55s cubic-bezier(.34,1.4,.5,1) both}'
  +'@keyframes kkTokenIn{from{opacity:0;transform:translateY(34px) scale(.92)}to{opacity:1;transform:translateY(0) scale(1)}}'
  +'#kkTokenBar.kk-minimizing{transition:transform .5s cubic-bezier(.5,-0.1,.3,1),opacity .42s ease;transform:translate(32vw,calc(-100vh + 120px)) scale(.12);opacity:0;pointer-events:none}'
  +'#kkTokenBar.kk-expanding{animation:kkTokenExpand .6s cubic-bezier(.34,1.45,.5,1) both}'
  +'@keyframes kkTokenExpand{0%{opacity:0;transform:translate(32vw,calc(-100vh + 120px)) scale(.12)}60%{opacity:1;transform:translateY(-8px) scale(1.02)}100%{opacity:1;transform:translateY(0) scale(1)}}'
  +'.kk-token-head{display:flex;align-items:center;gap:10px;margin-bottom:6px}'
  +'.kk-token-ic{flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:linear-gradient(145deg,#7fe7c4,#15a873);color:#04150d;font-weight:900;box-shadow:0 10px 22px rgba(34,201,141,.4);animation:bob 2.4s ease-in-out infinite}'
  +'.kk-token-title{font-size:15.5px;font-weight:900;letter-spacing:.01em}'
  +'.kk-token-sub{font-size:12px;color:#9db0c4;line-height:1.6;margin-bottom:12px}'
  +'#kkTokenMin{margin-left:auto;flex:none;width:34px;height:34px;min-height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#cfe0ef;font-size:16px;line-height:1;cursor:pointer;transition:transform .35s cubic-bezier(.34,1.6,.5,1),background .25s,color .25s,box-shadow .3s}'
  +'#kkTokenMin:hover{transform:translateY(2px) scale(1.1);background:rgba(34,201,141,.22);color:#7fe7c4;box-shadow:0 8px 18px rgba(34,201,141,.3)}'
  +'#kkTokenMin:active{transform:scale(.88)}'
  +'.kk-token-row{display:flex;gap:9px;flex-wrap:wrap}'
  +'#kkTokenIn{flex:1 1 240px;padding:11px 13px;border-radius:12px;border:1px solid #2a3a33;background:#0a0f13;color:#fff;font-size:13.5px;transition:border-color .25s,box-shadow .3s,transform .3s}'
  +'#kkTokenIn:focus{outline:none;border-color:#22c98d;box-shadow:0 0 0 3px rgba(34,201,141,.22),0 10px 24px rgba(0,0,0,.35);transform:translateY(-1px)}'
  +'#kkTokenOk{position:relative;overflow:hidden;flex:none;padding:11px 18px;border-radius:12px;border:0;background:linear-gradient(145deg,#7fe7c4,#15a873);color:#04150d;font-weight:900;font-size:13.5px;cursor:pointer;box-shadow:0 12px 26px rgba(34,201,141,.35);transition:transform .3s cubic-bezier(.34,1.5,.5,1),box-shadow .3s,filter .25s}'
  +'#kkTokenOk::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.45) 50%,transparent 62%);background-size:250% 100%;animation:sheen 3s ease-in-out infinite;pointer-events:none}'
  +'#kkTokenOk:hover:not(:disabled){transform:translateY(-2px) scale(1.03);box-shadow:0 18px 34px rgba(34,201,141,.5);filter:brightness(1.06)}'
  +'#kkTokenOk:active:not(:disabled){transform:scale(.94)}'
  +'#kkTokenOk:disabled{opacity:.75;cursor:wait;transform:scale(.98)}'
  +'#kkTokenErr{display:none;margin-top:11px;padding:10px 12px;border-radius:11px;background:rgba(255,107,107,.12);border:1px solid rgba(255,107,107,.4);color:#ff9d9d;line-height:1.65;animation:kkTokenIn .4s cubic-bezier(.34,1.4,.5,1) both}'
  +'#kkTokenRemind{display:none;align-items:center;gap:7px;padding:7px 13px;border-radius:99px;background:rgba(255,180,84,.16);border:1px solid rgba(255,180,84,.55);color:#ffb454;font-size:12.5px;font-weight:800;cursor:pointer;position:relative;transition:transform .3s cubic-bezier(.34,1.5,.5,1),background .25s,box-shadow .3s;animation:kkRemindIn .5s cubic-bezier(.34,1.5,.5,1) both}'
  +'@keyframes kkRemindIn{from{opacity:0;transform:scale(.6) translateY(-8px)}to{opacity:1;transform:none}}'
  +'#kkTokenRemind:hover{transform:translateY(-1px) scale(1.05);background:rgba(255,180,84,.28);box-shadow:0 10px 24px rgba(255,180,84,.35)}'
  +'#kkTokenRemind:active{transform:scale(.92)}'
  +'#kkTokenRemind .kk-dot{width:8px;height:8px;border-radius:50%;background:#ffb454;box-shadow:0 0 0 0 rgba(255,180,84,.6);animation:ping 1.6s infinite}'
  +'#kkTokenRemind.on{display:inline-flex}'
  ; document.head.appendChild(st); })();
  function tokenRemind(show) {
    var btn = document.getElementById('kkTokenRemind');
    if (!btn) {
      btn = document.createElement('button'); btn.id = 'kkTokenRemind'; btn.type = 'button';
      btn.title = '尚未连接服务器，点开粘贴机器人令牌';
      btn.innerHTML = '<span class="kk-dot"></span><span>连接服务器</span>';
      btn.onclick = function () {
        btn.classList.remove('on');
        var bar = tokenBar('');
        bar.style.display = ''; bar.classList.remove('kk-minimizing');
        bar.classList.remove('kk-expanding'); void bar.offsetWidth; bar.classList.add('kk-expanding');
        var input = document.getElementById('kkTokenIn'); if (input) setTimeout(function(){ input.focus(); }, 350);
      };
      var anchor = document.getElementById('checkBtn');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor);
      else document.body.appendChild(btn);
    }
    btn.classList.toggle('on', !!show);
    return btn;
  }

  function tokenBar(errMsg) {
    var bar = document.getElementById('kkTokenBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'kkTokenBar';
      bar.innerHTML = '<div class="kk-token-head"><span class="kk-token-ic">K</span><span class="kk-token-title">首次连接真实服务器</span>' +
        '<button id="kkTokenMin" type="button" title="缩小到顶栏" aria-label="缩小到顶栏">⌄</button></div>' +
        '<p class="kk-token-sub">粘贴机器人令牌（只加密存本机，不进仓库）。不想现在填，点右上角缩小到顶栏，顶栏「连接服务器」按钮随时点开。</p>' +
        '<div class="kk-token-row"><input id="kkTokenIn" type="password" placeholder="机器人 Token">' +
        '<button id="kkTokenOk" type="button">连接真实服务器</button></div>' +
        '<div id="kkTokenErr"></div>';
      document.body.appendChild(bar);
      var submit = async function () {
        var input = document.getElementById('kkTokenIn'), btn = document.getElementById('kkTokenOk');
        var v = input.value.trim();
        if (!v) { tokenBar('先粘贴机器人令牌'); return; }
        btn.disabled = true; btn.textContent = '验证令牌中…'; tokenBar('');
        try {
          var r = await window.kkDesktop.kookSetToken(v); // 主进程先验证令牌+服务器数，成功才保存
          btn.textContent = '连接服务器中…';
          var ok = await connect();
          if (ok) { bar.remove(); var rb2 = document.getElementById('kkTokenRemind'); if (rb2) rb2.remove(); toast('已连接真实服务器：' + (r.guildCount || '') + ' 个服务器 · 长连接秒级同步'); }
          else { btn.disabled = false; btn.textContent = '重新连接'; }
        } catch (e) {
          btn.disabled = false; btn.textContent = '连接真实服务器';
          tokenBar(String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, ''));
        }
      };
      document.getElementById('kkTokenOk').onclick = submit;
      document.getElementById('kkTokenIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      document.getElementById('kkTokenMin').onclick = function () {
        bar.classList.remove('kk-expanding'); void bar.offsetWidth; bar.classList.add('kk-minimizing');
        setTimeout(function () { bar.style.display = 'none'; bar.classList.remove('kk-minimizing'); tokenRemind(true); }, 480);
      };
    }
    if (errMsg && bar.style.display === 'none') { tokenRemind(false); bar.style.display = ''; bar.classList.remove('kk-expanding'); void bar.offsetWidth; bar.classList.add('kk-expanding'); }
    var err = document.getElementById('kkTokenErr');
    if (err) { err.textContent = errMsg || ''; err.style.display = errMsg ? 'block' : 'none'; }
    return bar;
  }
  async function refreshTalk() {
    if (!connected) return;
    if (refreshing) { pending = true; return; }
    refreshing = true;
    try {
      var d = await window.kkDesktop.kookTalk(talkChannel);
      cfgMsgId = d.configMsgId || cfgMsgId;
      if (window.__kkBridge) window.__kkBridge.applyReal(d);
    } catch (e) { toast('Talk 同步失败：' + (e.message || e)); }
    refreshing = false;
    if (pending) { pending = false; refreshTalk(); }
  }
  async function connect() {
    try {
      var dir = await window.kkDesktop.kookDirectory();
      if (!dir || !dir.length) throw new Error('没读到服务器名单，机器人可能还没加入服务器');
      connected = true;
      if (window.kkDesktop.settingsStatus) window.kkDesktop.settingsStatus().then(syncCred).catch(function () {});
      if (window.__kkBridge) window.__kkBridge.applyReal({ directory: dir, talk: { guildId: '5838815943523915', channelId: talkChannel } });
      await refreshTalk();
      var bar = document.getElementById('kkTokenBar'); if (bar) bar.remove(); var rb = document.getElementById('kkTokenRemind'); if (rb) rb.remove();
      toast('已连接真实服务器：' + dir.length + ' 个服务器 · 长连接秒级同步');
      return true;
    } catch (e) {
      connected = false;
      if (window.__kkBridge && window.__kkBridge.setCredStatus) window.__kkBridge.setCredStatus({ token: { ok: false, msg: '连接失败：' + String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, '') } });
      tokenBar('连接失败：' + String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, ''));
      return false;
    }
  }
  window.kkDesktop.onKookEvent(function (ev) {
    if (ev.type === 'event') refreshTalk(); // 网关事件到达立刻拉 Talk，秒级
  });
  setInterval(refreshTalk, 15000); // 兜底，正常靠长连接事件
  // 桌面只传指令：发送类动作写成指令进 Talk，服务器机器人执行发送，桌面不直发目标频道
  async function sendCmd(action, payload, rec) {
    var cmd = { id: 'cmd-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10),
      at: Math.floor(Date.now() / 1000), action: action, payload: payload };
    // 点发送立即生成本地记录（已下发/时间/目标/标题）并落盘，服务器回传后再更新为已发送
    if (rec && window.__kkBridge.addCmdRecord) window.__kkBridge.addCmdRecord(Object.assign({ id: cmd.id, at: Date.now() }, rec));
    try {
      await window.kkDesktop.kookCommand(cmd, talkChannel);
    } catch (e) {
      if (rec && window.__kkBridge.failCmdRecord) window.__kkBridge.failCmdRecord(cmd.id, String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, ''));
      throw e;
    }
    return cmd;
  }
  function stripBigData(v) { /* 配置下发瘦身：图片数据/记录不进配置，只留设置与地址 */
    if (Array.isArray(v)) return v.map(stripBigData);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) {
      if (/dataurl|imagedata|records/i.test(k)) return; o[k] = stripBigData(v[k]); }); return o; }
    if (typeof v === 'string' && v.indexOf('data:') === 0) return '';
    return v;
  }
  async function publish() {
    var p = window.__kkBridge.getPublish();
    var cfg = stripBigData({ version: Math.floor(Date.now() / 1000), updated_at: Math.floor(Date.now() / 1000),
      talk_channel_id: talkChannel, briefing: p.briefing, whitelist: p.whitelist });
    var len = JSON.stringify(cfg).length;
    if (len > 35000) throw new Error('配置下发内容仍过长（' + len + ' 字，上限约 40000），已阻止下发；请减少任务数量或分区数量后重试');
    await window.kkDesktop.kookPublishConfig(cfg, talkChannel, cfgMsgId);
  }
  function hook(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function () {
      setTimeout(function () {
        // 只认界面校验通过后打的标记（kkMark）：校验被拦截时绝不下发；未连接时界面已提示，这里不重复报
        var a = window.__kkAction;
        if (!connected || !a || (a.id !== id && !(id === 'briefSaveTop' && a.id === 'briefSave')) || Date.now() - a.at > 3000) return;
        window.__kkAction = null;
        fn().catch(function (e) { toast('真实下发失败：' + String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, '')); });
      }, 60);
    });
  }
  hook('wlSave', async function () { await publish(); toast('白名单配置已真实下发，机器人秒级收到'); });
  hook('bcSave', async function () { await publish(); toast('播报配置已真实下发'); });
  hook('dirRefresh', async function () { var ok = await connect(); if (ok) toast('名单已真实刷新'); });
  hook('sendBtn', async function () {
    var s = window.__kkBridge.getSend();
    if (!s.channelId) { toast('先选择真实频道'); return; }
    if (s.type === 'table' && s.table) s.body = [s.table.head.join(' | ')].concat(s.table.rows.map(function (r) { return r.join(' | '); })).join('\n');
    if (s.atAll) s.body = '(met)all(met) ' + (s.body || '');
    var card = [{ type: 'card', theme: 'secondary', color: s.color || '#22c98d', size: 'lg', modules: [] }];
    if (s.title) card[0].modules.push({ type: 'header', text: { type: 'plain-text', content: s.title } });
    // 段落配图：先上传到 KOOK 拿到真实地址再组卡，预览有图真发必有图；上传失败整条不发、草稿保留
    var segs = (s.segments && s.segments.length) ? s.segments : [{ text: s.body || '', pos: 'right', image: null }];
    for (var si = 0; si < segs.length; si++) {
      var seg = segs[si], imgUrl = '';
      if (seg.image) {
        if (!seg.image.dataUrl) throw new Error('第 ' + (si + 1) + ' 段图片还没读完，稍等两秒再发');
        imgUrl = await window.kkDesktop.kookUploadImage(seg.image.dataUrl, seg.image.name);
      }
      var mod = { type: 'section', text: { type: 'kmarkdown', content: seg.text || ' ' } };
      if (imgUrl && seg.pos === 'top') card[0].modules.push({ type: 'container', elements: [{ type: 'image', src: imgUrl }] });
      if (imgUrl && (seg.pos === 'right' || seg.pos === 'left40')) mod.accessory = { type: 'image', src: imgUrl, size: 'lg', mode: seg.pos === 'right' ? 'right' : 'left' };
      if (seg.text || imgUrl) card[0].modules.push(mod);
      if (imgUrl && seg.pos === 'bottom') card[0].modules.push({ type: 'container', elements: [{ type: 'image', src: imgUrl }] });
    }
    if (s.footer) card[0].modules.push({ type: 'context', elements: [{ type: 'kmarkdown', content: s.footer }] });
    await sendCmd('send_message', { channelId: s.channelId, type: 10, content: JSON.stringify(card) },
      { kind: 'send', guildId: s.guildId, channelId: s.channelId, title: s.title || '发送中心消息' });
    if (window.__kkBridge.clearSendDraft) window.__kkBridge.clearSendDraft(); // 下发成功不保留草稿；失败抛错不清空
    toast('指令已下发，服务器机器人发送到所选频道');
  });
  hook('briefSave', async function () { await publish(); toast('简报任务已真实下发，机器人秒级收到'); });
  hook('briefSaveTop', async function () { await publish(); toast('简报任务已真实下发，机器人秒级收到'); });
  hook('syncNow', async function () { await publish(); await refreshTalk(); toast('设置已真实同步到机器人'); });
  hook('botStatusBtn', async function () { await refreshTalk(); toast('机器人状态已刷新'); });
  hook('scanNow', async function () { await refreshTalk(); toast('扫描完成，审核记录已刷新'); });
  hook('wlReload', async function () { await refreshTalk(); toast('配置和日志已重新读取'); });
  hook('onlineNow', async function () { await refreshTalk(); toast('在线名单已刷新'); });
  hook('bcSendNow', async function () {
    var bc = window.__kkBridge.getBc();
    if (!bc.channelId) { toast('先在播报设置里选择发送频道'); return; }
    var title = (document.getElementById('cardTitle') || {}).textContent || '在线状态';
    var body = (document.getElementById('cardBody') || {}).innerText || '暂无玩家在线';
    await sendCmd('send_status_card', { channelId: bc.channelId, title: title, body: body },
      { kind: 'status', guildId: bc.guildId, channelId: bc.channelId, title: '状态卡 · ' + title });
    toast('指令已下发，服务器机器人发送状态卡');
  });
  // Talk 频道切换：界面选好后同步到适配层，后续同步/下发都走新频道
  document.addEventListener('kk-talk-change', function (e) {
    if (!e.detail || !e.detail.channelId) return;
    talkChannel = e.detail.channelId;
    publish().then(refreshTalk).then(function () { toast('同步频道已切换并下发，机器人秒级收到'); })
      .catch(function (err) { toast('同步频道下发失败：' + ((err && err.message) || err)); });
  });
  // txAdmin 测试登录走真实接口（填写即连接：验证并加密保存）
  window.__kkTxTest = async function (url, user, pass) {
    var r = await window.kkDesktop.settingsSave({ txUrl: url, txUser: user, txPass: pass });
    syncCred(r.status);
    return r.tx || { ok: false, message: '未返回测试结果' };
  };
  // 在线页生成新密钥也写回同一份共用存储，齿轮设置立刻同步
  window.__kkSaveBridge = async function (key) {
    try { var r = await window.kkDesktop.settingsSave({ bridgeKey: key }); syncCred(r.status); } catch (e) { toast('密钥保存失败：' + ((e && e.message) || e)); }
  };
  hook('briefNow', async function () {
    var t = window.__kkBridge.briefTarget();
    var txt = window.__kkBridge.briefPreviewText();
    if (!t.pool) { toast('立即发送被拦截：巡逻池 0 区，先上传识别规划图并确认生效'); return; }
    if (!t.channelId) { toast('立即发送失败：当前任务还没选目标频道（保存成功不等于已发送）'); return; }
    if (!txt || !txt.trim()) { toast('立即发送失败：简报预览内容为空，未下发'); return; }
    await sendCmd('send_briefing_now', { channelId: t.channelId, atMode: t.atMode || 'none', roleId: t.atMode === 'role' ? (t.roleId || '') : '', imageUrl: t.mapUrl || '', text: txt },
      { kind: 'brief', guildId: t.guildId, channelId: t.channelId, title: '立即简报' + (t.name ? ' · ' + t.name : '') });
    toast('立即简报指令已下发到当前任务频道，记录已生成，等服务器回传已发送');
  });
  // ===== 右上角齿轮设置：令牌 / txAdmin / 服务端密钥，加密存本机，填写即连接 =====
  (function initSettings() {
    var gear = document.getElementById('settingsBtn');
    if (!gear || !window.kkDesktop.settingsSave) return;
    var st = document.createElement('style'); st.textContent =
      '#settingsBtn svg{transition:transform .55s cubic-bezier(.34,1.4,.5,1)}'
      + '#settingsBtn:hover svg{transform:rotate(90deg) scale(1.12)}'
      + '#settingsBtn:active svg{transform:rotate(150deg) scale(.92)}'
      + '#kkSetMask{position:fixed;inset:0;z-index:9998;background:rgba(3,7,11,.55);backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .35s}'
      + '#kkSetMask.on{opacity:1;pointer-events:auto}'
      + '#kkSetPanel{position:fixed;top:0;right:0;bottom:0;z-index:9999;width:min(430px,94vw);overflow-y:auto;padding:24px 24px 28px;background:linear-gradient(170deg,rgba(24,34,49,.99),rgba(13,18,24,.99));border-left:1px solid rgba(34,201,141,.45);box-shadow:-30px 0 70px rgba(0,0,0,.55);color:#e8f2ec;transform:translateX(105%);transition:transform .55s cubic-bezier(.34,1.25,.5,1)}'
      + '#kkSetPanel.on{transform:none}'
      + '.kk-set-head{display:flex;align-items:center;gap:11px;margin-bottom:6px}'
      + '.kk-set-head h2{font-size:19px;font-weight:900}'
      + '#kkSetClose{margin-left:auto;width:34px;height:34px;min-height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#cfe0ef;cursor:pointer;transition:transform .35s cubic-bezier(.34,1.6,.5,1),background .25s}'
      + '#kkSetClose:hover{transform:rotate(90deg) scale(1.1);background:rgba(255,107,107,.22)}'
      + '.kk-set-sub{font-size:12.5px;color:#9db0c4;line-height:1.7;margin-bottom:16px}'
      + '.kk-set-sec{margin:0 0 16px;padding:15px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);animation:rnIn .55s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--i,0)*80ms)}'
      + '.kk-set-sec h3{font-size:14.5px;font-weight:900;margin-bottom:4px;display:flex;align-items:center;gap:8px}'
      + '.kk-set-sec p{font-size:12px;color:#9db0c4;line-height:1.65;margin-bottom:11px}'
      + '.kk-set-sec label{display:block;font-size:12px;font-weight:800;color:#9db0c4;margin:10px 0 6px}'
      + '.kk-field{display:flex;gap:8px}'
      + '.kk-field input{flex:1;min-width:0;padding:11px 13px;border-radius:12px;border:1px solid #2a3a33;background:#0a0f13;color:#fff;font-size:13.5px;transition:border-color .25s,box-shadow .3s,transform .3s}'
      + '.kk-field input:focus{outline:none;border-color:#22c98d;box-shadow:0 0 0 3px rgba(34,201,141,.22);transform:translateY(-1px)}'
      + '.kk-eye{flex:none;width:44px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#cfe0ef;cursor:pointer;font-size:12px;font-weight:800;transition:transform .3s cubic-bezier(.34,1.5,.5,1),background .25s,color .25s}'
      + '.kk-eye:hover{transform:scale(1.08);background:rgba(34,201,141,.22);color:#7fe7c4}'
      + '.kk-eye:active{transform:scale(.9)}'
      + '.kk-set-state{font-size:12px;line-height:1.65;margin-top:9px;color:#9db0c4}'
      + '.kk-set-state.ok{color:#7fe7c4}.kk-set-state.bad{color:#ff9d9d}'
      + '#kkSetSave{position:relative;overflow:hidden;width:100%;padding:14px;border:0;border-radius:14px;background:linear-gradient(145deg,#7fe7c4,#15a873);color:#04150d;font-size:15px;font-weight:900;cursor:pointer;box-shadow:0 14px 30px rgba(34,201,141,.38);transition:transform .3s cubic-bezier(.34,1.5,.5,1),box-shadow .3s,filter .25s}'
      + '#kkSetSave::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.45) 50%,transparent 62%);background-size:250% 100%;animation:sheen 3s ease-in-out infinite;pointer-events:none}'
      + '#kkSetSave:hover:not(:disabled){transform:translateY(-2px) scale(1.015);box-shadow:0 20px 38px rgba(34,201,141,.5);filter:brightness(1.06)}'
      + '#kkSetSave:active:not(:disabled){transform:scale(.96)}'
      + '#kkSetSave:disabled{opacity:.75;cursor:wait}';
    document.head.appendChild(st);
    var mask = document.createElement('div'); mask.id = 'kkSetMask';
    var panel = document.createElement('aside'); panel.id = 'kkSetPanel'; panel.setAttribute('aria-label', '连接设置');
    function secretField(id, label, ph) {
      return '<label for="' + id + '">' + label + '</label><div class="kk-field">'
        + '<input id="' + id + '" type="password" autocomplete="off" placeholder="' + ph + '">'
        + '<button type="button" class="kk-eye" data-eye="' + id + '" aria-label="显示或隐藏">显示</button></div>';
    }
    panel.innerHTML =
      '<div class="kk-set-head"><h2>连接设置</h2><button id="kkSetClose" type="button" aria-label="关闭设置">✕</button></div>'
      + '<p class="kk-set-sub">全部加密存本机，不进仓库、不打包进安装包。填好点「保存并连接」，立刻验证并连接，可读取、可交互。密钥类默认隐藏，点「显示」才看；txAdmin 链接和用户名明文显示。已保存的密钥留空表示不改。</p>'
      + '<section class="kk-set-sec" style="--i:0"><h3>机器人令牌</h3><p>KOOK 机器人 Token，保存时先验证服务器名单，成功才存。</p>'
      + secretField('kkSetToken', '机器人 Token', '粘贴机器人 Token')
      + '<div class="kk-set-state" id="kkSetTokenState"></div></section>'
      + '<section class="kk-set-sec" style="--i:1"><h3>txAdmin</h3><p>游戏服管理后台，保存时实测登录。链接目前若是 http 明文，传输不加密。</p>'
      + '<label for="kkSetTxUrl">txAdmin 链接</label><div class="kk-field"><input id="kkSetTxUrl" type="text" autocomplete="off" placeholder="http://服务器地址:40120"></div>'
      + '<label for="kkSetTxUser">管理员用户名</label><div class="kk-field"><input id="kkSetTxUser" type="text" autocomplete="off" placeholder="txAdmin 管理员账号"></div>'
      + secretField('kkSetTxPass', '管理员密码', 'txAdmin 密码')
      + '<div class="kk-set-state" id="kkSetTxState"></div></section>'
      + '<section class="kk-set-sec" style="--i:2"><h3>服务端读取密钥</h3><p>与游戏服 server.cfg 同步的桥接密钥，40 位随机大小写字母加数字、无固定前缀。</p>'
      + secretField('kkSetBridge', '服务端读取密钥', '粘贴 40 位密钥')
      + '<div class="kk-set-state" id="kkSetBridgeState"></div></section>'
      + '<button id="kkSetSave" type="button">保存并连接</button>'
      + '<div class="kk-set-state" id="kkSetState" style="text-align:center"></div>';
    document.body.appendChild(mask); document.body.appendChild(panel);
    var $id = function (id) { return document.getElementById(id); };
    function setState(id, msg, ok) { var el = $id(id); if (el) { el.textContent = msg || ''; el.className = 'kk-set-state' + (msg ? (ok ? ' ok' : ' bad') : ''); } }
    panel.querySelectorAll('[data-eye]').forEach(function (b) {
      b.onclick = function () {
        var input = $id(b.dataset.eye); if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.textContent = show ? '隐藏' : '显示';
      };
    });
    var settingsDirty = false; // 已填写未保存时，重新打开设置不覆盖已填内容
    panel.querySelectorAll('input').forEach(function (i) { i.addEventListener('input', function () { settingsDirty = true; }); });
    var credEditing = {};
    function paintCredSections(s) {
      // 已填过的凭据在设置里也只显示已连接/未连接，点「修改」才展开填写框
      var filled = [!!s.hasToken, !!(s.txUrl && s.txUser && s.hasTxPass), !!s.hasBridgeKey];
      var lines = [
        s.hasToken ? (connected ? '已连接 · 已有服务器名单返回' : '未连接 · 暂无服务器返回') : '未填写',
        filled[1] ? (s.txOk ? '已连接 · ' + (s.txMsg || '登录测试通过') : '未连接 · ' + (s.txMsg || '尚未测试连接')) : '未填写',
        s.hasBridgeKey ? '已填写 ' + s.bridgeKeyMasked + ' · 连接状态看在线玩家页' : '未填写',
      ];
      panel.querySelectorAll('.kk-set-sec').forEach(function (sec, i) {
        var showFields = !filled[i] || credEditing[i];
        sec.querySelectorAll('label,.kk-field').forEach(function (el) { el.style.display = showFields ? '' : 'none'; });
        var st = sec.querySelector('.kk-set-state');
        if (st && filled[i] && !credEditing[i]) { st.textContent = lines[i]; st.className = 'kk-set-state' + (i === 2 || (i === 0 && connected) || (i === 1 && s.txOk) ? ' ok' : ' bad'); }
        var btn = sec.querySelector('.kk-cred-edit');
        if (!btn) {
          btn = document.createElement('button'); btn.type = 'button'; btn.className = 'kk-eye kk-cred-edit';
          btn.style.cssText = 'width:auto;padding:8px 16px;margin-top:9px';
          btn.onclick = function () { credEditing[i] = true; paintCredSections(s); };
          sec.appendChild(btn);
        }
        btn.textContent = credEditing[i] ? '正在修改（保存后生效）' : '修改';
        btn.style.display = filled[i] ? '' : 'none';
        btn.disabled = !!credEditing[i];
      });
    }
    function openPanel() {
      mask.classList.add('on'); panel.classList.add('on'); credEditing = {};
      window.kkDesktop.settingsStatus().then(function (s) {
        if (window.__kkSyncCred) window.__kkSyncCred(s);
        if (!settingsDirty) { // 已填未保存不覆盖；未改动才回填已保存值
          $id('kkSetTxUrl').value = s.txUrl || '';   // 链接不隐藏
          $id('kkSetTxUser').value = s.txUser || ''; // 用户名不隐藏
        }
        $id('kkSetToken').placeholder = s.hasToken ? '已保存（留空不改）' : '粘贴机器人 Token';
        $id('kkSetTxPass').placeholder = s.hasTxPass ? '已保存（留空不改）' : 'txAdmin 密码';
        $id('kkSetBridge').placeholder = s.hasBridgeKey ? '已保存 ' + s.bridgeKeyMasked + '（留空不改）' : '粘贴 40 位密钥';
        setState('kkSetTokenState', s.hasToken ? '已保存机器人令牌' : '尚未填写机器人令牌', s.hasToken);
        setState('kkSetBridgeState', s.hasBridgeKey ? '已保存服务端读取密钥 ' + s.bridgeKeyMasked : '尚未填写服务端读取密钥', s.hasBridgeKey);
        setState('kkSetState', s.encrypted ? '本机加密存储已开启' : '注意：本机加密不可用，将明文存本机', s.encrypted);
        paintCredSections(s);
      }).catch(function () {});
    }
    function closePanel() { mask.classList.remove('on'); panel.classList.remove('on'); }
    gear.addEventListener('click', function (e) { e.preventDefault(); e.stopImmediatePropagation(); openPanel(); }, true);
    $id('kkSetClose').onclick = closePanel;
    mask.onclick = closePanel;
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    $id('kkSetSave').onclick = async function () {
      var btn = $id('kkSetSave');
      btn.disabled = true; btn.textContent = '验证并连接中…'; setState('kkSetState', '', true);
      try {
        var r = await window.kkDesktop.settingsSave({
          botToken: $id('kkSetToken').value.trim(),
          txUrl: $id('kkSetTxUrl').value.trim(),
          txUser: $id('kkSetTxUser').value.trim(),
          txPass: $id('kkSetTxPass').value,
          bridgeKey: $id('kkSetBridge').value.trim(),
        });
        if (r.token) setState('kkSetTokenState', r.token.message, r.token.ok);
        if (r.tx) setState('kkSetTxState', r.tx.message, r.tx.ok);
        if (r.bridge) setState('kkSetBridgeState', r.bridge.message, r.bridge.ok);
        if (window.__kkSyncCred) window.__kkSyncCred(r.status); // 任一处修改全应用同步
        credEditing = {}; if (r.status) paintCredSections(r.status);
        ['kkSetToken', 'kkSetTxPass', 'kkSetBridge'].forEach(function (id) { var i = $id(id); i.value = ''; i.type = 'password'; });
        panel.querySelectorAll('[data-eye]').forEach(function (b) { b.textContent = '显示'; });
        settingsDirty = false;
        var ok = await connect(); // 填写即连接：拉真实服务器/频道/Talk，可读取可交互
        setState('kkSetState', ok ? '已连接真实服务器，可读取、可交互' : '已加密保存，连接未通看上方提示', ok);
        if (ok) setTimeout(closePanel, 900);
      } catch (e) {
        setState('kkSetState', String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, ''), false);
      }
      btn.disabled = false; btn.textContent = '保存并连接';
    };
  })();

  if (window.kkDesktop.settingsStatus) window.kkDesktop.settingsStatus().then(syncCred).catch(function () {});
  window.kkDesktop.kookStatus().then(function (st) {
    if (st.hasToken) connect(); else tokenBar();
  }).catch(tokenBar);
})();
