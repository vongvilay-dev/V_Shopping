const ADMIN_PIN = '99922246';
const CUSTOM_PRODUCTS_KEY = 'vs_custom_products';
const PAYMENT_CHANNELS_KEY = 'vs_payment_channels_v2';
const ADMIN_SESSION_KEY = 'vs_admin_verified';

let products = JSON.parse(localStorage.getItem(CUSTOM_PRODUCTS_KEY) || '[]');
let channels = JSON.parse(localStorage.getItem(PAYMENT_CHANNELS_KEY) || '[]');

function isVerified() {
  return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
}

function syncView() {
  const ok = isVerified();
  document.getElementById('loginBox').style.display = ok ? 'none' : 'block';
  document.getElementById('adminWorkspace').style.display = ok ? 'block' : 'none';
  document.getElementById('logoutBtn').style.display = ok ? 'inline-block' : 'none';
  if (ok) {
    renderAdminProducts();
    renderAdminChannels();
  }
}

function loginAdmin() {
  const pin = document.getElementById('pinInput').value.trim();
  if (pin !== ADMIN_PIN) {
    alert('ລະຫັດ PIN ບໍ່ຖືກຕ້ອງ');
    return;
  }
  sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  document.getElementById('pinInput').value = '';
  syncView();
}

function logoutAdmin() {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  syncView();
}

function saveProduct(e) {
  e.preventDefault();
  if (!isVerified()) return;

  const editId = document.getElementById('editId').value;
  const name = document.getElementById('pName').value.trim();
  const price = Number(document.getElementById('pPrice').value || 0);
  const category = document.getElementById('pCat').value;
  const badge = (document.getElementById('pBadge').value || 'NEW').trim();
  const img = (document.getElementById('pImg').value || '').trim();
  const desc = document.getElementById('pDesc').value.trim();

  if (editId) {
    products = products.map((p) =>
      p.id === editId
        ? { ...p, price, category, badge, img, i18n: { lo: { name, desc }, th: { name, desc }, vi: { name, desc }, en: { name, desc } } }
        : p
    );
  } else {
    products.unshift({
      id: `custom-${Date.now()}`,
      category,
      price,
      rating: 5,
      badge,
      img,
      i18n: { lo: { name, desc }, th: { name, desc }, vi: { name, desc }, en: { name, desc } }
    });
  }

  localStorage.setItem(CUSTOM_PRODUCTS_KEY, JSON.stringify(products));
  resetProductForm();
  renderAdminProducts();
  alert('ບັນທຶກສິນຄ້າສຳເລັດແລ້ວ');
}

function editProduct(id) {
  const target = products.find((p) => p.id === id);
  if (!target) return;
  const txt = target.i18n.lo || target.i18n.en;
  document.getElementById('editId').value = target.id;
  document.getElementById('pName').value = txt.name;
  document.getElementById('pPrice').value = target.price;
  document.getElementById('pCat').value = target.category;
  document.getElementById('pBadge').value = target.badge || '';
  document.getElementById('pImg').value = target.img || '';
  document.getElementById('pDesc').value = txt.desc;
}

function deleteProduct(id) {
  if (!isVerified()) return;
  products = products.filter((p) => p.id !== id);
  localStorage.setItem(CUSTOM_PRODUCTS_KEY, JSON.stringify(products));
  renderAdminProducts();
}

function resetProductForm() {
  document.getElementById('productForm').reset();
  document.getElementById('editId').value = '';
}

function renderAdminProducts() {
  const el = document.getElementById('adminProductList');
  if (!products.length) {
    el.innerHTML = '<p style="color:#64748b;">ຍັງບໍ່ມີສິນຄ້າທີ່ໂພດເອງ</p>';
    return;
  }
  el.innerHTML = products
    .map((p) => {
      const txt = p.i18n.lo || p.i18n.en;
      return `
        <div class="card">
          <strong>${txt.name}</strong>
          <div>ລາຄາ: ${Number(p.price).toLocaleString('en-US')} ₭</div>
          <small style="color:#64748b;">${p.category} • ${p.badge || '-'}</small>
          <div style="margin-top:10px;display:flex;gap:8px;">
            <button class="btn" onclick="editProduct('${p.id}')">ແກ້ໄຂ</button>
            <button class="btn btn-danger" onclick="deleteProduct('${p.id}')">ລົບ</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderAdminChannels() {
  const el = document.getElementById('adminChannelList');
  if (!channels.length) {
    el.innerHTML = '<p style="color:#64748b;">ຍັງບໍ່ມີຊ່ອງທາງຊຳລະທີ່ບັນທຶກໄວ້</p>';
    return;
  }
  el.innerHTML = channels
    .map(
      (c) => `
      <div class="card">
        <strong>${c.name}</strong>
        <div>${c.account}</div>
        <small style="color:#64748b;">${c.holder || ''}</small>
      </div>
    `
    )
    .join('');
}

syncView();
