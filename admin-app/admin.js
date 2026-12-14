const API_BASE_URL = "https://vong-store.saisathomevongvilay.workers.dev";
const TOKEN_STORAGE_KEY = "vongvilay_admin_token";
const MARKUP_RATE = 0.6; // ເກັງກຳໄລ 60% ຈາກຕົ້ນທຶນ (x 1.60)
const ROUND_STEP = 1000; // ປັດເສດຂຶ້ນເປັນຫຼັກ 1,000 ກີບ
const DEFAULT_CATEGORIES = ["electronics", "accessories", "home"];

const state = {
  token: sessionStorage.getItem(TOKEN_STORAGE_KEY) || "",
  products: [],
  channels: [],
  orders: [],
  categories: [...DEFAULT_CATEGORIES],
  fxRatesToLak: {
    LAK: 1,
    USD: 21500,
    THB: 620,
    CNY: 2980,
    VND: 0.85,
  },
  fxUpdatedAt: "",
  lastCostLak: 0,
};

// DOM Elements
const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginForm = document.getElementById("loginForm");
const adminTokenInput = document.getElementById("adminTokenInput");
const logoutBtn = document.getElementById("logoutBtn");
const refreshBtn = document.getElementById("refreshBtn");

const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = {
  products: document.getElementById("tab-products"),
  channels: document.getElementById("tab-channels"),
  orders: document.getElementById("tab-orders"),
};

// Product Form, Category, Stars & FX + 60% Markup Elements
const productForm = document.getElementById("productForm");
const prodIdEl = document.getElementById("prodId");
const prodNameEl = document.getElementById("prodName");
const prodCategoryEl = document.getElementById("prodCategory");
const newCategoryInputEl = document.getElementById("newCategoryInput");
const addCategoryBtn = document.getElementById("addCategoryBtn");

const starButtonsEl = document.getElementById("starButtons");
const starBtnList = document.querySelectorAll(".star-btn");
const prodRatingInputEl = document.getElementById("prodRatingInput");
const prodRatingLabelEl = document.getElementById("prodRatingLabel");

const prodPriceEl = document.getElementById("prodPrice");
const prodFxInputEl = document.getElementById("prodFxInput");
const prodFxCurrencyEl = document.getElementById("prodFxCurrency");
const prodFxApplyBtn = document.getElementById("prodFxApplyBtn");
const prodAutoMarkup60El = document.getElementById("prodAutoMarkup60");
const prodMarkup60Btn = document.getElementById("prodMarkup60Btn");
const prodFxHintEl = document.getElementById("prodFxHint");
const prodBadgeEl = document.getElementById("prodBadge");
const prodImgEl = document.getElementById("prodImg");
const prodDescEl = document.getElementById("prodDesc");
const resetProductFormBtn = document.getElementById("resetProductFormBtn");
const adminProductsListEl = document.getElementById("adminProductsList");

// Channel Elements
const channelForm = document.getElementById("channelForm");
const chTypeEl = document.getElementById("chType");
const chNameEl = document.getElementById("chName");
const chAccountEl = document.getElementById("chAccount");
const chHolderEl = document.getElementById("chHolder");
const chQrUrlEl = document.getElementById("chQrUrl");
const chNoteEl = document.getElementById("chNote");
const adminChannelsListEl = document.getElementById("adminChannelsList");
const saveAllChannelsBtn = document.getElementById("saveAllChannelsBtn");

// Orders Element
const adminOrdersListEl = document.getElementById("adminOrdersList");

// FX Modal Elements
const fxBtn = document.getElementById("fxBtn");
const fxModal = document.getElementById("fxModal");
const closeFxBtn = document.getElementById("closeFxBtn");
const refreshFxBtn = document.getElementById("refreshFxBtn");
const fxMetaEl = document.getElementById("fxMeta");
const fxRatesGridEl = document.getElementById("fxRatesGrid");
const fxAmountInputEl = document.getElementById("fxAmountInput");
const fxCurrencySelectEl = document.getElementById("fxCurrencySelect");
const fxConvertedResultEl = document.getElementById("fxConvertedResult");

const toastEl = document.getElementById("toast");

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2600);
}

function formatLak(value) {
  return `${Math.round(Number(value || 0)).toLocaleString("en-US")} LAK`;
}

function roundUpLak(amount) {
  return Math.ceil(Number(amount || 0) / ROUND_STEP) * ROUND_STEP;
}

function applyMarkup60(costLak) {
  const cleanCost = Math.max(0, Number(costLak || 0));
  const sellingPrice = roundUpLak(cleanCost * (1 + MARKUP_RATE));
  const profitLak = Math.max(0, sellingPrice - cleanCost);
  return { costLak: cleanCost, sellingPrice, profitLak };
}

function clampRating(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 5;
  const clamped = Math.min(5, Math.max(1, num));
  return Math.round(clamped * 2) / 2;
}

function setRatingValue(val) {
  const rating = clampRating(val);
  prodRatingInputEl.value = rating;
  prodRatingLabelEl.textContent = `${rating.toFixed(1)} / 5`;

  const roundedStars = Math.round(rating);
  starBtnList.forEach((btn) => {
    const starNum = Number(btn.dataset.star);
    btn.classList.toggle("active", starNum <= roundedStars);
  });
}

function renderStarsText(ratingVal) {
  const rating = clampRating(ratingVal);
  const full = Math.round(rating);
  return `${"★".repeat(full)}${"☆".repeat(5 - full)} (${rating.toFixed(1)})`;
}

function syncCategories(selectedValue = "") {
  const merged = new Set(DEFAULT_CATEGORIES);
  state.categories.forEach((c) => c && merged.add(String(c).trim()));
  state.products.forEach((p) => p.category && merged.add(String(p.category).trim()));
  if (selectedValue) merged.add(String(selectedValue).trim());

  state.categories = Array.from(merged);
  const current = selectedValue || prodCategoryEl.value || "electronics";

  prodCategoryEl.innerHTML = state.categories
    .map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`)
    .join("");

  if (state.categories.includes(current)) {
    prodCategoryEl.value = current;
  }
}

function normalizeImageUrl(url = "") {
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
  }
  return trimmed;
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// ດຶງອັດຕາແລກປ່ຽນ Real-time (Base USD -> ແປງທຽບກັບ LAK)
async function fetchRealtimeFxRates(forceNotify = false) {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await res.json();
    if (data && data.result === "success" && data.rates && data.rates.LAK) {
      const lakPerUsd = Number(data.rates.LAK);
      state.fxRatesToLak = {
        LAK: 1,
        USD: lakPerUsd,
        THB: data.rates.THB ? lakPerUsd / Number(data.rates.THB) : state.fxRatesToLak.THB,
        CNY: data.rates.CNY ? lakPerUsd / Number(data.rates.CNY) : state.fxRatesToLak.CNY,
        VND: data.rates.VND ? lakPerUsd / Number(data.rates.VND) : state.fxRatesToLak.VND,
      };
      state.fxUpdatedAt = new Date().toLocaleString("lo-LA");
      renderFxModal();
      if (forceNotify) showToast("ອັບເດດເລດເງິນ Real-time ສຳເລັດ");
      return;
    }
    throw new Error("Invalid FX response");
  } catch {
    state.fxUpdatedAt = state.fxUpdatedAt || "ໃຊ້ເລດສຳຮອງຊົ່ວຄາວ";
    renderFxModal();
    if (forceNotify) showToast("ບໍ່ສາມາດດຶງເລດໃໝ່ໄດ້, ໃຊ້ເລດທີ່ມີຢູ່");
  }
}

function renderFxModal() {
  fxMetaEl.textContent = `ອັບເດດ: ${state.fxUpdatedAt || "ກຳລັງໂຫຼດ"}`;
  const currencies = ["USD", "THB", "CNY", "VND"];
  fxRatesGridEl.innerHTML = currencies
    .map((code) => {
      const rate = state.fxRatesToLak[code] || 0;
      return `
        <div class="fx-box">
          <div style="font-size:12px;color:var(--muted);font-weight:700;">1 ${code}</div>
          <div style="font-size:16px;font-weight:800;margin-top:2px;">${rate.toLocaleString("en-US", { maximumFractionDigits: 2 })} LAK</div>
        </div>
      `;
    })
    .join("");

  const amount = Number(fxAmountInputEl.value || 0);
  const selectedCode = fxCurrencySelectEl.value || "USD";
  const rate = state.fxRatesToLak[selectedCode] || 1;
  const converted = amount * rate;
  fxConvertedResultEl.textContent = `= ${converted.toLocaleString("en-US", { maximumFractionDigits: 0 })} LAK`;
}

// ແປງເງິນຕ່າງປະເທດເປັນກີບ + ຄິດໄລ່ກຳໄລ 60%
function convertForeignToLak(withMarkup = prodAutoMarkup60El.checked) {
  const foreignAmount = Number(prodFxInputEl.value || 0);
  const currency = prodFxCurrencyEl.value || "USD";
  const rate = state.fxRatesToLak[currency] || 0;

  if (foreignAmount <= 0 || rate <= 0) {
    showToast("ກະລຸນາປ້ອນຈຳນວນເງິນຕ່າງປະເທດໃຫ້ຖືກຕ້ອງ");
    return;
  }

  const costLak = Math.round(foreignAmount * rate);
  state.lastCostLak = costLak;

  if (withMarkup) {
    const { sellingPrice, profitLak } = applyMarkup60(costLak);
    prodPriceEl.value = sellingPrice;
    prodFxHintEl.textContent = `ຕົ້ນທຶນ: ${formatLak(costLak)} (${foreignAmount} ${currency}) | ກຳໄລ 60%: +${formatLak(profitLak)} → ລາຄາຂາຍ: ${formatLak(sellingPrice)}`;
    showToast("ແປງເລດ ແລະ ບວກກຳໄລ 60% ແລ້ວ");
  } else {
    prodPriceEl.value = costLak;
    prodFxHintEl.textContent = `ຕົ້ນທຶນ: ${formatLak(costLak)} (${foreignAmount} ${currency}) — ຍັງບໍ່ໄດ້ບວກກຳໄລ 60%`;
    showToast("ແປງເປັນກີບ (ຕົ້ນທຶນ) ແລ້ວ");
  }
}

// ກົດປຸ່ມ "+60% ກຳໄລ"
function handleManualMarkup60() {
  const currentVal = Number(prodPriceEl.value || 0);
  const baseCost = state.lastCostLak > 0 && currentVal === state.lastCostLak
    ? state.lastCostLak
    : currentVal;

  if (baseCost <= 0) {
    showToast("ກະລຸນາປ້ອນລາຄາ ຫຼື ແປງເງິນຕ່າງປະເທດກ່ອນ");
    return;
  }

  state.lastCostLak = baseCost;
  const { costLak, sellingPrice, profitLak } = applyMarkup60(baseCost);
  prodPriceEl.value = sellingPrice;
  prodFxHintEl.textContent = `ຕົ້ນທຶນ: ${formatLak(costLak)} | ກຳໄລ 60%: +${formatLak(profitLak)} → ລາຄາຂາຍ: ${formatLak(sellingPrice)}`;
  showToast("ບວກກຳໄລ 60% ສຳເລັດ");
}

// API Helper
async function apiRequest(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (state.token) {
    headers["Authorization"] = `Bearer ${state.token}`;
    headers["X-Admin-Token"] = state.token;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error("UNAUTHORIZED");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

function setAuthState(isLoggedIn, token = "") {
  if (isLoggedIn) {
    state.token = token;
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    loginSection.style.display = "none";
    dashboardSection.style.display = "block";
    logoutBtn.style.display = "inline-flex";
  } else {
    state.token = "";
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    loginSection.style.display = "block";
    dashboardSection.style.display = "none";
    logoutBtn.style.display = "none";
  }
}

async function loadAllData() {
  try {
    const [productsRes, channelsRes, ordersRes] = await Promise.all([
      apiRequest("/api/products"),
      apiRequest("/api/channels"),
      apiRequest("/api/orders"),
    ]);

    state.products = Array.isArray(productsRes) ? productsRes : productsRes.products || productsRes.data || [];
    state.channels = Array.isArray(channelsRes) ? channelsRes : channelsRes.channels || channelsRes.data || [];
    state.orders = Array.isArray(ordersRes) ? ordersRes : ordersRes.orders || ordersRes.data || [];

    syncCategories();
    renderProducts();
    renderChannels();
    renderOrders();
  } catch (err) {
    if (err.message === "UNAUTHORIZED") {
      setAuthState(false);
      showToast("Token / PIN ບໍ່ຖືກຕ້ອງ ຫຼື ໝົດອາຍຸ");
    } else {
      showToast(`ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ: ${err.message}`);
    }
  }
}

function renderProducts() {
  if (!state.products.length) {
    adminProductsListEl.innerHTML = `<p style="color:var(--muted);font-size:13px;">ຍັງບໍ່ມີສິນຄ້າໃນລະບົບ.</p>`;
    return;
  }

  adminProductsListEl.innerHTML = state.products
    .map((prod) => {
      const id = prod.id ?? prod._id ?? "";
      const imgSrc = normalizeImageUrl(prod.img || prod.image || "");
      const stars = renderStarsText(prod.rating ?? prod.stars ?? 5);
      return `
        <div class="item-card">
          ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(prod.name || "")}" class="item-thumb" />` : ""}
          <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
            <strong>${escapeHtml(prod.name || "")}</strong>
            ${prod.badge ? `<span class="brand-badge">${escapeHtml(prod.badge)}</span>` : ""}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:var(--muted);">
            <span>ໝວດໝູ່: ${escapeHtml(prod.category || "-")}</span>
            <span class="star-display">${escapeHtml(stars)}</span>
          </div>
          <div style="font-size:15px;font-weight:800;color:var(--accent);">${formatLak(prod.price)}</div>
          ${prod.desc ? `<p style="font-size:12.5px;color:var(--muted);">${escapeHtml(prod.desc)}</p>` : ""}
          <div style="display:flex;gap:8px;margin-top:auto;padding-top:6px;">
            <button type="button" class="btn btn-light" style="flex:1;" data-edit-product="${escapeHtml(String(id))}">ແກ້ໄຂ</button>
            <button type="button" class="btn btn-danger" style="flex:1;" data-delete-product="${escapeHtml(String(id))}">ລຶບ</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderChannels() {
  if (!state.channels.length) {
    adminChannelsListEl.innerHTML = `<p style="color:var(--muted);font-size:13px;">ຍັງບໍ່ມີຊ່ອງທາງຊຳລະ.</p>`;
    return;
  }

  adminChannelsListEl.innerHTML = state.channels
    .map((ch, idx) => `
      <div class="item-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${escapeHtml(ch.name || "")}</strong>
          <span class="brand-badge">${escapeHtml(ch.type || "qr")}</span>
        </div>
        <div style="font-size:13px;">ບັນຊີ/ເບີ: <strong>${escapeHtml(ch.account || "")}</strong></div>
        ${ch.holder ? `<div style="font-size:12.5px;color:var(--muted);">ຊື່ບັນຊີ: ${escapeHtml(ch.holder)}</div>` : ""}
        ${ch.note ? `<div style="font-size:12px;color:var(--muted);">${escapeHtml(ch.note)}</div>` : ""}
        <button type="button" class="btn btn-danger" style="margin-top:6px;" data-remove-channel="${idx}">ລຶບຊ່ອງທາງ</button>
      </div>
    `)
    .join("");
}

function renderOrders() {
  if (!state.orders.length) {
    adminOrdersListEl.innerHTML = `<p style="color:var(--muted);font-size:13px;">ຍັງບໍ່ມີຄຳສັ່ງຊື້.</p>`;
    return;
  }

  adminOrdersListEl.innerHTML = state.orders
    .map((order) => {
      const id = order.id ?? order._id ?? "";
      const status = order.status || "pending";
      return `
        <div class="order-row">
          <div class="order-top">
            <div>
              <strong>Order #${escapeHtml(String(id))}</strong>
              <span style="font-size:12px;color:var(--muted);margin-left:8px;">${escapeHtml(order.customerName || order.customer || "")}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <strong style="color:var(--accent);">${formatLak(order.total || order.totalPrice || 0)}</strong>
              <select data-order-status="${escapeHtml(String(id))}" style="padding:5px 8px;border-radius:8px;border:1px solid var(--border);font-size:12px;">
                <option value="pending" ${status === "pending" ? "selected" : ""}>pending</option>
                <option value="paid" ${status === "paid" ? "selected" : ""}>paid</option>
                <option value="completed" ${status === "completed" ? "selected" : ""}>completed</option>
                <option value="cancelled" ${status === "cancelled" ? "selected" : ""}>cancelled</option>
              </select>
            </div>
          </div>
          ${order.note ? `<div style="font-size:12.5px;color:var(--muted);">ໝາຍເຫດ: ${escapeHtml(order.note)}</div>` : ""}
        </div>
      `;
    })
    .join("");
}

function resetProductForm() {
  prodIdEl.value = "";
  productForm.reset();
  syncCategories("electronics");
  setRatingValue(5);
  prodAutoMarkup60El.checked = true;
  state.lastCostLak = 0;
  prodFxHintEl.textContent = 'ປ້ອນເງິນຕ່າງປະເທດແລ້ວກົດ "ແປງເປັນ LAK" ເພື່ອຄິດໄລ່ຕົ້ນທຶນ + ກຳໄລ 60%';
}

// Category & Star Events
addCategoryBtn.addEventListener("click", () => {
  const newCat = newCategoryInputEl.value.trim();
  if (!newCat) {
    showToast("ກະລຸນາພິມຊື່ໝວດໝູ່ໃໝ່ກ່ອນ");
    return;
  }
  syncCategories(newCat);
  prodCategoryEl.value = newCat;
  newCategoryInputEl.value = "";
  showToast(`ເພີ່ມໝວດໝູ່ "${newCat}" ແລ້ວ`);
});

starButtonsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-star]");
  if (!btn) return;
  setRatingValue(btn.dataset.star);
});

prodRatingInputEl.addEventListener("input", () => {
  setRatingValue(prodRatingInputEl.value);
});

// Auth & Navigation Events
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = adminTokenInput.value.trim();
  if (!token) return;
  setAuthState(true, token);
  await loadAllData();
});

logoutBtn.addEventListener("click", () => {
  setAuthState(false);
  adminTokenInput.value = "";
  showToast("ອອກຈາກລະບົບແລ້ວ");
});

refreshBtn.addEventListener("click", async () => {
  if (!state.token) return;
  await loadAllData();
  showToast("Sync ຂໍ້ມູນສຳເລັດ");
});

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetTab = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle("active", b === btn));
    Object.entries(tabPanels).forEach(([key, panel]) => {
      panel.style.display = key === targetTab ? "block" : "none";
    });
  });
});

// FX & 60% Markup Events
prodFxApplyBtn.addEventListener("click", () => convertForeignToLak(prodAutoMarkup60El.checked));
prodMarkup60Btn.addEventListener("click", handleManualMarkup60);

prodPriceEl.addEventListener("input", () => {
  const current = Number(prodPriceEl.value || 0);
  if (state.lastCostLak > 0 && current > 0) {
    const profit = current - state.lastCostLak;
    const pct = ((profit / state.lastCostLak) * 100).toFixed(1);
    prodFxHintEl.textContent = `ຕົ້ນທຶນ: ${formatLak(state.lastCostLak)} | ກຳໄລ: ${profit >= 0 ? "+" : ""}${formatLak(profit)} (${pct}%) → ລາຄາຂາຍ: ${formatLak(current)}`;
  }
});

// Product CRUD Events
productForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rating = clampRating(prodRatingInputEl.value);
  const payload = {
    name: prodNameEl.value.trim(),
    category: prodCategoryEl.value,
    rating,
    stars: rating,
    price: Number(prodPriceEl.value || 0),
    costLak: state.lastCostLak || undefined,
    markupPercent: 60,
    badge: prodBadgeEl.value.trim(),
    img: prodImgEl.value.trim(),
    desc: prodDescEl.value.trim(),
  };

  try {
    const id = prodIdEl.value.trim();
    if (id) {
      await apiRequest(`/api/products/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      showToast("ແກ້ໄຂສິນຄ້າສຳເລັດ");
    } else {
      await apiRequest("/api/products", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showToast("ເພີ່ມສິນຄ້າສຳເລັດ");
    }
    resetProductForm();
    await loadAllData();
  } catch (err) {
    showToast(`ບັນທຶກສິນຄ້າບໍ່ສຳເລັດ: ${err.message}`);
  }
});

resetProductFormBtn.addEventListener("click", resetProductForm);

adminProductsListEl.addEventListener("click", async (e) => {
  const editId = e.target.closest("[data-edit-product]")?.dataset.editProduct;
  const deleteId = e.target.closest("[data-delete-product]")?.dataset.deleteProduct;

  if (editId) {
    const prod = state.products.find((p) => String(p.id ?? p._id) === editId);
    if (!prod) return;
    prodIdEl.value = editId;
    prodNameEl.value = prod.name || "";
    syncCategories(prod.category || "electronics");
    prodCategoryEl.value = prod.category || "electronics";
    setRatingValue(prod.rating ?? prod.stars ?? 5);
    prodPriceEl.value = prod.price || 0;
    state.lastCostLak = Number(prod.costLak || 0);
    prodBadgeEl.value = prod.badge || "";
    prodImgEl.value = prod.img || prod.image || "";
    prodDescEl.value = prod.desc || "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (deleteId) {
    try {
      await apiRequest(`/api/products/${encodeURIComponent(deleteId)}`, { method: "DELETE" });
      showToast("ລຶບສິນຄ້າແລ້ວ");
      await loadAllData();
    } catch (err) {
      showToast(`ລຶບບໍ່ສຳເລັດ: ${err.message}`);
    }
  }
});

// Channels Events
channelForm.addEventListener("submit", (e) => {
  e.preventDefault();
  state.channels.push({
    type: chTypeEl.value,
    name: chNameEl.value.trim(),
    account: chAccountEl.value.trim(),
    holder: chHolderEl.value.trim(),
    qrUrl: chQrUrlEl.value.trim(),
    note: chNoteEl.value.trim(),
  });
  channelForm.reset();
  renderChannels();
  showToast("ເພີ່ມຊ່ອງທາງຊຳລະໃນລາຍການແລ້ວ (ກົດບັນທຶກທັງໝົດເພື່ອຢືນຢັນ)");
});

adminChannelsListEl.addEventListener("click", (e) => {
  const idx = e.target.closest("[data-remove-channel]")?.dataset.removeChannel;
  if (idx === undefined) return;
  state.channels.splice(Number(idx), 1);
  renderChannels();
});

saveAllChannelsBtn.addEventListener("click", async () => {
  try {
    await apiRequest("/api/channels", {
      method: "PUT",
      body: JSON.stringify({ channels: state.channels }),
    });
    showToast("ບັນທຶກຊ່ອງທາງຊຳລະທັງໝົດສຳເລັດ");
  } catch (err) {
    showToast(`ບັນທຶກຊ່ອງທາງບໍ່ສຳເລັດ: ${err.message}`);
  }
});

// Orders Events
adminOrdersListEl.addEventListener("change", async (e) => {
  const select = e.target.closest("[data-order-status]");
  if (!select) return;
  const orderId = select.dataset.orderStatus;
  try {
    await apiRequest(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: select.value }),
    });
    showToast("ອັບເດດສະຖານະຄຳສັ່ງຊື້ແລ້ວ");
  } catch (err) {
    showToast(`ອັບເດດບໍ່ສຳເລັດ: ${err.message}`);
  }
});

// FX Modal Events
fxBtn.addEventListener("click", async () => {
  fxModal.style.display = "flex";
  renderFxModal();
  await fetchRealtimeFxRates(false);
});

closeFxBtn.addEventListener("click", () => {
  fxModal.style.display = "none";
});

fxModal.addEventListener("click", (e) => {
  if (e.target === fxModal) fxModal.style.display = "none";
});

refreshFxBtn.addEventListener("click", () => fetchRealtimeFxRates(true));
fxAmountInputEl.addEventListener("input", renderFxModal);
fxCurrencySelectEl.addEventListener("change", renderFxModal);

// Init
(async function init() {
  syncCategories();
  setRatingValue(5);
  await fetchRealtimeFxRates(false);
  if (state.token) {
    setAuthState(true, state.token);
    await loadAllData();
  }
})();
