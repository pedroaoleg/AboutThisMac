const { app, BrowserWindow, ipcMain, nativeTheme, screen, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFileSync, spawn } = require('child_process');

// ---- which program are we? (exe name decides; flags are for dev) ----
const exeName = path.basename(process.execPath).toLowerCase();
const MODE = process.argv.includes('--editor') || exeName.includes('editor') ? 'editor' : 'about';

let APPDATA;
try { APPDATA = app.getPath('appData'); }
catch { APPDATA = process.env.APPDATA || require('os').homedir(); }
const DIR = path.join(APPDATA, 'AboutThisMac');
const CFG = path.join(DIR, 'aboutmac.json');
fs.mkdirSync(DIR, { recursive: true });
app.setPath('userData', path.join(DIR, 'aboutmac-' + MODE + '-data'));

const DEFAULTS = {
  modelName: 'iMac Pro', modelYear: '2017',
  cpuLabel: 'Processor', cpu: '3,5 GHz Intel Core Processor',
  showGraphics: true, graphics: 'AMD Radeon RX 6800 XT 16GB',
  memory: '32 GB 3200 MHz DDR4',
  showDisk: true, disk: 'Macintosh HD',
  serial: 'C02V90X8HX87',
  macos: 'Tahoe 26.7.2',
  copyright: '1983-2026',
  theme: 'auto',            // light | dark | auto (follow Windows)
  blur: 'auto',             // auto (Windows wallpaper) | custom | none
  blurImage: '',
  imagePath: '',            // custom model image ('' = built-in iMac Pro)
  scale: 1
};

function readConfig() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(CFG, 'utf8')) }; }
  catch { return { ...DEFAULTS }; }
}
function writeConfig(c) { fs.writeFileSync(CFG, JSON.stringify(c, null, 2)); }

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
const M = 24; // transparent margin for the drop shadow
const CARD_W = 259;

function isDark(c) { return c.theme === 'dark' || (c.theme === 'auto' && nativeTheme.shouldUseDarkColors); }
function assets(c) {
  let wp = null;
  if (c.blur === 'auto') wp = dataUrl(windowsWallpaper());
  else if (c.blur === 'custom') wp = dataUrl(c.blurImage);
  return { wallpaper: wp, image: dataUrl(c.imagePath) };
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
      width: 560, height: 760, minWidth: 520, minHeight: 560, title: 'About This Mac – Editor',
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

// live update when the editor saves
let t = null;
fs.watchFile(CFG, { interval: 300 }, () => { clearTimeout(t); t = setTimeout(pushAll, 80); });
nativeTheme.on('updated', pushAll);

ipcMain.handle('config', () => readConfig());
ipcMain.handle('set', (e, patch) => {
  const c = { ...readConfig(), ...patch };
  writeConfig(c); pushAll(); return c;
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
  try { spawn(other, [], { detached: true, stdio: 'ignore' }).unref(); }
  catch { /* dev mode: ignore */ }
});

if (MODE === 'about' && !app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(create);
  app.on('window-all-closed', () => app.quit());
}

// dev-only: ATM_SHOT=/path.png screenshots the window and exits
if (process.env.ATM_SHOT) {
  setTimeout(() => app.exit(1), 8000);
  app.on('browser-window-created', (e, w) => {
    w.webContents.on('did-finish-load', () => setTimeout(async () => {
      const img = await w.webContents.capturePage();
      fs.writeFileSync(process.env.ATM_SHOT, img.toPNG()); app.exit(0);
    }, 1800));
  });
}
