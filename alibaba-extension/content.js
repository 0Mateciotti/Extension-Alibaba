(function () {
  'use strict';

  var injected = false;

  // ── Page detection ─────────────────────────────────────────────────────────

  function isProductPage() {
    return (
      window.location.pathname.indexOf('/product-detail/') !== -1 ||
      window.location.pathname.indexOf('/p-detail/') !== -1
    );
  }

  function isSearchPage() {
    return (
      window.location.pathname.indexOf('/trade/search') !== -1 ||
      window.location.pathname.indexOf('/products/') !== -1 ||
      window.location.pathname.indexOf('/catalog/') !== -1 ||
      window.location.search.indexOf('SearchText=') !== -1 ||
      window.location.search.indexOf('keywords=') !== -1
    );
  }

  // ── Data extraction ────────────────────────────────────────────────────────

  function getProductName() {
    var selectors = ['h1.title', '[class*="product-title"] h1', '[class*="productTitle"]', '.product-name h1', 'h1'];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && el.textContent.trim()) return el.textContent.trim().slice(0, 100);
    }
    return document.title.split('-')[0].trim().slice(0, 100);
  }

  function getProductImage() {
    var img = document.querySelector('[class*="product-image"] img, [class*="main-image"] img, .product-gallery img');
    return img ? img.src : '';
  }

  function getSupplierName() {
    var selectors = ['[class*="supplier-name"]', '[class*="company-name"]', '.company-name a', '[data-company-name]'];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && el.textContent.trim()) return el.textContent.trim();
    }
    return 'Vendedor';
  }

  function extractCardInfo(card) {
    var titleSelectors = ['[class*="product-title"]', '[class*="productTitle"]', '[class*="offer-title"]', 'h2', 'h3', 'a[class*="title"]'];
    var productName = '';
    for (var i = 0; i < titleSelectors.length; i++) {
      var el = card.querySelector(titleSelectors[i]);
      if (el && el.textContent.trim()) { productName = el.textContent.trim().slice(0, 120); break; }
    }
    var supplierSelectors = ['[class*="supplier-name"]', '[class*="companyName"]', '[class*="company-name"]', '[class*="seller-name"]'];
    var supplierName = 'Vendedor';
    for (var j = 0; j < supplierSelectors.length; j++) {
      var sel = card.querySelector(supplierSelectors[j]);
      if (sel && sel.textContent.trim()) { supplierName = sel.textContent.trim(); break; }
    }
    var linkEl = card.querySelector('a[href*="product-detail"], a[href*="alibaba.com"], a[href]');
    var productUrl = linkEl ? linkEl.href : window.location.href;
    var imgEl = card.querySelector('img');
    var productImage = imgEl ? (imgEl.src || imgEl.dataset.src || '') : '';
    return { productName: productName, supplierName: supplierName, productUrl: productUrl, productImage: productImage };
  }

  // ── Message builder ────────────────────────────────────────────────────────

  function buildMessage(template, config, productName) {
    return template
      .replace(/{nombre}/g,    config.name     || '')
      .replace(/{empresa}/g,   config.company  || '')
      .replace(/{pais}/g,      config.country  || '')
      .replace(/{email}/g,     config.email    || '')
      .replace(/{telefono}/g,  config.phone    || '')
      .replace(/{cantidad}/g,  config.quantity || '')
      .replace(/{direccion}/g, config.address  || '')
      .replace(/{producto}/g,  productName     || '');
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Find the chat message input ────────────────────────────────────────────
  // Covers Alibaba Trade Manager, im.alibaba, and inline contact forms

  function findMessageInput() {
    var selectors = [
      // ── Alibaba Trade Manager chat (confirmed from DOM inspection) ──
      'textarea.send-textarea',
      '.send-textarea-box textarea',
      '.send-input-areas textarea',
      '#send-box-wrapper textarea',
      '.send-box-wrapper textarea',
      '.send-box-container textarea',
      // ── Alibaba Trade Manager / other chat windows ──
      '.send-bar textarea',
      '.message-send-bar textarea',
      '.chat-send-bar textarea',
      '[class*="sendBar"] textarea',
      '[class*="send-bar"] textarea',
      '[class*="inputArea"] textarea',
      '[class*="input-area"] textarea',
      '[class*="chatInput"] textarea',
      '[class*="chat-input"] textarea',
      '[class*="messageInput"] textarea',
      '[class*="message-input"] textarea',
      // ── Contenteditable divs ──
      '[class*="sendBar"] div[contenteditable="true"]',
      '[class*="send-bar"] div[contenteditable="true"]',
      'div[contenteditable="true"][class*="input"]',
      'div[contenteditable="true"][class*="editor"]',
      'p[contenteditable="true"]',
      // ── Alibaba inline contact / inquiry forms ──
      'textarea[name="message"]',
      'textarea[name="content"]',
      '#contactMessage',
      '#inquiryMessage',
      '[class*="inquiry"] textarea',
      '[class*="contact"] textarea',
      // ── Generic fallback ──
      'textarea[placeholder*="message" i]',
      'textarea[placeholder*="escrib" i]',
      'textarea[placeholder*="mensaj" i]',
      'textarea[placeholder*="ingresa" i]',
      'textarea[placeholder*="type" i]',
    ];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && el.offsetParent !== null) return el;
    }
    return null;
  }

  // ── Find the send button ───────────────────────────────────────────────────

  function findSendButton(inputEl) {
    var containers = [
      inputEl.closest ? inputEl.closest('form') : null,
      inputEl.closest ? inputEl.closest('[class*="send"]') : null,
      inputEl.closest ? inputEl.closest('[class*="footer"]') : null,
      inputEl.closest ? inputEl.closest('[class*="bar"]') : null,
      inputEl.closest ? inputEl.closest('[class*="input"]') : null,
      inputEl.parentElement,
      inputEl.parentElement ? inputEl.parentElement.parentElement : null,
      inputEl.parentElement && inputEl.parentElement.parentElement ? inputEl.parentElement.parentElement.parentElement : null,
    ];
    var sendSelectors = [
      // ── Confirmed from DOM inspection ──
      'button.send-tool-button',
      '[class*="send-tool-button"]',
      '.send-btn-bar button',
      '.send-btn-bar [class*="btn"]',
      // ── Generic send buttons ──
      'button[class*="send"]', 'button[class*="Send"]',
      'button[class*="submit"]', 'button[type="submit"]',
      '[class*="send-btn"]', '[class*="sendBtn"]',
      '[class*="send-button"]', '[class*="sendButton"]',
      'button[class*="confirm"]',
    ];
    for (var i = 0; i < containers.length; i++) {
      if (!containers[i]) continue;
      for (var j = 0; j < sendSelectors.length; j++) {
        var btn = containers[i].querySelector(sendSelectors[j]);
        if (btn && btn.offsetParent !== null) return btn;
      }
    }
    // Page-wide fallback
    for (var k = 0; k < sendSelectors.length; k++) {
      var fallback = document.querySelector(sendSelectors[k]);
      if (fallback && fallback.offsetParent !== null) return fallback;
    }
    return null;
  }

  // ── Fill input (React/Vue compatible) ─────────────────────────────────────

  function fillInput(el, text) {
    try {
      el.focus();
      if (el.contentEditable === 'true') {
        // Contenteditable div
        el.textContent = '';
        document.execCommand('selectAll', false, null);
        document.execCommand('insertText', false, text);
        if (el.textContent.trim().length > 0) return true;
        // Fallback for contenteditable
        el.innerHTML = escapeHtml(text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return el.textContent.trim().length > 0;
      }
      // textarea / input: try execCommand first (works with React)
      el.select();
      document.execCommand('selectAll', false, null);
      var ok = document.execCommand('insertText', false, text);
      if (ok && el.value === text) return true;
      // Fallback: native setter (triggers React synthetic events)
      var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      var nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      nativeSetter.call(el, text);
      el.dispatchEvent(new Event('input',  { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('keyup',  { bubbles: true }));
      return el.value.trim().length > 0;
    } catch (e) {
      return false;
    }
  }

  // ── Core: fill + send with retries ────────────────────────────────────────

  function fillAndSend(message, autoSend) {
    var attempts = 0;
    var MAX = 30; // retry for up to 15 seconds
    var banner = showBanner('Buscando el campo de mensaje en el chat...', 'info');

    function attempt() {
      attempts++;
      var input = findMessageInput();

      if (!input) {
        if (attempts >= MAX) {
          updateBanner(banner, 'No encontre el campo. El mensaje esta en el portapapeles — pega con Ctrl+V y envia.', 'warn');
        } else {
          setTimeout(attempt, 500);
        }
        return;
      }

      var filled = fillInput(input, message);
      if (!filled) {
        if (attempts < MAX) { setTimeout(attempt, 500); return; }
        updateBanner(banner, 'No pude escribir en el campo. Pega con Ctrl+V y envia.', 'warn');
        return;
      }

      // Successfully filled
      if (autoSend) {
        // Wait for React to process the input event and enable the send button
        setTimeout(function () {
          var sendBtn = findSendButton(input);
          if (sendBtn) {
            // Remove 'gray' / disabled state that Alibaba adds when textarea appears empty
            sendBtn.classList.remove('gray', 'disabled');
            sendBtn.removeAttribute('disabled');
            sendBtn.click();
            // If still gray after click, try again once more
            setTimeout(function () {
              var stillGray = sendBtn.classList.contains('gray');
              if (stillGray) {
                sendBtn.classList.remove('gray', 'disabled');
                sendBtn.click();
              }
              updateBanner(banner, 'Mensaje enviado al vendedor.', 'ok');
              setTimeout(function () { if (banner.parentNode) banner.parentNode.removeChild(banner); }, 5000);
            }, 500);
          } else {
            // Try Enter key as last resort
            input.dispatchEvent(new KeyboardEvent('keydown',  { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
            input.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
            input.dispatchEvent(new KeyboardEvent('keyup',    { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
            updateBanner(banner, 'Mensaje cargado. Verificá que se haya enviado correctamente.', 'ok');
            setTimeout(function () { if (banner.parentNode) banner.parentNode.removeChild(banner); }, 5000);
          }
        }, 800);
      } else {
        // Highlight send button so user can click it
        var sendBtn = findSendButton(input);
        if (sendBtn) {
          sendBtn.style.outline = '3px solid #e65c00';
          sendBtn.style.outlineOffset = '2px';
          setTimeout(function () { sendBtn.style.outline = ''; sendBtn.style.outlineOffset = ''; }, 6000);
        }
        updateBanner(banner, 'Mensaje cargado en el chat. Hace click en el boton Enviar.', 'ok');
        setTimeout(function () { if (banner.parentNode) banner.parentNode.removeChild(banner); }, 10000);
      }

      chrome.storage.local.remove(['pendingMessage', 'pendingAutoSend']);
    }

    setTimeout(attempt, 1000);
  }

  // ── Banners ────────────────────────────────────────────────────────────────

  function showBanner(text, type) {
    var old = document.getElementById('aiq-autofill-banner');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var el = document.createElement('div');
    el.id = 'aiq-autofill-banner';
    el.textContent = text;
    if (type === 'warn') el.className = 'aiq-banner-warn';
    document.body.appendChild(el);
    return el;
  }

  function updateBanner(el, text, type) {
    if (!el || !el.parentNode) return;
    el.textContent = text;
    el.className = type === 'warn' ? 'aiq-banner-warn' : 'aiq-banner-ok';
  }

  // ── Watch for pending message on ANY alibaba page ─────────────────────────
  // Uses MutationObserver so it works even when the textarea appears late
  // (e.g. message.alibaba.com SPA that renders the chat asynchronously).

  var pendingWatcherActive = false;

  function startPendingWatcher() {
    if (pendingWatcherActive) return;

    chrome.storage.local.get(['pendingMessage', 'pendingAutoSend'], function (data) {
      if (!data.pendingMessage) return;
      pendingWatcherActive = true;

      var message  = data.pendingMessage;
      var autoSend = !!data.pendingAutoSend;
      var filled   = false;

      // Try immediately in case the textarea is already there
      var existing = findMessageInput();
      if (existing) {
        filled = true;
        fillAndSend(message, autoSend);
        return;
      }

      // Watch for the textarea to appear in the DOM
      var observer = new MutationObserver(function () {
        if (filled) return;
        var input = findMessageInput();
        if (input) {
          filled = true;
          observer.disconnect();
          clearTimeout(giveUpTimer);
          setTimeout(function () { fillAndSend(message, autoSend); }, 400);
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });

      // Give up after 30 seconds
      var giveUpTimer = setTimeout(function () {
        if (!filled) {
          observer.disconnect();
          pendingWatcherActive = false;
          showBanner('No se encontro el campo de mensaje. El mensaje esta en el portapapeles — pega con Ctrl+V.', 'warn');
          setTimeout(function () {
            var b = document.getElementById('aiq-autofill-banner');
            if (b && b.parentNode) b.parentNode.removeChild(b);
          }, 10000);
        }
      }, 30000);
    });
  }

  // ── Floating button (product detail page) ─────────────────────────────────

  function createFloatingButton() {
    if (document.getElementById('alibaba-inquiry-btn')) return;
    var btn = document.createElement('div');
    btn.id = 'alibaba-inquiry-btn';
    btn.innerHTML = '<div class="aiq-icon">&#x1F4AC;</div><div class="aiq-label">Consultar<br/>precio</div>';
    btn.title = 'Enviar consulta de precio con tus datos';
    document.body.appendChild(btn);
    btn.addEventListener('click', function () {
      handleInquiryClickWithInfo({
        productName:  getProductName(),
        supplierName: getSupplierName(),
        productUrl:   window.location.href,
        productImage: getProductImage(),
      });
    });
  }

  // ── Card buttons (search results) ─────────────────────────────────────────

  var CARD_SELECTORS = [
    '.m-gallery-product-item-v2', '.organic-gallery-offer-inner', '.J-offer-wrapper',
    '[class*="offer-item"]', '[class*="offerItem"]', '[class*="product-card"]',
    '[class*="productCard"]', '[class*="gallery-offer"]', '[class*="list-offer"]', '[class*="search-card"]',
  ].join(',');

  function injectCardButtons() {
    var cards = document.querySelectorAll(CARD_SELECTORS);
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.dataset.aiqDone) continue;
      card.dataset.aiqDone = '1';
      (function (c) {
        var btn = document.createElement('button');
        btn.className = 'aiq-card-btn';
        btn.textContent = 'Consultar precio';
        btn.title = 'Enviar consulta de precio con tus datos';
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          handleInquiryClickWithInfo(extractCardInfo(c));
        });
        var areaSelectors = ['[class*="contact"]', '[class*="action"]', '[class*="footer"]', '[class*="bottom"]', '[class*="operator"]'];
        var inserted = false;
        for (var j = 0; j < areaSelectors.length; j++) {
          var area = c.querySelector(areaSelectors[j]);
          if (area) { area.appendChild(btn); inserted = true; break; }
        }
        if (!inserted) {
          var wrap = document.createElement('div');
          wrap.className = 'aiq-card-btn-wrapper';
          wrap.appendChild(btn);
          c.appendChild(wrap);
        }
      })(card);
    }
  }

  // ── Modal ──────────────────────────────────────────────────────────────────

  function createModal(message, productName, supplierName, templateName, productUrl, productImage) {
    var oldModal = document.getElementById('aiq-modal-overlay');
    if (oldModal && oldModal.parentNode) { oldModal.parentNode.removeChild(oldModal); }

    var overlay = document.createElement('div');
    overlay.id = 'aiq-modal-overlay';

    var metaHtml = '<strong>Producto:</strong> ' + escapeHtml(productName) + '<br/>'
      + '<strong>Vendedor:</strong> ' + escapeHtml(supplierName)
      + (templateName ? '<br/><strong>Plantilla:</strong> ' + escapeHtml(templateName) : '');

    overlay.innerHTML = '<div id="aiq-modal">'
      + '<div class="aiq-modal-header">'
      + '<span class="aiq-modal-title">Consulta de precio</span>'
      + '<button class="aiq-modal-close" id="aiq-close">X</button>'
      + '</div>'
      + '<div class="aiq-modal-body">'
      + '<div class="aiq-meta">' + metaHtml + '</div>'
      + '<label class="aiq-label-field">Mensaje (podes editarlo antes de enviar):</label>'
      + '<textarea id="aiq-message" rows="12">' + escapeHtml(message) + '</textarea>'
      + '<div class="aiq-send-options">'
      + '<label class="aiq-checkbox-label"><input type="checkbox" id="aiq-autosend" /> Enviar automaticamente al abrirse el chat</label>'
      + '</div>'
      + '<div class="aiq-actions">'
      + '<button class="aiq-btn-secondary" id="aiq-copy">Copiar al portapapeles</button>'
      + '<button class="aiq-btn-primary" id="aiq-send">Abrir chat y enviar</button>'
      + '</div>'
      + '<div id="aiq-status"></div>'
      + '</div>'
      + '</div>';

    document.body.appendChild(overlay);

    document.getElementById('aiq-close').addEventListener('click', function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    });

    document.getElementById('aiq-copy').addEventListener('click', function () {
      var msg = document.getElementById('aiq-message').value;
      navigator.clipboard.writeText(msg).then(function () {
        showStatus('aiq-status', 'Mensaje copiado al portapapeles', 'success');
      });
    });

    document.getElementById('aiq-send').addEventListener('click', function () {
      var msg = document.getElementById('aiq-message').value;
      var autoSend = document.getElementById('aiq-autosend').checked;
      sendInquiry(msg, productName, supplierName, productUrl, productImage, overlay, autoSend);
    });
  }

  // ── Send logic ─────────────────────────────────────────────────────────────

  function sendInquiry(message, productName, supplierName, productUrl, productImage, overlay, autoSend) {
    saveInquiry(message, productName, supplierName, productUrl, productImage);

    // Always copy to clipboard as backup
    navigator.clipboard.writeText(message).catch(function () {});

    // Store for when the chat window opens
    chrome.storage.local.set({ pendingMessage: message, pendingAutoSend: autoSend });

    // Find and click "Chatea ahora" or any contact button on the page
    var contactSelectors = [
      // Confirmed from DOM inspection (data-testid)
      'button[data-testid="customizationSkuSummary-CHAT"]',
      '[data-auto-exp="customizationSkuSummary-CHAT"]',
      'button[data-testid*="CHAT"]',
      '[data-auto-exp*="CHAT"]',
      '[data-testid*="chat" i]',
      // Spanish / generic Alibaba UI
      'a[class*="chat"]', 'button[class*="chat"]',
      'a[class*="Chat"]', 'button[class*="Chat"]',
      '[class*="chat-now"]', '[class*="chatNow"]',
      // English Alibaba UI
      '[class*="contact-supplier"]', '[class*="contactSupplier"]',
      'a[data-tmod="contact"]',
      'button[class*="contact"]', 'a[class*="contact"]',
      '.contact-btn',
    ];

    var contactBtn = null;
    for (var i = 0; i < contactSelectors.length; i++) {
      var el = document.querySelector(contactSelectors[i]);
      if (el && el.offsetParent !== null) { contactBtn = el; break; }
    }

    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);

    if (contactBtn) {
      // Watch for a chat form to appear on THIS page (modal/overlay case)
      watchForChatInput(message, autoSend);
      contactBtn.click();
    } else if (isSearchPage() && productUrl && productUrl !== window.location.href) {
      // From search results: open product page in new tab
      showBanner('Abriendo pagina del producto...', 'info');
      window.open(productUrl, '_blank');
    } else {
      // Already on a chat-like page, try to fill directly
      fillAndSend(message, autoSend);
    }
  }

  // Watch for a chat input to appear anywhere on the page after clicking the button
  function watchForChatInput(message, autoSend) {
    var found = false;
    var observer = new MutationObserver(function () {
      if (found) return;
      var input = findMessageInput();
      if (input) {
        found = true;
        observer.disconnect();
        setTimeout(function () { fillAndSend(message, autoSend); }, 500);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    // Stop after 20 seconds
    setTimeout(function () {
      if (!found) observer.disconnect();
    }, 20000);
  }

  function saveInquiry(message, productName, supplierName, productUrl, productImage) {
    var inquiry = {
      id: Date.now(),
      date: new Date().toISOString(),
      productName: productName,
      supplierName: supplierName,
      productUrl:   productUrl   || window.location.href,
      productImage: productImage || getProductImage(),
      message: message,
      replies: [],
    };
    chrome.storage.local.get(['inquiries'], function (data) {
      var inquiries = data.inquiries || [];
      inquiries.unshift(inquiry);
      chrome.storage.local.set({ inquiries: inquiries }, function () {
        chrome.runtime.sendMessage({ type: 'INQUIRY_SAVED', inquiry: inquiry });
      });
    });
  }

  // ── Inquiry click handler ──────────────────────────────────────────────────

  function handleInquiryClickWithInfo(info) {
    chrome.storage.local.get(['userConfig', 'templates', 'activeTemplateId'], function (data) {
      var config = data.userConfig || {};
      if (!config.name || !config.company) {
        alert('Primero completa tus datos en el popup de la extension (nombre y empresa son obligatorios).');
        return;
      }
      var templates = data.templates || [];
      var activeTpl = null;
      for (var i = 0; i < templates.length; i++) {
        if (templates[i].id === data.activeTemplateId) { activeTpl = templates[i]; break; }
      }
      if (!activeTpl && templates.length) activeTpl = templates[0];
      var message = buildMessage(activeTpl ? activeTpl.body : '', config, info.productName || '');
      createModal(message, info.productName || 'Producto', info.supplierName || 'Vendedor',
        activeTpl ? activeTpl.name : '', info.productUrl, info.productImage);
    });
  }

  // ── Status helper ──────────────────────────────────────────────────────────

  function showStatus(id, msg, type) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.className = 'aiq-status aiq-status-' + type;
  }

  // ── Init ───────────────────────────────────────────────────────────────────

  function init() {
    // On product pages: show floating button
    if (isProductPage() && !injected) {
      injected = true;
      createFloatingButton();
    }

    // On search pages: inject card buttons
    if (isSearchPage()) {
      injectCardButtons();
      new MutationObserver(injectCardButtons).observe(document.body, { childList: true, subtree: true });
    }

    // On ANY alibaba page (including message.alibaba.com):
    // watch for a pending message and fill the textarea as soon as it appears.
    startPendingWatcher();
  }

  // SPA navigation watcher (also handles hash changes in message.alibaba.com)
  var lastUrl = location.href;
  new MutationObserver(function () {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      injected = false;
      pendingWatcherActive = false;
      var oldBtn = document.getElementById('alibaba-inquiry-btn');
      if (oldBtn && oldBtn.parentNode) oldBtn.parentNode.removeChild(oldBtn);
      setTimeout(init, 800);
    }
  }).observe(document, { subtree: true, childList: true });

  // React to pendingMessage being set at any time — this is the key fix for
  // iframes that are already loaded when the user clicks "Abrir chat y enviar".
  // Without this, the watcher runs once at load time (no message yet) and stops.
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === 'local' && changes.pendingMessage && changes.pendingMessage.newValue) {
      pendingWatcherActive = false;
      startPendingWatcher();
    }
  });

  // On message.alibaba.com re-run on hash changes (SPA navigation)
  if (window.location.hostname === 'message.alibaba.com') {
    window.addEventListener('hashchange', function () {
      pendingWatcherActive = false;
      startPendingWatcher();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
