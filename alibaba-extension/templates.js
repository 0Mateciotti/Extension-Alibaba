const DEFAULT_TEMPLATE_BODY = `Hola,

Mi nombre es {nombre} y represento a {empresa}, empresa ubicada en {pais}.
Dirección: {direccion}

Estamos interesados en su producto y nos gustaría obtener información sobre precios y condiciones.

Le agradecería nos indique:
- Precio unitario para una orden de {cantidad}
- Cantidad mínima de pedido (MOQ)
- Tiempo de entrega estimado
- Términos de pago aceptados
- ¿Ofrecen muestras? ¿A qué costo?

Puede contactarme también por:
📧 Email: {email}
📱 WhatsApp/Tel: {telefono}

Quedamos a la espera de su respuesta.

Saludos,
{nombre}
{empresa}`;

const FACTORY_DEFAULTS = [
  { id: 1, name: 'Consulta general de precio', body: DEFAULT_TEMPLATE_BODY },
  {
    id: 2,
    name: 'Solicitud de muestra',
    body: `Hola,

Soy {nombre} de {empresa} ({pais}).

Estamos evaluando su producto para una futura orden de {cantidad} y nos gustaría solicitar una muestra.

¿Podría indicarnos:
- Costo de la muestra
- Tiempo de envío a {pais}
- Precio para orden regular de {cantidad}

Datos de contacto:
📧 {email}
📱 {telefono}
📍 {direccion}

Muchas gracias,
{nombre}`,
  },
  {
    id: 3,
    name: 'Consulta rápida MOQ y precio',
    body: `Hola,

¿Cuál es el MOQ y precio unitario para {cantidad}?

Empresa: {empresa} — {pais}
Contacto: {email} / {telefono}

Gracias, {nombre}`,
  },
];

// ─── State ────────────────────────────────────────────────────────────────────
let templates = [];
let activeTemplateId = null;
let selectedId = null;
let userConfig = {};

// ─── Load ─────────────────────────────────────────────────────────────────────
chrome.storage.local.get(['templates', 'activeTemplateId', 'userConfig'], (data) => {
  templates = data.templates && data.templates.length ? data.templates : FACTORY_DEFAULTS;
  activeTemplateId = data.activeTemplateId || templates[0].id;
  userConfig = data.userConfig || {};
  renderList();
  // Auto-select active template
  selectTemplate(activeTemplateId);
});

// ─── Render sidebar list ───────────────────────────────────────────────────────
function renderList() {
  const list = document.getElementById('template-list');
  list.innerHTML = '';
  templates.forEach(t => {
    const item = document.createElement('div');
    item.className = 'tpl-item' +
      (t.id === selectedId ? ' active' : '') +
      (t.id === activeTemplateId ? ' is-default' : '');
    item.dataset.id = t.id;
    item.innerHTML = `
      <span class="tpl-star">⭐</span>
      <span class="tpl-name">${escHtml(t.name)}</span>
    `;
    item.addEventListener('click', () => selectTemplate(t.id));
    list.appendChild(item);
  });
}

// ─── Select template ──────────────────────────────────────────────────────────
function selectTemplate(id) {
  selectedId = id;
  const tpl = templates.find(t => t.id === id);
  if (!tpl) return;

  document.getElementById('editor-empty').classList.add('hidden');
  document.getElementById('editor-form').classList.remove('hidden');
  document.getElementById('tpl-name').value = tpl.name;
  document.getElementById('tpl-body').value = tpl.body;

  // Active badge
  const badge = document.getElementById('active-badge');
  if (id === activeTemplateId) badge.classList.remove('hidden');
  else badge.classList.add('hidden');

  // Reset preview
  showEditMode();
  renderList();
}

// ─── Save ─────────────────────────────────────────────────────────────────────
document.getElementById('btn-save').addEventListener('click', () => {
  const idx = templates.findIndex(t => t.id === selectedId);
  if (idx === -1) return;
  templates[idx].name = document.getElementById('tpl-name').value.trim() || templates[idx].name;
  templates[idx].body = document.getElementById('tpl-body').value;
  chrome.storage.local.set({ templates }, () => {
    renderList();
    showToast('✓ Plantilla guardada');
  });
});

// ─── Set as active ────────────────────────────────────────────────────────────
document.getElementById('btn-set-active').addEventListener('click', () => {
  activeTemplateId = selectedId;
  chrome.storage.local.set({ activeTemplateId }, () => {
    document.getElementById('active-badge').classList.remove('hidden');
    renderList();
    showToast('⭐ Ahora es la plantilla activa');
  });
});

// ─── Delete ───────────────────────────────────────────────────────────────────
document.getElementById('btn-delete').addEventListener('click', () => {
  if (templates.length <= 1) { alert('Debe quedar al menos una plantilla.'); return; }
  const tpl = templates.find(t => t.id === selectedId);
  if (!confirm(`¿Eliminar "${tpl?.name}"?`)) return;
  templates = templates.filter(t => t.id !== selectedId);
  if (activeTemplateId === selectedId) activeTemplateId = templates[0].id;
  selectedId = null;
  chrome.storage.local.set({ templates, activeTemplateId }, () => {
    document.getElementById('editor-form').classList.add('hidden');
    document.getElementById('editor-empty').classList.remove('hidden');
    renderList();
  });
});

// ─── New template ─────────────────────────────────────────────────────────────
document.getElementById('btn-new').addEventListener('click', () => {
  const name = prompt('Nombre de la nueva plantilla:');
  if (!name || !name.trim()) return;
  const newId = Date.now();
  templates.push({ id: newId, name: name.trim(), body: '' });
  chrome.storage.local.set({ templates }, () => {
    renderList();
    selectTemplate(newId);
    document.getElementById('tpl-body').focus();
  });
});

// ─── Preview toggle ───────────────────────────────────────────────────────────
document.getElementById('toggle-edit').addEventListener('click', showEditMode);
document.getElementById('toggle-preview').addEventListener('click', showPreview);

function showEditMode() {
  document.getElementById('tpl-body').classList.remove('hidden');
  document.getElementById('preview-box').classList.add('hidden');
  document.getElementById('toggle-edit').classList.add('active');
  document.getElementById('toggle-preview').classList.remove('active');
}

function showPreview() {
  const body = document.getElementById('tpl-body').value;
  const preview = buildMessage(body, userConfig, '[nombre del producto]');
  document.getElementById('preview-box').textContent = preview;
  document.getElementById('tpl-body').classList.add('hidden');
  document.getElementById('preview-box').classList.remove('hidden');
  document.getElementById('toggle-preview').classList.add('active');
  document.getElementById('toggle-edit').classList.remove('active');
}

function buildMessage(template, cfg, productName) {
  return template
    .replace(/{nombre}/g,    cfg.name     || '{nombre}')
    .replace(/{empresa}/g,   cfg.company  || '{empresa}')
    .replace(/{pais}/g,      cfg.country  || '{pais}')
    .replace(/{email}/g,     cfg.email    || '{email}')
    .replace(/{telefono}/g,  cfg.phone    || '{telefono}')
    .replace(/{cantidad}/g,  cfg.quantity || '{cantidad}')
    .replace(/{direccion}/g, cfg.address  || '{direccion}')
    .replace(/{producto}/g,  productName);
}

// ─── Click variable to insert into cursor position ────────────────────────────
document.querySelectorAll('.variables-bar code').forEach(code => {
  code.addEventListener('click', () => {
    const textarea = document.getElementById('tpl-body');
    if (textarea.classList.contains('hidden')) return;
    const variable = code.textContent;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    textarea.value = val.slice(0, start) + variable + val.slice(end);
    textarea.selectionStart = textarea.selectionEnd = start + variable.length;
    textarea.focus();
  });
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
function showToast(msg) {
  const el = document.getElementById('toast-editor');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
