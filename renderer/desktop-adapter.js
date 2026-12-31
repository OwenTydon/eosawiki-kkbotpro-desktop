/* 桌面外壳适配层：界面与预览 1:1，功能逻辑照搬；仅窗口控制、剪贴板、真实更新检查走 Electron。
   真实服务器接口留配置位（config/config.example.json），未配置时保持预览演示数据并明确标注未实测。
   不硬编码机器人 token / txAdmin 密码 / 对接密钥；本地加密保险箱按主人要求先不做。 */
(function () {
  if (!window.kkDesktop) return;
  document.documentElement.dataset.desktop = 'electron';
  const byLabel = label => document.querySelector(`[aria-label="${label}"]`);
  const bind = (label, fn) => { const el = byLabel(label); if (el) el.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); fn(); }, true); };
  bind('最小化', () => window.kkDesktop.minimize());
  bind('最大化', () => window.kkDesktop.toggleMaximize());
  bind('关闭', () => window.kkDesktop.close());
  // 检查更新：拦截预览演示弹窗，改走 GitHub Releases（electron-updater）
  const checkBtn = document.getElementById('checkBtn');
  const checkTxt = document.getElementById('checkTxt');
  const setCheck = t => { if (checkTxt) checkTxt.textContent = t; };
  async function doCheck() {
    setCheck('检查中…');
    try {
      const r = await window.kkDesktop.checkUpdate();
      if (r.state === 'dev') setCheck('开发模式');
      else if (r.state === 'error') setCheck('检查失败');
      else setCheck('检查更新');
      if (r.message) console.info('[update]', r.message);
    } catch (_) { setCheck('检查失败'); }
    setTimeout(() => setCheck('检查更新'), 2600);
  }
  if (checkBtn) checkBtn.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); doCheck(); }, true);
  window.kkDesktop.onUpdateStatus(data => {
    if (!data) return;
    if (data.state === 'available') { setCheck(`新版 v${data.version}`); const dot = document.getElementById('updDot'); if (dot) dot.style.display = ''; }
    if (data.state === 'latest') setCheck('已是最新');
    if (data.state === 'downloading') setCheck(`下载 ${data.percent || 0}%`);
    if (data.state === 'downloaded') setCheck('重启安装');
    if (data.state === 'error') setCheck('检查失败');
  });
  // 密钥点击复制走系统剪贴板（无前缀逻辑保持预览原样）
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[aria-label="点击复制完整密钥"]');
    if (t && t.textContent) window.kkDesktop.copyText(t.textContent.trim()).catch(() => {});
  }, true);
  window.kkDesktop.version().then(v => {
    const tag = document.getElementById('verTag');
    if (tag && v) tag.textContent = 'v' + v;
  }).catch(() => {});
})();
