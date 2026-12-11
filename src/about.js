const $ = (id) => document.getElementById(id);
const win = $('win');
let cfg = null, wp = null, wpDim = null, disp = { x: 0, y: 0, w: screen.width, h: screen.height }, scale = 1;

function fmtMac(s) { return s; }

function render() {
  if (!cfg) return;
  $('name').textContent = cfg.modelName;
  $('year').textContent = cfg.modelYear;
  $('year').style.display = cfg.modelYear ? '' : 'none';
  $('cr').textContent = cfg.copyright;
  const rows = [[cfg.cpuLabel, cfg.cpu]];
  if (cfg.showGraphics) rows.push(['Graphics', cfg.graphics]);
  rows.push(['Memory', cfg.memory]);
  if (cfg.showDisk) rows.push(['Startup disk', cfg.disk]);
  rows.push(['Serial number', cfg.serial], ['macOS', cfg.macos]);
  const box = $('rows'); box.innerHTML = '';
  for (const [l, v] of rows) {
    const a = document.createElement('div'); a.className = 'l'; a.textContent = l;
    const b = document.createElement('div'); b.className = 'v'; b.textContent = v;
    box.append(a, b);
  }
  // Tahoe layout is 439px tall with 4 rows; every extra row adds one 14px line.
  const H = 439 + (rows.length - 4) * 14;
  document.documentElement.style.setProperty('--H', H + 'px');
  window.aboutMac.resize(H);
  scale = cfg.scale || 1;
  syncBlur();
}

function syncBlur() {
  const el = document.querySelector('.blur');
  if (!wp || !wpDim) { el.style.backgroundImage = 'none'; return; }
  el.style.backgroundImage = 'url("' + wp + '")';
  // "cover" fit of the wallpaper on the monitor the window is on (DIP -> CSS px)
  const k = Math.max(disp.w / wpDim.w, disp.h / wpDim.h);
  const sw = wpDim.w * k, sh = wpDim.h * k;
  const ox = (disp.w - sw) / 2, oy = (disp.h - sh) / 2;
  const cx = (window.screenX - disp.x) / scale + 24, cy = (window.screenY - disp.y) / scale + 24; // card origin on this monitor
  el.style.backgroundSize = (sw / scale) + 'px ' + (sh / scale) + 'px';
  el.style.backgroundPosition = (ox / scale - cx + 140) + 'px ' + (oy / scale - cy + 140) + 'px';
}
let lx = null, ly = null;
(function poll() {
  if (window.screenX !== lx || window.screenY !== ly) { lx = window.screenX; ly = window.screenY; syncBlur(); }
  requestAnimationFrame(poll);
})();

window.aboutMac.on('state', (s) => {
  cfg = s.config;
  win.classList.toggle('dark', s.dark); win.classList.toggle('light', !s.dark);
  render();
});
window.aboutMac.on('assets', (a) => {
  $('model').src = a.image || 'assets/imacpro.png';
  if (a.wallpaper) {
    const im = new Image();
    im.onload = () => { wp = a.wallpaper; wpDim = { w: im.naturalWidth, h: im.naturalHeight }; syncBlur(); };
    im.src = a.wallpaper;
  } else { wp = null; wpDim = null; syncBlur(); }
});
window.aboutMac.on('display', (d) => { disp = d; syncBlur(); });
window.aboutMac.on('focus', (f) => win.classList.toggle('focus', f));
win.classList.add('focus');
$('close').addEventListener('click', () => window.aboutMac.close());
$('more').addEventListener('click', () => window.aboutMac.moreInfo());
