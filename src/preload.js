const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kkDesktop', {
  isDesktop: true,
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  copyText: text => ipcRenderer.invoke('clipboard:write', text),
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: cfg => ipcRenderer.invoke('config:set', cfg),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  version: () => ipcRenderer.invoke('app:version'),
  onUpdateStatus: cb => ipcRenderer.on('update:status', (_e, data) => cb(data)),
  settingsStatus: () => ipcRenderer.invoke('settings:status'),
  settingsSave: input => ipcRenderer.invoke('settings:save', input),
  kookStatus: () => ipcRenderer.invoke('kook:status'),
  kookSetToken: t => ipcRenderer.invoke('kook:setToken', t),
  kookDirectory: () => ipcRenderer.invoke('kook:directory'),
  kookTalk: ch => ipcRenderer.invoke('kook:talk', ch),
  kookPublishConfig: (cfg, ch, msgId) => ipcRenderer.invoke('kook:publishConfig', cfg, ch, msgId),
  kookSend: (ch, type, content) => ipcRenderer.invoke('kook:send', ch, type, content),
  onKookEvent: cb => ipcRenderer.on('kook:event', (_e, data) => cb(data))
});
