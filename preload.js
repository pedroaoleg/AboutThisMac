const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aboutMac', {
  config: () => ipcRenderer.invoke('config'),
  templates: () => ipcRenderer.invoke('templates'),
  loadTemplate: (id) => ipcRenderer.invoke('load-template', id),
  saveTemplate: (name) => ipcRenderer.invoke('save-template', name),
  deleteTemplate: (id) => ipcRenderer.invoke('delete-template', id),
  set: (p) => ipcRenderer.invoke('set', p),
  reset: () => ipcRenderer.invoke('reset'),
  pick: (k) => ipcRenderer.invoke('pick', k),
  resize: (h) => ipcRenderer.send('resize', h),
  close: () => ipcRenderer.send('close'),
  moreInfo: () => ipcRenderer.send('moreinfo'),
  openOther: () => ipcRenderer.send('open-other'),
  on: (ch, cb) => ipcRenderer.on(ch, (e, d) => cb(d))
});
