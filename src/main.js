const { app, BrowserWindow, ipcMain, shell, clipboard } = require('electron');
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
  autoUpdater.on('checking-for-update', () => sendUpdate('checking'));
  autoUpdater.on('update-available', info => sendUpdate('available', { version: info.version, notes: info.releaseNotes || '' }));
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
ipcMain.handle('update:install', () => { if (autoUpdater && app.isPackaged) autoUpdater.quitAndInstall(); return true; });
ipcMain.handle('app:version', () => app.getVersion());
app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
