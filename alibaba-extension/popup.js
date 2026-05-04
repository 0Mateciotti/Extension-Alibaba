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

const DEFAULT_TEMPLATES = [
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
    name: 'Consulta rápida de MOQ y precio',
    body: `Hola,

¿Cuál es el MOQ y precio unitario para {cantidad}?

Empresa: {empresa} — {pais}
Contacto: {email} / {telefono}

Gracias, {nombre}`,
  },
];

// ─── State ───────────────────────────────────────────────────────────────────
let templates = [];
let activeTemplateId = null;

// ─── Tab switching ────────────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${target}`).classList.add('active');
    if (target === 'chats-link') loadStats();
  });
});

// ─── Load all data on open ────────────────────────────────────────────────────
chrome.storage.local.get(['userConfig', 'templates', 'activeTemplateId'], (data) => {
  // User config
  const cfg = data.userConfig || {};
  document.getElementById('name').value     = cfg.name     || '';
  document.getElementById('company').value  = cfg.company  || '';
  document.getElementById('country').value  = cfg.country  || '';
  document.getElementById('email').value    = cfg.email    || '';
  document.getElementById('phone').value    = cfg.phone    || '';
  document.getElementById('quantity').value = cfg.quantity || '';
  document.getElementById('address').value  = cfg.address  || '';

  // Templates
  templates = data.templates && data.templates.length ? data.templates : DEFAULT_TEMPLATES;
  activeTemplateId = data.activeTemplateId || templates[0].id;

  renderTemplateSelect();
});

// ─── User config ─────────────────────────────────────────────────────────────
document.getElementById('save-config').addEventListener('click', () => {
  const config = {
    name:     document.getElementById('name').value.trim(),
    company:  document.getElementById('company').value.trim(),
    country:  document.getElementById('country').value.trim(),
    email:    document.getElementById('email').value.trim(),
    phone:    document.getElementById('phone').value.trim(),
    quantity: document.getElementById('quantity').value.trim(),
    address:  document.getElementById('address').value.trim(),
  };
  chrome.storage.local.set({ userConfig: config }, () => {
    showToast('toast-config', '✓ Datos guardados correctamente');
  });
});

// ─── Template selector ────────────────────────────────────────────────────────
function renderTemplateSelect() {
  const sel = document.getElementById('template-select');
  sel.innerHTML = '';
  templates.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    if (t.id === activeTemplateId) opt.selected = true;
    sel.appendChild(opt);
  });
  loadActiveTemplate();
}

function loadActiveTemplate() {
  const tpl = templates.find(t => t.id === activeTemplateId);
  if (tpl) document.getElementById('template').value = tpl.body;
}

document.getElementById('template-select').addEventListener('change', (e) => {
  activeTemplateId = Number(e.target.value);
  chrome.storage.local.set({ activeTemplateId });
  loadActiveTemplate();
});

// ─── Save template changes ────────────────────────────────────────────────────
document.getElementById('save-template').addEventListener('click', () => {
  const idx = templates.findIndex(t => t.id === activeTemplateId);
  if (idx === -1) return;
  templates[idx].body = document.getElementById('template').value;
  chrome.storage.local.set({ templates, activeTemplateId }, () => {
    showToast('toast-template', '✓ Plantilla guardada');
  });
});

// ─── New template ─────────────────────────────────────────────────────────────
document.getElementById('new-template').addEventListener('click', () => {
  const name = prompt('Nombre de la nueva plantilla:');
  if (!name || !name.trim()) return;
  const newId = Date.now();
  templates.push({ id: newId, name: name.trim(), body: '' });
  activeTemplateId = newId;
  chrome.storage.local.set({ templates, activeTemplateId }, () => {
    renderTemplateSelect();
    document.getElementById('template').value = '';
    document.getElementById('template').focus();
  });
});

// ─── Delete template ──────────────────────────────────────────────────────────
document.getElementById('delete-template').addEventListener('click', () => {
  if (templates.length <= 1) {
    alert('Debe quedar al menos una plantilla.');
    return;
  }
  const tpl = templates.find(t => t.id === activeTemplateId);
  if (!confirm(`¿Eliminar la plantilla "${tpl?.name}"?`)) return;
  templates = templates.filter(t => t.id !== activeTemplateId);
  activeTemplateId = templates[0].id;
  chrome.storage.local.set({ templates, activeTemplateId }, () => {
    renderTemplateSelect();
    showToast('toast-template', '✓ Plantilla eliminada');
  });
});

// ─── Open templates manager page ─────────────────────────────────────────────
document.getElementById('open-templates').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('templates.html') });
});

// ─── Chats tab ────────────────────────────────────────────────────────────────
document.getElementById('open-chats').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('chats.html') });
});

document.getElementById('clear-all').addEventListener('click', () => {
  if (confirm('¿Borrar todos los chats e inquiries guardados? Esta acción no se puede deshacer.')) {
    chrome.storage.local.remove(['inquiries'], () => {
      loadStats();
      showToast('toast-chats', '✓ Datos borrados');
    });
  }
});

function loadStats() {
  chrome.storage.local.get(['inquiries'], (data) => {
    const inquiries = data.inquiries || [];
    document.getElementById('total-sent').textContent = inquiries.length;
    document.getElementById('total-replied').textContent =
      inquiries.filter(i => i.replies && i.replies.length > 0).length;
  });
}

function showToast(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}
