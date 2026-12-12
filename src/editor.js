const $ = (s) => document.querySelector(s);
let cfg = {};
let templates = [];
const base = (p) => (p ? p.split(/[\\/]/).pop() : '');
const BUILTIN_LABELS = { imacpro: 'iMac Pro (2017)', macpro: 'Mac Pro (2019)' };

function paint() {
  document.querySelectorAll('[data-k]').forEach((el) => {
    const v = cfg[el.dataset.k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = String(v ?? '');
  });
  document.querySelectorAll('#theme button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.theme));
  document.querySelectorAll('#blur button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.blur));
  $('#imgname').textContent = cfg.imagePath ? base(cfg.imagePath) : `${cfg.templateId === 'macpro' ? 'Mac Pro' : 'iMac Pro'} (built in)`;
  $('#blurname').textContent = cfg.blurImage ? base(cfg.blurImage) : '–';
  $('#blurpick').style.display = cfg.blur === 'custom' ? 'flex' : 'none';
  const selected = templates.find(t => t.id === cfg.templateId);
  $('#templateSelect').value = selected ? selected.id : 'imacpro';
  const customCount = templates.filter(t => !t.builtin).length;
  $('#slotcount').textContent = `${customCount} / 15 custom`;
  $('#saveTemplate').disabled = customCount >= 15;
  $('#deleteTemplate').disabled = !selected || selected.builtin;
}
function paintTemplates() {
  const select = $('#templateSelect');
  const selected = cfg.templateId;
  select.innerHTML = '';
  const builtins = document.createElement('optgroup');
  builtins.label = 'Base templates';
  templates.filter(t => t.builtin).forEach(t => {
    const option = document.createElement('option');
    option.value = t.id; option.textContent = t.name; builtins.append(option);
  });
  select.append(builtins);
  const custom = document.createElement('optgroup');
  custom.label = 'Your custom templates';
  templates.filter(t => !t.builtin).forEach(t => {
    const option = document.createElement('option');
    option.value = t.id; option.textContent = t.name; custom.append(option);
  });
  if (custom.children.length) select.append(custom);
  select.value = templates.some(t => t.id === selected) ? selected : 'imacpro';
  paint();
}
async function refreshTemplates() {
  templates = await window.aboutMac.templates();
  paintTemplates();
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
$('#templateSelect').addEventListener('change', async () => {
  cfg = await window.aboutMac.loadTemplate($('#templateSelect').value);
  paint();
});
$('#saveTemplate').onclick = async () => {
  const name = window.prompt('Name this custom template (up to 40 characters):');
  if (name === null || !name.trim()) return;
  try { templates = await window.aboutMac.saveTemplate(name); paintTemplates(); }
  catch (e) { window.alert(e.message || 'Could not save this template.'); }
};
$('#deleteTemplate').onclick = async () => {
  const id = $('#templateSelect').value;
  const item = templates.find(t => t.id === id);
  if (!item || item.builtin) return;
  if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
  templates = await window.aboutMac.deleteTemplate(id);
  cfg.templateId = 'imacpro';
  cfg = await window.aboutMac.loadTemplate('imacpro');
  paintTemplates();
};
$('#imgpick').onclick = async () => { const p = await window.aboutMac.pick('model'); if (p) save({ imagePath: p }); };
$('#imgreset').onclick = () => save({ imagePath: '' });
$('#blurbtn').onclick = async () => { const p = await window.aboutMac.pick('blur'); if (p) save({ blurImage: p, blur: 'custom' }); };
$('#reset').onclick = async () => { cfg = await window.aboutMac.reset(); await refreshTemplates(); };
$('#open').onclick = () => window.aboutMac.openOther();
Promise.all([window.aboutMac.config(), window.aboutMac.templates()]).then(([c, t]) => {
  cfg = c; templates = t; paintTemplates();
});
