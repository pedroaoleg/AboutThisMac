const { app, BrowserWindow, ipcMain, nativeTheme, screen, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFileSync, spawn } = require('child_process');

const exeName = path.basename(process.execPath).toLowerCase();
const MODE = process.argv.includes('--editor') || exeName.includes('editor') ? 'editor' : 'about';
let APPDATA;
try { APPDATA = app.getPath('appData'); }
catch { APPDATA = process.env.APPDATA || require('os').homedir(); }
const DIR = path.join(APPDATA, 'AboutThisMac');
const CFG = path.join(DIR, 'aboutmac.json');
const TEMPLATES_FILE = path.join(DIR, 'templates.json');
fs.mkdirSync(DIR, { recursive: true });
app.setPath('userData', path.join(DIR, 'aboutmac-' + MODE + '-data'));

const APPEARANCE_DEFAULTS = {
  theme: 'auto', blur: 'auto', blurImage: '', scale: 1
};
const TEMPLATES = {
  imacpro: {
    templateId: 'imacpro', modelName: 'iMac Pro', modelYear: '2017',
    cpuLabel: 'Processor', cpu: '3,5 GHz Intel Core Processor',
    showGraphics: true, graphics: 'AMD Radeon RX 6800 XT 16GB',
    memory: '32 GB 3200 MHz DDR4', showDisk: true, disk: 'Macintosh HD',
    serial: 'C02V90X8HX87', macos: 'Tahoe 26.7.2', copyright: '1983-2026',
    imagePath: ''
  },
  macpro: {
    templateId: 'macpro', modelName: 'Mac Pro', modelYear: '2019',
    cpuLabel: 'Processor', cpu: '3,4 GHz Ryzen 7 5700X',
    showGraphics: true, graphics: 'NVIDIA Geforce RTX 5060 8GB',
    memory: '16GB 3200 MHz DDR4', showDisk: true, disk: 'Macintosh HD',
    serial: 'C02X94K7L7X1', macos: 'Tahoe 26.7.2', copyright: '1983-2026',
    imagePath: ''
  }
};
const DEFAULTS = { ...TEMPLATES.imacpro, ...APPEARANCE_DEFAULTS };
function readConfig() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(CFG, 'utf8')) }; }
  catch { return { ...DEFAULTS }; }
}
function writeConfig(c) { fs.writeFileSync(CFG, JSON.stringify(c, null, 2)); }
function readCustomTemplates() {
  try {
    const parsed = JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
  } catch { return []; }
}
function writeCustomTemplates(items) {
  fs.writeFileSync(TEMPLATES_FILE, JSON.stringify(items.slice(0, 15), null, 2));
}
function publicTemplates() {
  return [
    { id: 'imacpro', name: 'iMac Pro (2017)', builtin: true },
    { id: 'macpro', name: 'Mac Pro (2019)', builtin: true },
    ...readCustomTemplates().map(t => ({ id: t.id, name: t.name, builtin: false }))
  ];
}
function mimeOf(b) {
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp';
  if (b.slice(0, 4).toString() === 'RIFF') return 'image/webp';
  return 'image/jpeg';
}
const cache = new Map();
function dataUrl(p) {
  if (!p) return null;
  try {
    const st = fs.statSync(p); const key = p + st.mtimeMs;
    if (cache.has(key)) return cache.get(key);
    const b = fs.readFileSync(p);
    const u = 'data:' + mimeOf(b) + ';base64,' + b.toString('base64');
    cache.clear(); cache.set(key, u); return u;
  } catch { return null; }
}
function windowsWallpaper() {
  const t = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
  if (fs.existsSync(t)) return t;
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { encoding: 'utf8' });
    const m = out.match(/WallPaper\s+REG_SZ\s+(.+)/i);
    if (m && fs.existsSync(m[1].trim())) return m[1].trim();
  } catch {}
  return null;
}
let win = null;
const M = 24;
const CARD_W = 259;
function isDark(c) { return c.theme === 'dark' || (c.theme === 'auto' && nativeTheme.shouldUseDarkColors); }
function assets(c) {
  let wp = null;
  if (c.blur === 'auto') wp = dataUrl(windowsWallpaper());
  else if (c.blur === 'custom') wp = dataUrl(c.blurImage);
  const imageTemplate = c.baseTemplateId || c.templateId;
  const fallback = path.join(__dirname, 'src', 'assets', imageTemplate === 'macpro' ? 'macpro.png' : 'imacpro.png');
  return { wallpaper: wp, image: dataUrl(c.imagePath) || dataUrl(fallback) };
}
function pushAll() {
  if (!win || win.isDestroyed()) return;
  const c = readConfig();
  win.webContents.send('state', { config: c, dark: isDark(c) });
  win.webContents.send('assets', assets(c));
  applySize(c, lastCardH);
}
function pushDisplay() {
  if (!win || win.isDestroyed()) return;
  const b = win.getBounds();
  const d = screen.getDisplayMatching(b);
  win.webContents.send('display', { x: d.bounds.x, y: d.bounds.y, w: d.bounds.width, h: d.bounds.height });
}
let lastCardH = 439;
function applySize(c, h) {
  if (!win || MODE !== 'about') return;
  const s = c.scale || 1;
  win.webContents.setZoomFactor(s);
  const w = Math.round((CARD_W + 2 * M) * s), hh = Math.round((h + 2 * M) * s);
  const [cw, ch] = win.getContentSize();
  if (cw !== w || ch !== hh) win.setContentSize(w, hh);
}
function create() {
  const c = readConfig();
  if (MODE === 'about') {
    const s = c.scale || 1;
    win = new BrowserWindow({
      width: Math.round((CARD_W + 2 * M) * s), height: Math.round((439 + 2 * M) * s),
      useContentSize: true, transparent: true, frame: false, resizable: false,
      maximizable: false, minimizable: true, fullscreenable: false, hasShadow: false,
      skipTaskbar: false, title: 'About This Mac', backgroundColor: '#00000000',
      show: !process.env.ATM_SHOT, paintWhenInitiallyHidden: true,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false }
    });
    win.loadFile(path.join(__dirname, 'src', 'about.html'));
    win.on('move', pushDisplay);
    win.on('focus', () => win.webContents.send('focus', true));
    win.on('blur', () => win.webContents.send('focus', false));
  } else {
    win = new BrowserWindow({
      width: 640, height: 900, minWidth: 540, minHeight: 650, title: 'About This Mac – Editor',
      autoHideMenuBar: true, backgroundColor: isDark(c) ? '#1e1e20' : '#f5f5f7',
      show: !process.env.ATM_SHOT, paintWhenInitiallyHidden: true,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false }
    });
    win.setMenu(null);
    win.loadFile(path.join(__dirname, 'src', 'editor.html'));
  }
  win.webContents.on('did-finish-load', () => { pushAll(); pushDisplay(); });
  win.on('closed', () => { win = null; });
}
let t = null;
fs.watchFile(CFG, { interval: 300 }, () => { clearTimeout(t); t = setTimeout(pushAll, 80); });
nativeTheme.on('updated', pushAll);

ipcMain.handle('config', () => readConfig());
ipcMain.handle('templates', () => publicTemplates());
ipcMain.handle('set', (e, patch) => {
  const c = { ...readConfig(), ...patch };
  writeConfig(c); pushAll(); return c;
});
ipcMain.handle('load-template', (e, id) => {
  const current = readConfig();
  let next;
  if (TEMPLATES[id]) {
    next = { ...TEMPLATES[id], baseTemplateId: id, ...Object.fromEntries(Object.keys(APPEARANCE_DEFAULTS).map(k => [k, current[k] ?? APPEARANCE_DEFAULTS[k]])) };
  } else {
    const saved = readCustomTemplates().find(t => t.id === id);
    if (!saved) throw new Error('Template not found.');
    next = { ...DEFAULTS, ...saved.config };
  }
  writeConfig(next); pushAll(); return next;
});
ipcMain.handle('save-template', (e, payload) => {
  // Accept the old string argument as well as { name, id } from the editor.
  const name = typeof payload === 'string' ? payload : payload?.name;
  const updateId = typeof payload === 'object' && payload ? payload.id : null;
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!cleanName) throw new Error('Enter a template name.');

  const items = readCustomTemplates();
  const existingIndex = updateId ? items.findIndex(t => t.id === updateId) : -1;
  if (updateId && existingIndex < 0) throw new Error('The selected custom template no longer exists.');
  if (existingIndex < 0 && items.length >= 15) {
    throw new Error('You have reached the 15 custom template limit.');
  }

  const current = readConfig();
  const id = existingIndex >= 0
    ? updateId
    : 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  const config = {
    ...current,
    baseTemplateId: current.baseTemplateId || (current.templateId === 'macpro' ? 'macpro' : 'imacpro'),
    templateId: id
  };
  const entry = { id, name: cleanName, config };

  if (existingIndex >= 0) items[existingIndex] = entry;
  else items.push(entry);

  writeCustomTemplates(items);
  writeConfig(config);
  pushAll();
  return { templates: publicTemplates(), config };
});
ipcMain.handle('delete-template', (e, id) => {
  const items = readCustomTemplates().filter(t => t.id !== id);
  writeCustomTemplates(items);
  const current = readConfig();
  if (current.templateId === id) {
    const fallback = { ...TEMPLATES.imacpro, ...Object.fromEntries(
      Object.keys(APPEARANCE_DEFAULTS).map(k => [k, current[k] ?? APPEARANCE_DEFAULTS[k]])
    ) };
    writeConfig(fallback);
    pushAll();
  }
  return publicTemplates();
});
ipcMain.handle('reset', () => { writeConfig({ ...DEFAULTS }); pushAll(); return { ...DEFAULTS }; });
ipcMain.handle('pick', async (e, kind) => {
  const r = await dialog.showOpenDialog(win, {
    title: kind === 'model' ? 'Choose a model image' : 'Choose a background image',
    properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }]
  });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.on('resize', (e, h) => { lastCardH = h; applySize(readConfig(), h); });
ipcMain.on('close', () => app.quit());
ipcMain.on('moreinfo', () => shell.openExternal('ms-settings:about'));
ipcMain.on('open-other', () => {
  const other = path.join(path.dirname(process.execPath), MODE === 'editor' ? 'AboutThisMac.exe' : 'AboutThisMacEditor.exe');
  try { spawn(other, [], { detached: true, stdio: 'ignore' }).unref(); } catch {}
});
if (MODE === 'about' && !app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(create);
  app.on('window-all-closed', () => app.quit());
}
if (process.env.ATM_SHOT) {
  setTimeout(() => app.exit(1), 8000);
  app.on('browser-window-created', (e, w) => {
    w.webContents.on('did-finish-load', () => setTimeout(async () => {
      const img = await w.webContents.capturePage();
      fs.writeFileSync(process.env.ATM_SHOT, img.toPNG()); app.exit(0);
    }, 1800));
  });
}
