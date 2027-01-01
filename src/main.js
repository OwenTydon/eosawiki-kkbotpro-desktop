const { app, BrowserWindow, ipcMain, shell, clipboard, safeStorage } = require('electron');
const { KookClient } = require('./kook-client');
const path = require('path');
const fs = require('fs');
let autoUpdater = null;
try { ({ autoUpdater } = require('electron-updater')); } catch (_) {}
let win = null;
const configPath = () => path.join(app.getPath('userData'), 'config.json');
function readConfig() {
  try { return JSON.parse(fs.readFileSync(configPath(), 'utf8')); }
  catch (_) { return { server: { baseUrl: '', talkChannelId: '' }, frequencies: { pullSeconds: 60, reportSeconds: 20, whitelistSeconds: 15, onlineSeconds: 30 }, updates: { autoCheck: true, popup: true, silentDownload: false, sidebarDot: true } }; }
}
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 980, minHeight: 680,
    frame: false, backgroundColor: '#0b0f14', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  if (autoUpdater && app.isPackaged && readConfig().updates?.autoCheck !== false) {
    autoUpdater.autoDownload = !!readConfig().updates?.silentDownload;
    autoUpdater.checkForUpdates().catch(err => win?.webContents.send('update:status', { state: 'error', message: String(err?.message || err) }));
  }
}
function sendUpdate(state, extra = {}) { win?.webContents.send('update:status', { state, ...extra }); }
if (autoUpdater) {
  // 内置公开只读更新源：仓库公开后无需令牌即可读 Release 的 latest.yml
  try { autoUpdater.setFeedURL({ provider: 'github', owner: 'OwenTydon', repo: 'eosawiki-kkbotpro-desktop', releaseType: 'release' }); } catch (_) {}
  autoUpdater.autoInstallOnAppQuit = false; // 只在用户点一键更新、下载完成后静默安装
  autoUpdater.on('checking-for-update', () => sendUpdate('checking'));
  autoUpdater.on('update-available', info => sendUpdate('available', { version: info.version, notes: Array.isArray(info.releaseNotes) ? info.releaseNotes.map(n => n.note || '').join('\n\n') : (info.releaseNotes || '') }));
  autoUpdater.on('update-not-available', info => sendUpdate('latest', { version: info.version }));
  autoUpdater.on('download-progress', p => sendUpdate('downloading', { percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', info => sendUpdate('downloaded', { version: info.version }));
  autoUpdater.on('error', err => sendUpdate('error', { message: String(err?.message || err) }));
}
ipcMain.handle('window:minimize', () => win?.minimize());
ipcMain.handle('window:toggle-maximize', () => { if (!win) return false; win.isMaximized() ? win.unmaximize() : win.maximize(); return win.isMaximized(); });
ipcMain.handle('window:close', () => win?.close());
ipcMain.handle('clipboard:write', (_e, text) => { clipboard.writeText(String(text || '')); return true; });
ipcMain.handle('config:get', () => readConfig());
ipcMain.handle('config:set', (_e, cfg) => { fs.mkdirSync(path.dirname(configPath()), { recursive: true }); fs.writeFileSync(configPath(), JSON.stringify(cfg || {}, null, 2)); return true; });
ipcMain.handle('update:check', async () => {
  if (!app.isPackaged) return { state: 'dev', message: '开发模式未接 GitHub Releases，正式打包后检查更新' };
  if (!autoUpdater) return { state: 'error', message: '更新组件未加载' };
  try { const r = await autoUpdater.checkForUpdates(); return { state: 'checking', version: r?.updateInfo?.version || app.getVersion() }; }
  catch (err) { return { state: 'error', message: String(err?.message || err) }; }
});
ipcMain.handle('update:download', async () => { if (autoUpdater && app.isPackaged) await autoUpdater.downloadUpdate(); return true; });
// 静默后台原路径更新：不弹 Setup，装完自动重启
ipcMain.handle('update:install', () => { if (autoUpdater && app.isPackaged) autoUpdater.quitAndInstall(true, true); return true; });
ipcMain.handle('app:version', () => app.getVersion());
let kook = null;
function ensureKook() {
  if (!kook) kook = new KookClient(app, safeStorage, data => win?.webContents.send('kook:event', data));
  return kook;
}
ipcMain.handle('settings:status', () => ensureKook().settingsStatus());
ipcMain.handle('settings:save', (_e, input) => ensureKook().saveSettings(input || {}));
ipcMain.handle('kook:status', () => ({ hasToken: ensureKook().hasToken(), gateway: !!ensureKook().wsAlive }));
ipcMain.handle('kook:setToken', (_e, t) => ensureKook().validateAndSetToken(t));
ipcMain.handle('kook:directory', () => ensureKook().directory());
ipcMain.handle('kook:talk', (_e, ch) => ensureKook().talkRead(ch));
ipcMain.handle('kook:publishConfig', (_e, cfg, ch, msgId) => ensureKook().publishConfig(cfg, ch, msgId));
ipcMain.handle('kook:uploadImage', (_e, dataUrl, name) => ensureKook().uploadImage(dataUrl, name));
ipcMain.handle('kook:uploadImage', (_e, dataUrl, name) => ensureKook().uploadImage(dataUrl, name));
ipcMain.handle('kook:command', (_e, cmd, ch) => ensureKook().publishCommand(cmd, ch));
app.whenReady().then(() => { createWindow(); const k = ensureKook(); if (k.hasToken()) k.connectGateway(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
