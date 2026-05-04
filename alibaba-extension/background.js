// Background service worker - Alibaba Price Inquiry

const DEFAULT_TEMPLATES = [
  {
    id: 1,
    name: 'Consulta general de precio',
    body: `Hola,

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
{empresa}`,
  },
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

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['templates'], (data) => {
    if (!data.templates || data.templates.length === 0) {
      chrome.storage.local.set({
        templates: DEFAULT_TEMPLATES,
        activeTemplateId: DEFAULT_TEMPLATES[0].id,
      });
    }
  });
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'INQUIRY_SAVED') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Consulta guardada',
      message: `Inquiry para "${msg.inquiry.productName.slice(0, 50)}" guardada correctamente.`,
    });
    sendResponse({ ok: true });
  }

  if (msg.type === 'NEW_REPLY') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: '¡Nueva respuesta de vendedor!',
      message: `Recibiste ${msg.count} respuesta(s) nueva(s). Abrí la extensión para verla.`,
    });
    sendResponse({ ok: true });
  }

  if (msg.type === 'GET_STATS') {
    chrome.storage.local.get(['inquiries'], (data) => {
      const inquiries = data.inquiries || [];
      sendResponse({
        total: inquiries.length,
        replied: inquiries.filter(i => i.replies && i.replies.length > 0).length,
      });
    });
    return true;
  }
});
