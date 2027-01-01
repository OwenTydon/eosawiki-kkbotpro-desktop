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
  async function doCheck() {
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
    let text = String(raw || '').replace(/\r\n?/g, '\n')
      .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n- ').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    if (!/\n\s*\n/.test(text.trim())) {
      text = text.replace(/\s+(?=(?:修复与改进|新功能|改进|修复|下载说明|升级建议|自检|未实测)[：:])/g, '\n\n')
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
      else if (/^(修复与改进|新功能|改进|修复|下载说明|升级建议|自检|未实测)[：:]?$/.test(line)) newSec(line.replace(/[：:]$/, ''));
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
      const mask = $('updMask'); if (mask) mask.classList.add('on');
    }
    if (data.state === 'latest') { setCheck('已是最新'); const lv=$('latestVer'); if(lv)lv.textContent='v'+(data.version||'')+'（已是最新）'; const lc=$('lastCheck'); if(lc)lc.textContent='刚刚'; }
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
      const mask = $('updMask'); if (mask) mask.classList.add('on');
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

  // 令牌卡片动效：展开/缩小到顶栏提醒按钮 + 按钮动效
  (function(){ if(document.getElementById('kkTokenStyle'))return; var st=document.createElement('style'); st.id='kkTokenStyle'; st.textContent=
  '#kkTokenBar{position:fixed;left:50%;bottom:24px;z-index:9999;width:min(560px,94vw);transform:translateX(-50%);transform-origin:50% 100%;background:linear-gradient(160deg,rgba(24,34,49,.98),rgba(13,18,24,.98));border:1px solid rgba(34,201,141,.5);border-radius:20px;padding:18px 20px 16px;box-shadow:0 28px 70px rgba(0,0,0,.6),0 0 0 1px rgba(34,201,141,.12),inset 0 1px 0 rgba(255,255,255,.08);color:#e8f2ec;font-size:13.5px;animation:kkTokenIn .55s cubic-bezier(.34,1.4,.5,1) both}'
  +'@keyframes kkTokenIn{from{opacity:0;transform:translateX(-50%) translateY(34px) scale(.92)}to{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}'
  +'#kkTokenBar.kk-minimizing{transition:transform .5s cubic-bezier(.5,-0.1,.3,1),opacity .42s ease;transform:translateX(18vw) translateY(calc(-100vh + 120px)) scale(.12);opacity:0;pointer-events:none}'
  +'#kkTokenBar.kk-expanding{animation:kkTokenExpand .6s cubic-bezier(.34,1.45,.5,1) both}'
  +'@keyframes kkTokenExpand{0%{opacity:0;transform:translateX(18vw) translateY(calc(-100vh + 120px)) scale(.12)}60%{opacity:1;transform:translateX(-50%) translateY(-8px) scale(1.02)}100%{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}'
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
      if (window.__kkBridge) window.__kkBridge.applyReal({ directory: dir, talk: { guildId: '5838815943523915', channelId: talkChannel } });
      await refreshTalk();
      var bar = document.getElementById('kkTokenBar'); if (bar) bar.remove(); var rb = document.getElementById('kkTokenRemind'); if (rb) rb.remove();
      toast('已连接真实服务器：' + dir.length + ' 个服务器 · 长连接秒级同步');
      return true;
    } catch (e) {
      connected = false;
      tokenBar('连接失败：' + String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': Error: /, ''));
      return false;
    }
  }
  window.kkDesktop.onKookEvent(function (ev) {
    if (ev.type === 'event') refreshTalk(); // 网关事件到达立刻拉 Talk，秒级
  });
  setInterval(refreshTalk, 15000); // 兜底，正常靠长连接事件
  async function publish() {
    var p = window.__kkBridge.getPublish();
    var cfg = { version: Math.floor(Date.now() / 1000), updated_at: Math.floor(Date.now() / 1000),
      talk_channel_id: talkChannel, briefing: p.briefing, whitelist: p.whitelist };
    await window.kkDesktop.kookPublishConfig(cfg, talkChannel, cfgMsgId);
  }
  function hook(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function () { setTimeout(function () { fn().catch(function (e) { toast('真实下发失败：' + (e.message || e)); }); }, 60); });
  }
  hook('wlSave', async function () { await publish(); toast('白名单配置已真实下发，机器人秒级收到'); });
  hook('bcSave', async function () { await publish(); toast('播报配置已真实下发'); });
  hook('sendBtn', async function () {
    var s = window.__kkBridge.getSend();
    if (!s.channelId) { toast('先选择真实频道'); return; }
    var card = [{ type: 'card', theme: 'secondary', color: s.color || '#22c98d', size: 'lg', modules: [] }];
    if (s.title) card[0].modules.push({ type: 'header', text: { type: 'plain-text', content: s.title } });
    if (s.body) card[0].modules.push({ type: 'section', text: { type: 'kmarkdown', content: s.body } });
    if (s.footer) card[0].modules.push({ type: 'context', elements: [{ type: 'kmarkdown', content: s.footer }] });
    await window.kkDesktop.kookSend(s.channelId, 10, JSON.stringify(card));
    toast('已真实发送到所选频道');
  });
  hook('briefNow', async function () {
    var t = window.__kkBridge.briefTarget();
    var txt = window.__kkBridge.briefPreviewText();
    if (!t.channelId || !txt) { toast('简报目标或内容为空'); return; }
    await window.kkDesktop.kookSend(t.channelId, 9, (t.roleId ? '(rol)' + t.roleId + '(rol) ' : '') + txt);
    toast('简报已真实发送');
  });
  window.kkDesktop.kookStatus().then(function (st) {
    if (st.hasToken) connect(); else tokenBar();
  }).catch(tokenBar);
})();
