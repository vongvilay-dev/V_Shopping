const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet()
  ? SpreadsheetApp.getActiveSpreadsheet().getId()
  : '';

const SHEET_NAMES = {
  PRODUCTS: 'Products',
  CHANNELS: 'PaymentChannels',
  ORDERS: 'Orders',
  PROMO_CLAIMS: 'PromoClaims'
};

const DEFAULT_CAMPAIGN_ID = 'SAVE10_2026_12';
const PROMO_CODE = 'SAVE10';
const PROMO_RATE = 0.10;

function getDb() {
  return SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet(name, headers) {
  const ss = getDb();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.appendRow(headers);
    }
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getAdminTokenExpected() {
  const props = PropertiesService.getScriptProperties();
  const propToken = String(props.getProperty('ADMIN_TOKEN') || '').trim();
  return propToken || '99922246';
}


function isAdminAuthorized(token) {
  const expected = getAdminTokenExpected();
  if (!expected) return false;
  return String(token || '').trim() === expected;
}

function getActiveCampaignId() {
  const props = PropertiesService.getScriptProperties();
  return String(props.getProperty('PROMO_CAMPAIGN_ID') || DEFAULT_CAMPAIGN_ID).trim();
}

// ==========================================
// doGet: ຮັບຄຳຂໍອ່ານຂໍ້ມູນ (GET)
// ==========================================
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || '').trim();

    if (action === 'products') {
      return jsonResponse({
        status: 'ok',
        products: readProducts()
      });
    }

    if (action === 'payment_channels') {
      return jsonResponse({
        status: 'ok',
        channels: readPaymentChannels()
      });
    }

    if (action === 'promo_info') {
      return jsonResponse({
        status: 'ok',
        code: PROMO_CODE,
        discountRate: PROMO_RATE,
        campaignId: getActiveCampaignId()
      });
    }

    if (action === 'admin_orders') {
      if (!isAdminAuthorized(params.token)) {
        return jsonResponse({ status: 'error', message: 'Unauthorized admin token' });
      }
      return jsonResponse({
        status: 'ok',
        orders: readOrders()
      });
    }

    return jsonResponse({
      status: 'ok',
      message: 'VONGVILAY STORE GAS API ready'
    });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      message: err && err.message ? err.message : String(err)
    });
  }
}

// ==========================================
// doPost: ຮັບຄຳຂໍຂຽນ / ອັບເດດ / ລົບ (POST)
// ==========================================
function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = String(payload.action || (payload.id ? 'create_order' : '')).trim();

    // --- ຝັ່ງ User ---
    if (action === 'check_promo') {
      return jsonResponse(evaluatePromoEligibility(payload));
    }

    if (action === 'create_order') {
      return jsonResponse(handleCreateOrder(payload.order || payload));
    }

    if (action === 'cancel_order') {
      return jsonResponse(handleCancelOrder(payload));
    }

    // --- ຝັ່ງ Admin (ຕ້ອງມີ adminToken ທີ່ຖືກຕ້ອງ) ---
    if (!isAdminAuthorized(payload.adminToken)) {
      return jsonResponse({ status: 'error', message: 'Unauthorized admin token' });
    }

    if (action === 'save_product') {
      return jsonResponse(upsertProduct(payload.product));
    }

    if (action === 'delete_product') {
      return jsonResponse(deleteProductById(payload.productId));
    }

    if (action === 'save_channels') {
      return jsonResponse(replacePaymentChannels(payload.channels || []));
    }

    if (action === 'update_order_status') {
      return jsonResponse(updateOrderStatus(payload.orderId, payload.status));
    }

    return jsonResponse({ status: 'error', message: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      message: err && err.message ? err.message : String(err)
    });
  }
}

// ==========================================
// ຈັດການ Products
// ==========================================
function readProducts() {
  const sheet = getOrCreateSheet(SHEET_NAMES.PRODUCTS, ['id', 'json']);
  const rows = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const rawJson = rows[i][1];
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && parsed.id) list.push(parsed);
    } catch (_) {}
  }
  return list;
}

function upsertProduct(product) {
  if (!product || !product.id) {
    return { status: 'error', message: 'Missing product id' };
  }
  const sheet = getOrCreateSheet(SHEET_NAMES.PRODUCTS, ['id', 'json']);
  const rows = sheet.getDataRange().getValues();
  const cleanProd = {
    id: String(product.id).trim(),
    category: String(product.category || 'electronics').trim(),
    price: Number(product.price || 0),
    rating: Number(product.rating || 5),
    badge: String(product.badge || '').trim(),
    img: String(product.img || '').trim(),
    i18n: product.i18n || {
      lo: { name: product.name || product.id, desc: product.desc || '' },
      th: { name: product.name || product.id, desc: product.desc || '' },
      vi: { name: product.name || product.id, desc: product.desc || '' },
      en: { name: product.name || product.id, desc: product.desc || '' }
    }
  };

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === cleanProd.id) {
      sheet.getRange(i + 1, 2).setValue(JSON.stringify(cleanProd));
      return { status: 'ok', product: cleanProd };
    }
  }

  sheet.appendRow([cleanProd.id, JSON.stringify(cleanProd)]);
  return { status: 'ok', product: cleanProd };
}

function deleteProductById(productId) {
  const targetId = String(productId || '').trim();
  if (!targetId) return { status: 'error', message: 'Missing productId' };

  const sheet = getOrCreateSheet(SHEET_NAMES.PRODUCTS, ['id', 'json']);
  const rows = sheet.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][0]).trim() === targetId) {
      sheet.deleteRow(i + 1);
      return { status: 'ok', deletedId: targetId };
    }
  }
  return { status: 'error', message: 'Product not found' };
}

// ==========================================
// ຈັດການ Payment Channels
// ==========================================
function readPaymentChannels() {
  const sheet = getOrCreateSheet(SHEET_NAMES.CHANNELS, ['json']);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (!rows[i][0]) continue;
    try {
      const arr = JSON.parse(rows[i][0]);
      if (Array.isArray(arr)) return arr;
    } catch (_) {}
  }
  return [];
}

function replacePaymentChannels(channels) {
  const sheet = getOrCreateSheet(SHEET_NAMES.CHANNELS, ['json']);
  sheet.clearContents();
  sheet.appendRow(['json']);
  sheet.appendRow([JSON.stringify(Array.isArray(channels) ? channels : [])]);
  return { status: 'ok', count: Array.isArray(channels) ? channels.length : 0 };
}

// ==========================================
// ຈັດການ Promo & Orders
// ==========================================
function normalizePhone(phone) {
  let d = String(phone || '').replace(/\D+/g, '');
  if (d.startsWith('00856')) d = d.slice(5);
  else if (d.startsWith('856') && d.length > 9) d = d.slice(3);
  else if (d.startsWith('0') && d.length >= 9) d = d.slice(1);
  return d;
}

function evaluatePromoEligibility(data) {
  const campaignId = String(data.campaignId || getActiveCampaignId()).trim();
  const nPhone = normalizePhone(data.phone);
  const nName = String(data.name || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nEmail = String(data.googleEmail || '').toLowerCase().trim();
  const deviceId = String(data.deviceId || '').trim();
  const ip = String(data.ip || '').trim();

  const sheet = getOrCreateSheet(SHEET_NAMES.PROMO_CLAIMS, [
    'campaignId',
    'normName',
    'normPhone',
    'normEmail',
    'deviceId',
    'ip',
    'claimedAt'
  ]);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() !== campaignId) continue;
    if (nName && String(rows[i][1]).trim() === nName) return { eligible: false };
    if (nPhone && String(rows[i][2]).trim() === nPhone) return { eligible: false };
    if (nEmail && String(rows[i][3]).trim() === nEmail) return { eligible: false };
    if (deviceId && String(rows[i][4]).trim() === deviceId) return { eligible: false };
    if (ip && String(rows[i][5]).trim() === ip) return { eligible: false };
  }

  return { eligible: true };
}

function recordPromoClaimIfNeeded(order) {
  if (!order || String(order.promoCode || '').toUpperCase() !== PROMO_CODE || Number(order.discount || 0) <= 0) {
    return;
  }
  const campaignId = String(order.campaignId || getActiveCampaignId()).trim();
  const meta = order.promoMeta || {};
  const cust = order.customer || {};
  const nName = String(cust.name || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const nPhone = normalizePhone(cust.phone);
  const nEmail = String(cust.googleEmail || meta.googleEmail || '').toLowerCase().trim();
  const deviceId = String(meta.deviceId || '').trim();
  const ip = String(meta.ip || '').trim();

  const check = evaluatePromoEligibility({
    campaignId,
    name: cust.name,
    phone: cust.phone,
    googleEmail: nEmail,
    deviceId,
    ip
  });
  if (!check.eligible) return;

  const sheet = getOrCreateSheet(SHEET_NAMES.PROMO_CLAIMS, [
    'campaignId',
    'normName',
    'normPhone',
    'normEmail',
    'deviceId',
    'ip',
    'claimedAt'
  ]);
  sheet.appendRow([campaignId, nName, nPhone, nEmail, deviceId, ip, new Date().toISOString()]);
}

function handleCreateOrder(order) {
  if (!order || !order.id) {
    return { status: 'error', message: 'Invalid order payload' };
  }
  const sheet = getOrCreateSheet(SHEET_NAMES.ORDERS, [
    'orderId',
    'createdAt',
    'customerName',
    'phone',
    'courier',
    'payment',
    'total',
    'status',
    'json'
  ]);

  const cleanOrder = {
    ...order,
    status: order.status || 'NEW'
  };

  sheet.appendRow([
    cleanOrder.id,
    cleanOrder.createdAt || new Date().toLocaleString(),
    cleanOrder.customer?.name || '',
    cleanOrder.customer?.phone || '',
    cleanOrder.customer?.courier || '',
    cleanOrder.customer?.paymentMethod || '',
    Number(cleanOrder.total || 0),
    cleanOrder.status,
    JSON.stringify(cleanOrder)
  ]);

  recordPromoClaimIfNeeded(cleanOrder);
  return { status: 'ok', orderId: cleanOrder.id };
}

function handleCancelOrder(payload) {
  const orderId = String(payload.orderId || '').trim();
  if (!orderId) return { status: 'error', message: 'Missing orderId' };
  return updateOrderStatus(orderId, 'CANCELLED');
}

function updateOrderStatus(orderId, newStatus) {
  const targetId = String(orderId || '').trim();
  const statusVal = String(newStatus || 'NEW').trim();
  const sheet = getOrCreateSheet(SHEET_NAMES.ORDERS, [
    'orderId',
    'createdAt',
    'customerName',
    'phone',
    'courier',
    'payment',
    'total',
    'status',
    'json'
  ]);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === targetId) {
      sheet.getRange(i + 1, 8).setValue(statusVal);
      try {
        const ordObj = JSON.parse(rows[i][8] || '{}');
        ordObj.status = statusVal;
        sheet.getRange(i + 1, 9).setValue(JSON.stringify(ordObj));
      } catch (_) {}
      return { status: 'ok', orderId: targetId, statusValue: statusVal };
    }
  }

  return { status: 'error', message: 'Order not found' };
}

function readOrders() {
  const sheet = getOrCreateSheet(SHEET_NAMES.ORDERS, [
    'orderId',
    'createdAt',
    'customerName',
    'phone',
    'courier',
    'payment',
    'total',
    'status',
    'json'
  ]);
  const rows = sheet.getDataRange().getValues();
  const orders = [];
  for (let i = rows.length - 1; i >= 1; i--) {
    const rawJson = rows[i][8];
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && parsed.id) {
        parsed.status = rows[i][7] || parsed.status || 'NEW';
        orders.push(parsed);
      }
    } catch (_) {}
  }
  return orders;
}

