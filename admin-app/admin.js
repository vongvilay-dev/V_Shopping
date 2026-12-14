import { APP_CONFIG } from './shared/config.js';
import { StoreAPI } from './shared/store-api.js';
import { escapeHtml, normalizeMediaUrl } from './shared/media-utils.js';

const { STORAGE_KEYS } = APP_CONFIG;

const FX_CACHE_KEY = 'vongvilay_fx_lak_v1';
const FX_TTL_MS = 10 * 60 * 1000;
const FX_TARGETS = ['USD', 'THB', 'CNY', 'VND'];

const FALLBACK_LAK_RATES = {
  USD: 21500,
  THB: 620,
  CNY: 2980,
  VND: 0.85
};

const adminState = {
  token: sessionStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN) || '',
  products: [],
  channels: [],
  orders: []
};

const fxState = {
  ratesToLak: { ...FALLBACK_LAK_RATES },
  updatedAt: '',
  source: 'Fallback',
  isFallback: true
};

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2500);
}

function formatPrice(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} ₭`;
}

function formatFxLak(amount) {
  const num = Number(amount || 0);
  return `${num.toLocaleString('en-US', { maximumFractionDigits: 2 })} ₭`;
}

function setAuthenticatedUI(isAuthed) {
  document.getElementById('loginSection').style.display = isAuthed ? 'none' : 'block';
  document.getElementById('dashboardSection').style.display = isAuthed ? 'block' : 'none';
  document.getElementById('logoutBtn').style.display = isAuthed ? 'inline-flex' : 'none';
}

async function loadAllAdminData() {
  try {
    const [prodRes, chRes] = await Promise.all([
      StoreAPI.getProducts(),
      StoreAPI.getPaymentChannels()
    ]);

    if (prodRes?.status === 'ok' && Array.isArray(prodRes.products)) {
      adminState.products = prodRes.products;
    }
    if (chRes?.status === 'ok' && Array.isArray(chRes.channels)) {
      adminState.channels = chRes.channels;
    }

    if (adminState.token) {
      const ordRes = await StoreAPI.adminGetOrders(adminState.token);
      if (ordRes?.status === 'ok' && Array.isArray(ordRes.orders)) {
        adminState.orders = ordRes.orders;
      }
    }

    renderProducts();
    renderChannels();
    renderOrders();
  } catch (err) {
    console.error('Admin sync error:', err);
    showToast('ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ');
  }
}

function renderProducts() {
  const wrap = document.getElementById('adminProductsList');
  if (!adminState.products.length) {
    wrap.innerHTML = `<p style="color:var(--muted);">ຍັງບໍ່ມີສິນຄ້າໃນລະບົບ.</p>`;
    return;
  }

  wrap.innerHTML = adminState.products
    .map((p) => {
      const name = p.i18n?.lo?.name || p.i18n?.en?.name || p.name || p.id;
      const desc = p.i18n?.lo?.desc || p.i18n?.en?.desc || p.desc || '';
      const img = normalizeMediaUrl(p.img, '');
      return `
        <div class="item-card">
          ${img ? `<img class="item-thumb" src="${escapeHtml(img)}" alt="${escapeHtml(name)}" />` : ''}
          <div style="font-size:11px;font-weight:700;color:var(--accent);">${escapeHtml(p.category || '')} • ${escapeHtml(p.id)}</div>
          <div style="font-weight:800;font-size:15px;">${escapeHtml(name)}</div>
          <div style="font-size:14px;font-weight:700;">${escapeHtml(formatPrice(p.price))}</div>
          <div style="font-size:12.5px;color:var(--muted);">${escapeHtml(desc)}</div>
          <div style="display:flex;gap:8px;margin-top:auto;padding-top:6px;">
            <button type="button" class="btn btn-light" data-edit-id="${escapeHtml(p.id)}">ແກ້ໄຂ</button>
            <button type="button" class="btn btn-danger" data-del-id="${escapeHtml(p.id)}">ລົບ</button>
          </div>
        </div>
      `;
    })
    .join('');

  wrap.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prod = adminState.products.find((item) => item.id === btn.dataset.editId);
      if (!prod) return;
      document.getElementById('prodId').value = prod.id;
      document.getElementById('prodName').value = prod.i18n?.lo?.name || prod.i18n?.en?.name || prod.name || '';
      document.getElementById('prodCategory').value = prod.category || 'electronics';
      document.getElementById('prodPrice').value = prod.price || 0;
      document.getElementById('prodBadge').value = prod.badge || '';
      document.getElementById('prodImg').value = prod.img || '';
      document.getElementById('prodDesc').value = prod.i18n?.lo?.desc || prod.i18n?.en?.desc || prod.desc || '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  wrap.querySelectorAll('[data-del-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.delId;
      if (!confirm(`ຕ້ອງການລົບສິນຄ້າ ${id} ແທ້ບໍ່?`)) return;
      const res = await StoreAPI.adminDeleteProduct(id, adminState.token);
      if (res?.status === 'ok') {
        showToast('ລົບສິນຄ້າແລ້ວ');
        await loadAllAdminData();
      } else {
        showToast(res?.message || 'ລົບບໍ່ສຳເລັດ');
      }
    });
  });
}

function renderChannels() {
  const wrap = document.getElementById('adminChannelsList');
  if (!adminState.channels.length) {
    wrap.innerHTML = `<p style="color:var(--muted);">ຍັງບໍ່ມີຊ່ອງທາງຊຳລະ.</p>`;
    return;
  }

  wrap.innerHTML = adminState.channels
    .map(
      (ch, idx) => `
        <div class="item-card">
          <div style="font-size:11px;font-weight:800;color:var(--accent);">${escapeHtml(String(ch.type || '').toUpperCase())}</div>
          <div style="font-weight:800;">${escapeHtml(ch.name)}</div>
          <div style="font-size:13px;">${escapeHtml(ch.account)}</div>
          <div style="font-size:12px;color:var(--muted);">${escapeHtml(ch.holder || '')}</div>
          <button type="button" class="btn btn-danger" data-remove-ch="${idx}">ລົບຊ່ອງທາງ</button>
        </div>
      `
    )
    .join('');

  wrap.querySelectorAll('[data-remove-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.removeCh);
      adminState.channels.splice(idx, 1);
      renderChannels();
    });
  });
}

function renderOrders() {
  const wrap = document.getElementById('adminOrdersList');
  if (!adminState.orders.length) {
    wrap.innerHTML = `<p style="color:var(--muted);">ຍັງບໍ່ມີຂໍ້ມູນຄຳສັ່ງຊື້ (ຫຼື ກວດສອບ endpoint admin_orders ໃນ GAS).</p>`;
    return;
  }

  wrap.innerHTML = adminState.orders
    .map(
      (ord) => `
        <div class="order-row">
          <div class="order-top">
            <strong>${escapeHtml(ord.id)}</strong>
            <span>${escapeHtml(ord.status || 'NEW')}</span>
          </div>
          <div style="font-size:13px;color:var(--muted);margin-bottom:6px;">
            ${escapeHtml(ord.createdAt || '')} • ${escapeHtml(ord.customer?.name || '')} (${escapeHtml(ord.customer?.phone || '')})
          </div>
          <div style="font-weight:800;">ຍອດລວມ: ${escapeHtml(formatPrice(ord.total))}</div>
        </div>
      `
    )
    .join('');
}

function renderFxModal() {
  const grid = document.getElementById('fxRatesGrid');
  const meta = document.getElementById('fxMeta');
  if (!grid || !meta) return;

  meta.textContent = `ແຫຼ່ງຂໍ້ມູນ: ${fxState.source}${fxState.isFallback ? ' (ເລດສຳຮອງ)' : ''} • ${fxState.updatedAt || 'ຍັງບໍ່ໄດ້ອັບເດດ'}`;

  grid.innerHTML = FX_TARGETS.map((code) => {
    const rate = fxState.ratesToLak[code] || 0;
    const rateText = rate < 10
      ? rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
      : rate.toLocaleString('en-US', { maximumFractionDigits: 2 });

    return `
      <div class="fx-box">
        <div style="font-size:12px;font-weight:800;color:var(--muted);">1 ${escapeHtml(code)}</div>
        <div style="font-size:16px;font-weight:800;color:var(--text);margin-top:2px;">${escapeHtml(rateText)} ₭</div>
      </div>
    `;
  }).join('');

  updateFxConverter();
}

function updateFxConverter() {
  const amountInput = document.getElementById('fxAmountInput');
  const currencySelect = document.getElementById('fxCurrencySelect');
  const resultEl = document.getElementById('fxConvertedResult');
  if (!amountInput || !currencySelect || !resultEl) return;

  const amount = Math.max(0, Number(amountInput.value || 0));
  const currency = currencySelect.value;

  if (currency === 'LAK') {
    const breakdown = FX_TARGETS.map((code) => {
      const rate = fxState.ratesToLak[code] || 1;
      const converted = amount / rate;
      return `${code}: ${converted.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    }).join(' • ');
    resultEl.textContent = `${formatFxLak(amount)} ≈ ${breakdown}`;
    return;
  }

  const rate = fxState.ratesToLak[currency] || 0;
  const lakValue = amount * rate;
  resultEl.textContent = `${amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${currency} = ${formatFxLak(lakValue)}`;
}

async function fetchRealtimeLakRates(forceRefresh = false) {
  if (!forceRefresh) {
    try {
      const cachedRaw = sessionStorage.getItem(FX_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (Date.now() - cached.savedAt < FX_TTL_MS && cached.ratesToLak) {
          fxState.ratesToLak = cached.ratesToLak;
          fxState.updatedAt = cached.updatedAt;
          fxState.source = cached.source;
          fxState.isFallback = false;
          renderFxModal();
          return;
        }
      }
    } catch (_) {}
  }

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/LAK');
    const data = await res.json();

    if (data?.result === 'success' && data?.rates) {
      const nextRates = {};
      for (const code of FX_TARGETS) {
        const lakPerUnit = Number(data.rates[code]);
        if (lakPerUnit > 0) {
          nextRates[code] = 1 / lakPerUnit;
        } else {
          nextRates[code] = FALLBACK_LAK_RATES[code];
        }
      }

      const nowLabel = new Date().toLocaleString('lo-LA');
      fxState.ratesToLak = nextRates;
      fxState.updatedAt = nowLabel;
      fxState.source = 'Open Exchange Rates API';
      fxState.isFallback = false;

      sessionStorage.setItem(FX_CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        ratesToLak: nextRates,
        updatedAt: nowLabel,
        source: fxState.source
      }));

      renderFxModal();
      if (forceRefresh) showToast('ອັບເດດອັດຕາແລກປ່ຽນແລ້ວ');
      return;
    }
    throw new Error('Invalid FX response');
  } catch (err) {
    console.warn('FX fetch fallback:', err);
    fxState.ratesToLak = { ...FALLBACK_LAK_RATES };
    fxState.updatedAt = new Date().toLocaleString('lo-LA');
    fxState.source = 'Fallback';
    fxState.isFallback = true;
    renderFxModal();
    showToast('ດຶງເລດ Real-time ບໍ່ໄດ້ ໃຊ້ເລດສຳຮອງຊົ່ວຄາວ');
  }
}

async function convertToProdPriceLak() {
  const fxInput = document.getElementById('prodFxInput');
  const fxCurrency = document.getElementById('prodFxCurrency');
  const prodPriceInput = document.getElementById('prodPrice');
  const hintEl = document.getElementById('prodFxHint');
  if (!fxInput || !fxCurrency || !prodPriceInput) return;

  const amount = Number(fxInput.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    showToast('ກະລຸນາປ້ອນຈຳນວນເງິນທີ່ຕ້ອງການແປງ');
    fxInput.focus();
    return;
  }

  await fetchRealtimeLakRates(false);

  const code = fxCurrency.value;
  const rate = Number(fxState.ratesToLak[code] || FALLBACK_LAK_RATES[code] || 0);
  if (rate <= 0) {
    showToast('ບໍ່ພົບອັດຕາແລກປ່ຽນ');
    return;
  }

  const lakTotal = Math.round(amount * rate);
  prodPriceInput.value = lakTotal;

  if (hintEl) {
    hintEl.textContent = `${amount.toLocaleString('en-US')} ${code} × ${rate.toLocaleString('en-US', { maximumFractionDigits: 4 })} = ${lakTotal.toLocaleString('en-US')} LAK (${fxState.source})`;
  }
  showToast(`ແປງເປັນ ${lakTotal.toLocaleString('en-US')} LAK ແລ້ວ`);
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const token = document.getElementById('adminTokenInput').value.trim();
  if (!token) return;
  adminState.token = token;
  sessionStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, token);
  setAuthenticatedUI(true);
  await loadAllAdminData();
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  adminState.token = '';
  sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
  setAuthenticatedUI(false);
});

document.getElementById('refreshBtn').addEventListener('click', () => loadAllAdminData());

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab;
    ['products', 'channels', 'orders'].forEach((tab) => {
      document.getElementById(`tab-${tab}`).style.display = tab === target ? 'block' : 'none';
    });
  });
});

document.getElementById('productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const existingId = document.getElementById('prodId').value.trim();
  const name = document.getElementById('prodName').value.trim();
  const desc = document.getElementById('prodDesc').value.trim();
  const product = {
    id: existingId || `PRD-${Date.now().toString().slice(-6)}`,
    category: document.getElementById('prodCategory').value,
    price: Number(document.getElementById('prodPrice').value || 0),
    rating: 5,
    badge: document.getElementById('prodBadge').value.trim(),
    img: document.getElementById('prodImg').value.trim(),
    i18n: {
      lo: { name, desc },
      th: { name, desc },
      vi: { name, desc },
      en: { name, desc }
    }
  };

  const res = await StoreAPI.adminSaveProduct(product, adminState.token);
  if (res?.status === 'ok') {
    showToast('ບັນທຶກສິນຄ້າສຳເລັດ');
    e.target.reset();
    document.getElementById('prodId').value = '';
    const hintEl = document.getElementById('prodFxHint');
    if (hintEl) hintEl.textContent = 'ກົດ "ແປງເປັນ LAK" ເພື່ອດຶງເລດ Real-time ແລ້ວໃສ່ລາຄາກີບອັດຕະໂນມັດ';
    await loadAllAdminData();
  } else {
    showToast(res?.message || 'ບັນທຶກບໍ່ສຳເລັດ');
  }
});

document.getElementById('resetProductFormBtn').addEventListener('click', () => {
  document.getElementById('productForm').reset();
  document.getElementById('prodId').value = '';
  const hintEl = document.getElementById('prodFxHint');
  if (hintEl) hintEl.textContent = 'ກົດ "ແປງເປັນ LAK" ເພື່ອດຶງເລດ Real-time ແລ້ວໃສ່ລາຄາກີບອັດຕະໂນມັດ';
});

document.getElementById('prodFxApplyBtn')?.addEventListener('click', convertToProdPriceLak);

document.getElementById('prodFxInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    convertToProdPriceLak();
  }
});

document.getElementById('channelForm').addEventListener('submit', (e) => {
  e.preventDefault();
  adminState.channels.push({
    id: `pay-${Date.now().toString().slice(-6)}`,
    type: document.getElementById('chType').value,
    name: document.getElementById('chName').value.trim(),
    account: document.getElementById('chAccount').value.trim(),
    holder: document.getElementById('chHolder').value.trim(),
    qrUrl: document.getElementById('chQrUrl').value.trim(),
    note: document.getElementById('chNote').value.trim()
  });
  renderChannels();
  e.target.reset();
  showToast('ເພີ່ມຊ່ອງທາງຊຳລະໃນລາຍການແລ້ວ (ກົດບັນທຶກທັງໝົດເພື່ອສົ່ງຂຶ້ນລະບົບ)');
});

document.getElementById('saveAllChannelsBtn').addEventListener('click', async () => {
  const res = await StoreAPI.adminSaveChannels(adminState.channels, adminState.token);
  if (res?.status === 'ok') {
    showToast('ບັນທຶກຊ່ອງທາງຊຳລະສຳເລັດ');
    await loadAllAdminData();
  } else {
    showToast(res?.message || 'ບັນທຶກບໍ່ສຳເລັດ');
  }
});

document.getElementById('fxBtn')?.addEventListener('click', async () => {
  const modal = document.getElementById('fxModal');
  if (!modal) return;
  modal.style.display = 'flex';
  renderFxModal();
  await fetchRealtimeLakRates(false);
});

document.getElementById('closeFxBtn')?.addEventListener('click', () => {
  const modal = document.getElementById('fxModal');
  if (modal) modal.style.display = 'none';
});

document.getElementById('fxModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'fxModal') {
    e.currentTarget.style.display = 'none';
  }
});

document.getElementById('refreshFxBtn')?.addEventListener('click', () => {
  fetchRealtimeLakRates(true);
});

document.getElementById('fxAmountInput')?.addEventListener('input', updateFxConverter);
document.getElementById('fxCurrencySelect')?.addEventListener('change', updateFxConverter);

if (adminState.token) {
  setAuthenticatedUI(true);
  loadAllAdminData();
} else {
  setAuthenticatedUI(false);
}
