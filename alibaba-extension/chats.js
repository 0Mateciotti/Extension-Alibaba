let allInquiries = [];
let currentInquiryId = null;

function loadInquiries() {
  chrome.storage.local.get(['inquiries'], (data) => {
    allInquiries = data.inquiries || [];
    updateStats();
    renderCards(allInquiries);
  });
}

function updateStats() {
  document.getElementById('total-count').textContent = allInquiries.length;
  const replied = allInquiries.filter(i => i.replies && i.replies.length > 0).length;
  document.getElementById('replied-count').textContent = replied;
}

function renderCards(list) {
  const container = document.getElementById('chats-container');
  const emptyState = document.getElementById('empty-state');

  // Remove existing cards (keep empty state)
  container.querySelectorAll('.inquiry-card').forEach(el => el.remove());

  if (list.length === 0) {
    emptyState.style.display = 'block';
    return;
  }
  emptyState.style.display = 'none';

  list.forEach(inquiry => {
    const card = document.createElement('div');
    card.className = 'inquiry-card';
    card.dataset.id = inquiry.id;

    const hasImage = inquiry.productImage && inquiry.productImage.startsWith('http');
    const hasReplies = inquiry.replies && inquiry.replies.length > 0;
    const dateStr = new Date(inquiry.date).toLocaleDateString('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });

    card.innerHTML = `
      ${hasImage
        ? `<img class="card-image" src="${inquiry.productImage}" alt="" onerror="this.style.display='none'" />`
        : `<div class="card-image-placeholder">📦</div>`
      }
      <div class="card-body">
        <div class="card-product" title="${escapeHtml(inquiry.productName)}">${escapeHtml(inquiry.productName)}</div>
        <div class="card-supplier">🏭 ${escapeHtml(inquiry.supplierName)}</div>
        <div class="card-date">📅 ${dateStr}</div>
      </div>
      <div class="card-footer">
        <span class="badge ${hasReplies ? 'badge-replied' : 'badge-pending'}">
          ${hasReplies ? '✓ Con respuesta' : '⏳ Sin respuesta'}
        </span>
        <span class="reply-count">${inquiry.replies ? inquiry.replies.length : 0} respuesta(s)</span>
      </div>
    `;

    card.addEventListener('click', () => openDetail(inquiry.id));
    container.appendChild(card);
  });
}

function openDetail(id) {
  const inquiry = allInquiries.find(i => i.id === id);
  if (!inquiry) return;
  currentInquiryId = id;

  document.getElementById('detail-product-name').textContent = inquiry.productName;
  document.getElementById('detail-open-url').href = inquiry.productUrl;

  const dateStr = new Date(inquiry.date).toLocaleDateString('es-AR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  document.getElementById('detail-meta').innerHTML = `
    <strong>Vendedor:</strong> ${escapeHtml(inquiry.supplierName)}<br/>
    <strong>Fecha de envío:</strong> ${dateStr}<br/>
    <strong>URL:</strong> <a href="${inquiry.productUrl}" target="_blank" style="color:#e65c00;word-break:break-all">${inquiry.productUrl.slice(0, 60)}...</a>
  `;

  document.getElementById('detail-message').textContent = inquiry.message;

  renderReplies(inquiry);

  document.getElementById('manual-reply').value = '';
  document.getElementById('detail-overlay').classList.remove('hidden');
}

function renderReplies(inquiry) {
  const repliesList = document.getElementById('replies-list');
  repliesList.innerHTML = '';

  if (!inquiry.replies || inquiry.replies.length === 0) {
    repliesList.innerHTML = '<p class="no-replies">Aún no hay respuestas guardadas.</p>';
    return;
  }

  inquiry.replies.forEach(reply => {
    const el = document.createElement('div');
    el.className = 'reply-item';
    const dateStr = reply.timestamp
      ? new Date(reply.timestamp).toLocaleDateString('es-AR', {
          day: '2-digit', month: '2-digit', year: 'numeric',
          hour: '2-digit', minute: '2-digit',
        })
      : '';
    el.innerHTML = `
      ${dateStr ? `<div class="reply-date">📅 ${dateStr}</div>` : ''}
      <div>${escapeHtml(reply.text)}</div>
    `;
    repliesList.appendChild(el);
  });
}

function addManualReply() {
  const text = document.getElementById('manual-reply').value.trim();
  if (!text) return;

  const idx = allInquiries.findIndex(i => i.id === currentInquiryId);
  if (idx === -1) return;

  allInquiries[idx].replies = allInquiries[idx].replies || [];
  allInquiries[idx].replies.push({ text, timestamp: new Date().toISOString(), manual: true });

  chrome.storage.local.set({ inquiries: allInquiries }, () => {
    renderReplies(allInquiries[idx]);
    renderCards(getFilteredList());
    updateStats();
    document.getElementById('manual-reply').value = '';
  });
}

function deleteCurrentInquiry() {
  if (!confirm('¿Eliminar esta consulta? No se puede deshacer.')) return;
  allInquiries = allInquiries.filter(i => i.id !== currentInquiryId);
  chrome.storage.local.set({ inquiries: allInquiries }, () => {
    document.getElementById('detail-overlay').classList.add('hidden');
    renderCards(getFilteredList());
    updateStats();
  });
}

function getFilteredList() {
  const query = document.getElementById('search').value.toLowerCase();
  const status = document.getElementById('filter-status').value;

  return allInquiries.filter(i => {
    const matchSearch = !query ||
      i.productName.toLowerCase().includes(query) ||
      i.supplierName.toLowerCase().includes(query);
    const hasReplies = i.replies && i.replies.length > 0;
    const matchStatus = status === 'all' ||
      (status === 'replied' && hasReplies) ||
      (status === 'pending' && !hasReplies);
    return matchSearch && matchStatus;
  });
}

function exportCSV() {
  if (allInquiries.length === 0) { alert('No hay consultas para exportar.'); return; }

  const rows = [['Fecha', 'Producto', 'Vendedor', 'URL', 'Respuestas']];
  allInquiries.forEach(i => {
    const date = new Date(i.date).toLocaleDateString('es-AR');
    const replyCount = i.replies ? i.replies.length : 0;
    rows.push([date, i.productName, i.supplierName, i.productUrl, replyCount]);
  });

  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `alibaba-inquiries-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Event listeners
document.getElementById('search').addEventListener('input', () => renderCards(getFilteredList()));
document.getElementById('filter-status').addEventListener('change', () => renderCards(getFilteredList()));
document.getElementById('export-csv').addEventListener('click', exportCSV);

document.getElementById('clear-all').addEventListener('click', () => {
  if (!confirm('¿Borrar TODAS las consultas guardadas? Esta acción no se puede deshacer.')) return;
  allInquiries = [];
  chrome.storage.local.set({ inquiries: [] }, () => {
    updateStats();
    renderCards([]);
  });
});

document.getElementById('detail-close').addEventListener('click', () => {
  document.getElementById('detail-overlay').classList.add('hidden');
});

document.getElementById('detail-overlay').addEventListener('click', (e) => {
  if (e.target === document.getElementById('detail-overlay')) {
    document.getElementById('detail-overlay').classList.add('hidden');
  }
});

document.getElementById('add-reply-btn').addEventListener('click', addManualReply);
document.getElementById('detail-delete').addEventListener('click', deleteCurrentInquiry);

// Init
loadInquiries();
