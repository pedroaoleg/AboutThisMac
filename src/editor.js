const $ = (s) => document.querySelector(s);
let cfg = {};
let templates = [];
const base = (p) => (p ? p.split(/[\\/]/).pop() : '');

function paint() {
  document.querySelectorAll('[data-k]').forEach((el) => {
    const v = cfg[el.dataset.k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el) el.value = String(v ?? '');
  });
  document.querySelectorAll('#theme button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.theme));
  document.querySelectorAll('#blur button').forEach((b) => b.classList.toggle('on', b.dataset.v === cfg.blur));
  $('#imgname').textContent = cfg.imagePath ? base(cfg.imagePath) : `${templates.find(t => t.id === (cfg.baseTemplateId || cfg.templateId))?.name || 'iMac Pro'} (built in)`;
  $('#blurname').textContent = cfg.blurImage ? base(cfg.blurImage) : '–';
  $('#blurpick').style.display = cfg.blur === 'custom' ? 'flex' : 'none';
  const selected = templates.find(t => t.id === cfg.templateId);
  $('#templateSelect').value = selected ? selected.id : 'imacpro';
  const customCount = templates.filter(t => !t.builtin).length;
  $('#slotcount').textContent = `${customCount} / 15 custom`;
  const isCustom = !!selected && !selected.builtin;
  $('#saveTemplate').disabled = !isCustom && customCount >= 15;
  $('#saveTemplate').textContent = isCustom ? 'Save changes to selected template' : 'Save current as custom…';
  $('#deleteTemplate').disabled = !isCustom;
}
function paintTemplates() {
  const select = $('#templateSelect');
  const selected = cfg.templateId;
  select.innerHTML = '';
  const groups = {};
  templates.filter(t => t.builtin).forEach(t => {
    if (!groups[t.group]) {
      groups[t.group] = document.createElement('optgroup');
      groups[t.group].label = t.group;
      select.append(groups[t.group]);
    }
    const option = document.createElement('option');
    option.value = t.id; option.textContent = t.name; groups[t.group].append(option);
  });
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
// Electron does not support window.prompt(), so ask for the name in a <dialog>.
function askName(label, initial) {
  const dialog = $('#nameDialog');
  const input = $('#nameInput');
  $('#nameLabel').textContent = label;
  input.value = initial;
  dialog.returnValue = '';
  dialog.showModal();
  input.select();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok' ? input.value : null), { once: true });
  });
}
$('#saveTemplate').onclick = async () => {
  const selected = templates.find(t => t.id === $('#templateSelect').value);
  const updating = !!selected && !selected.builtin;
  const promptText = updating
    ? 'Name this saved template (up to 40 characters):'
    : 'Name this custom template (up to 40 characters):';
  const name = await askName(promptText, updating ? selected.name : '');
  if (name === null || !name.trim()) return;

  const button = $('#saveTemplate');
  button.disabled = true;
  try {
    const result = await window.aboutMac.saveTemplate({
      name: name.trim(),
      id: updating ? selected.id : null
    });
    // Refresh both pieces of state. Previously only the list was refreshed,
    // leaving cfg.templateId pointing at the old template, so the new entry
    // was not selected in the dropdown after saving.
    cfg = result.config || await window.aboutMac.config();
    templates = result.templates || await window.aboutMac.templates();
    paintTemplates();
  } catch (e) {
    window.alert(e.message || 'Could not save this template.');
  } finally {
    paint();
  }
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
