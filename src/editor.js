const $ = (s) => document.querySelector(s);
let cfg = {};
const base = (p) => (p ? p.split(/[\\/]/).pop() : '');

function paint() {
  document.querySelectorAll('[data-k]').forEach((el) => {
    const v = cfg[el.dataset.k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = String(v ?? '');
  });
  document.querySelectorAll('#theme button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.theme));
  document.querySelectorAll('#blur button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.blur));
  $('#imgname').textContent = cfg.imagePath ? base(cfg.imagePath) : 'iMac Pro (built in)';
  $('#blurname').textContent = cfg.blurImage ? base(cfg.blurImage) : '–';
  $('#blurpick').style.display = cfg.blur === 'custom' ? 'flex' : 'none';
}
async function save(patch) { cfg = await window.aboutMac.set(patch); paint(); }

let timer = null;
document.querySelectorAll('[data-k]').forEach((el) => {
  const k = el.dataset.k;
  if (el.type === 'checkbox') el.addEventListener('change', () => save({ [k]: el.checked }));
  else el.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => save({ [k]: el.dataset.num ? parseFloat(el.value) : el.value }), 120);
  });
});
document.querySelectorAll('#theme button').forEach((b) => b.addEventListener('click', () => save({ theme: b.dataset.v })));
document.querySelectorAll('#blur button').forEach((b) => b.addEventListener('click', () => save({ blur: b.dataset.v })));
$('#imgpick').onclick = async () => { const p = await window.aboutMac.pick('model'); if (p) save({ imagePath: p }); };
$('#imgreset').onclick = () => save({ imagePath: '' });
$('#blurbtn').onclick = async () => { const p = await window.aboutMac.pick('blur'); if (p) save({ blurImage: p, blur: 'custom' }); };
$('#reset').onclick = async () => { cfg = await window.aboutMac.reset(); paint(); };
$('#open').onclick = () => window.aboutMac.openOther();
window.aboutMac.config().then((c) => { cfg = c; paint(); });
