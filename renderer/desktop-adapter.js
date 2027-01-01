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
      else if (r.state === 'error') setCheck('检查失败');
      else if (updateState === 'idle') setCheck('检查更新');
      if (r.message) console.info('[update]', r.message);
    } catch (_) { setCheck('检查失败'); }
  }
  const checkBtn = $('checkBtn');
  if (checkBtn) checkBtn.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); doCheck(); }, true);
  document.querySelectorAll('[data-check]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); doCheck(); }, true));
  // 更新弹窗：真实版本/说明填入原弹窗，立即更新走真实下载，下载完走重启安装
  const updNow = $('updNow');
  if (updNow) updNow.addEventListener('click', async e => {
    e.preventDefault(); e.stopImmediatePropagation();
    if (updateState === 'downloaded') { await window.kkDesktop.installUpdate(); return; }
    updNow.textContent = '下载中…'; updNow.disabled = true;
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
      setCheck(`新版 v${data.version}`);
      ['updDot', 'navUpd', 'sideUpd'].forEach(id => { const el = $(id); if (el) el.style.display = ''; });
      const t = $('updTitle'); if (t) t.textContent = `发现新版本 v${data.version}`;
      const notes = $('updNotes') || document.querySelector('#updMask .upd-notes, #updMask p');
      if (notes && data.notes) notes.textContent = String(data.notes).replace(/<[^>]+>/g, '');
      const mask = $('updMask'); if (mask) mask.classList.add('on');
    }
    if (data.state === 'latest') setCheck('已是最新');
    if (data.state === 'downloading') {
      setCheck(`下载 ${data.percent || 0}%`);
      const bar = $('dlBar'), txt = $('dlTxt'), wrap = $('dlWrap'), acts = $('updActions');
      if (wrap) wrap.style.display = 'block'; if (acts) acts.style.display = 'none';
      if (bar) bar.style.width = (data.percent || 0) + '%';
      if (txt) txt.textContent = `正在下载更新包… ${data.percent || 0}%`;
    }
    if (data.state === 'downloaded') {
      setCheck('重启安装');
      const txt = $('dlTxt'); if (txt) txt.textContent = '下载完成，点立即更新重启安装';
      if (updNow) { updNow.textContent = '重启安装'; updNow.disabled = false; }
      const acts = $('updActions'); if (acts) acts.style.display = 'flex';
      const mask = $('updMask'); if (mask) mask.classList.add('on');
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
