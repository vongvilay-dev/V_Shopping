import { APP_CONFIG } from './shared/config.js';
import { StoreAPI } from './shared/store-api.js';
import {
  escapeHtml,
  escapeJsAttr,
  normalizeMediaUrl,
  handleSmartImageError
} from './shared/media-utils.js';

const { STORAGE_KEYS, PROMO, STORE_WHATSAPP_DIGITS, STORE_CONTACT } = APP_CONFIG;

let ACTIVE_PROMO_CAMPAIGN_ID = PROMO.DEFAULT_CAMPAIGN_ID;
const PROMO_CODE = PROMO.CODE;
const PROMO_DISCOUNT_RATE = PROMO.DISCOUNT_RATE;

const FX_CACHE_KEY = 'vongvilay_store_fx_lak_v1';
const FX_TTL_MS = 10 * 60 * 1000;
const FX_TARGETS = ['USD', 'THB', 'CNY', 'VND'];

const FALLBACK_LAK_RATES = {
  USD: 22727,
  THB: 679,
  CNY: 3426,
  VND: 0.88
};

let selectedCheckoutChannelId = null;
let activeProductId = null;
const selectedVariantByProduct = {};

const DEFAULT_PAYMENT_CHANNELS = [
  {
    id: 'pay-qr-1',
    type: 'qr',
    name: 'BCEL One QR Code',
    account: '2001212663151',
    holder: 'SAISATHONE VONGVILAY',
    qrUrl: 'https://drive.google.com/file/d/1W0tUo4JVqIdeGpKdNbkRJZpJR08ZUby5/view?usp=drive_link',
    note: 'ສະແກນ QR Code ແລ້ວແຄັບໜ້າຈໍໃບບິນສົ່ງໃນ WhatsApp'
  },
  {
    id: 'pay-wallet-1',
    type: 'wallet',
    name: 'Mastercard & Credit Card Wallet',
    account: '+8562096944959',
    holder: 'Von Dl (@Von7878)',
    qrUrl: '',
    note: 'ຮອງຮັບບັດ Mastercard / ບັດເຄຣດິດ (Credit Card) — ກົດສັ່ງຊື້ແລ້ວສົ່ງບິນໃນ WhatsApp ເພື່ອຮັບລິ້ງ/ຄຳແນະນຳຊຳລະບັດ'
  }
];

const PRODUCTS = [];

const UI = {
  lo: {
    topbar: '✨ ສົ່ງໄວທົ່ວປະເທດ • ໃຊ້ໂຄ້ດ SAVE10 ຫຼຸດທັນທີ 10% (1 ຄັ້ງ/ຜູ້ໃຊ້/ໂປໂມຊັ່ນ) • WhatsApp: +8562096944959',
    brandSub: 'ຮ້ານຄ້າອອນລາຍນ໌ຄົບວົງຈອນ',
    adminPortal: '🔐 ໜ້າ Admin',
    syncProdBtn: 'Sync',
    ordersBtn: 'ປະຫວັດບິນ',
    cartBtn: 'ກະຕ່າ',
    heroPill: 'ຊຸດສິນຄ້າຄຸນນະພາບຄັດສັນພິເສດ',
    heroTitle: 'ຊື້ເຄື່ອງອອນລາຍນ໌ງ່າຍ ວ່ອງໄວ ແລະ ໝັ້ນໃຈໄດ້',
    heroDesc: 'ເລືອກຊົມສິນຄ້າອຸປະກອນເອເລັກໂທຣນິກ, ເຄື່ອງໃຊ້ໃນເຮືອນ ແລະ ອຸປະກອນເສີມ ພ້ອມເລືອກບໍລິສັດຂົນສົ່ງ, ຊຳລະຜ່ານ QR / Mastercard & Credit Card ແລະ ສົ່ງບິນ.',
    heroShopCta: 'ເລືອກຊື້ສິນຄ້າ',
    heroPromoCta: 'ໃຊ້ໂຄ້ດ SAVE10',
    stat1: 'ສິນຄ້າຄັດສັນຄຸນນະພາບ',
    stat2: 'ຮັບສັ່ງຊື້ຕະຫຼອດ 24 ຊົ່ວໂມງ',
    stat3: 'ສ່ວນຫຼຸດ 10% (1 ຄັ້ງ/ໂປໂມຊັ່ນ)',
    stat4: 'WhatsApp ແຈ້ງເຕືອນຮ້ານ',
    cats: { all: 'ທັງໝົດ', electronics: 'ເອເລັກໂທຣນິກ', accessories: 'ອຸປະກອນເສີມ', home: 'ເຄື່ອງໃຊ້ໃນເຮືອນ' },
    searchPlaceholder: 'ຄົ້ນຫາຊື່ສິນຄ້າ ຫຼື ລາຍລະອຽດ...',
    sortFeatured: 'ແນະນຳ',
    sortPriceAsc: 'ລາຄາ: ຕ່ຳໄປສູງ',
    sortPriceDesc: 'ລາຄາ: ສູງໄປຕ່ຳ',
    sortRating: 'ຄະແນນສູງສຸດ',
    addToCart: 'ເພີ່ມໃສ່ກະຕ່າ',
    buyNow: 'ຊື້ທັນທີ',
    quickView: 'ເປີດໜ້າສິນຄ້າ',
    backToCatalog: '← ກັບໄປໜ້າສິນຄ້າ',
    relatedProductsTitle: 'ສິນຄ້າທີ່ກ່ຽວຂ້ອງໃນໝວດດຽວກັນ',
    specCategoryLabel: 'ໝວດໝູ່',
    specCodeLabel: 'ລະຫັດສິນຄ້າ',
    specStatusLabel: 'ສະຖານະ',
    specStatusVal: 'ພ້ອມສັ່ງຊື້ / ສົ່ງທົ່ວປະເທດ',
    specRatingLabel: 'ຄະແນນລູກຄ້າ',
    variantLabelTitle: 'ຕົວເລືອກສິນຄ້າ:',
    productNotFound: 'ບໍ່ພົບໜ້າສິນຄ້ານີ້ ຫຼື ສິນຄ້າອາດຖືກລົບອອກແລ້ວ.',
    emptyProducts: 'ບໍ່ພົບສິນຄ້າທີ່ກົງກັບການຄົ້ນຫາ.',
    cartTitle: 'ກະຕ່າສິນຄ້າຂອງທ່ານ',
    emptyCart: 'ຍັງບໍ່ມີສິນຄ້າໃນກະຕ່າ.',
    applyPromo: 'ນຳໃຊ້',
    promoRuleNote: 'SAVE10 (-10%): ໃຊ້ໄດ້ 1 ຄັ້ງຕໍ່ຜູ້ໃຊ້ (ຈຳຊື່, ເບີໂທ, ເຄື່ອງ, ບັນຊີ Google ແລະ IP) ຈົນກວ່າຈະມີໂປໂມຊັ່ນໃໝ່.',
    subtotal: 'ຍອດລວມສິນຄ້າ',
    discount: 'ສ່ວນຫຼຸດ',
    shipping: 'ຄ່າຈັດສົ່ງ',
    freeShipping: 'ຟຣີ',
    total: 'ຍອດຊຳລະທັງໝົດ',
    checkoutBtn: 'ດຳເນີນການສັ່ງຊື້',
    checkoutTitle: 'ຢືນຢັນຂໍ້ມູນການສັ່ງຊື້',
    lblName: 'ຊື່ ແລະ ນາມສະກຸນ',
    lblPhone: 'ເບີໂທລະສັບຕິດຕໍ່',
    lblGoogleEmail: 'ບັນຊີ Google / Gmail (ຖ້າມີ — ໃຊ້ຜູກສິດໂປໂມຊັ່ນ 10%)',
    lblCourier: 'ບໍລິສັດຂົນສົ່ງ',
    lblAddress: 'ທີ່ຢູ່ຈັດສົ່ງ',
    lblPayment: 'ວິທີຊຳລະເງິນ',
    payCod: 'ຈ່າຍປາຍທາງ (COD)',
    payBank: 'ໂອນຜ່ານທະນາຄານ / QR Code',
    payWallet: 'Mastercard & Credit Card (ບັດມັສເຕີກາດ / ເຄຣດິດກາດ)',
    checkoutCourierLabel: 'ບໍລິສັດຂົນສົ່ງທີ່ເລືອກ',
    confirmOrderBtn: 'ຢືນຢັນສັ່ງຊື້ ແລະ ສົ່ງບິນ',
    ordersModalTitle: 'ປະຫວັດການສັ່ງຊື້',
    noOrders: 'ຍັງບໍ່ມີປະຫວັດການສັ່ງຊື້.',
    sendWhatsAppBtn: 'ສົ່ງບິນໄປ WhatsApp (+8562096944959)',
    cancelOrderBtn: 'ລົບຄຳສັ່ງ',
    confirmCancelOrder: 'ຕ້ອງການລົບຄຳສັ່ງຊື້ນີ້ອອກແທ້ບໍ່?',
    toastOrderCancelled: 'ລົບຄຳສັ່ງຊື້ອອກແລ້ວ',
    contactTitle: 'ຊ່ອງທາງຕິດຕໍ່ເຈົ້າຂອງຮ້ານ',
    contactDesc: 'ເມື່ອລູກຄ້າກົດສັ່ງຊື້ ລະບົບຈະສົ່ງຂໍ້ມູນເຂົ້າ Google Sheets, Email ແລະ ສົ່ງບິນໄປ WhatsApp +8562096944959.',
    contactOwnerLabel: 'ຜູ້ດູແລຮ້ານ',
    contactWaLabel: 'WhatsApp ຮ້ານ',
    contactPhoneLabel: 'ເບີໂທລະສັບ',
    contactEmailLabel: 'ອີເມວແຈ້ງເຕືອນ',
    footerNote: 'ລະບົບຮ້ານຄ້າອອນລາຍນ໌ VONGVILAY STORE',
    toastAdded: 'ເພີ່ມສິນຄ້າໃສ່ກະຕ່າແລ້ວ',
    toastPromoOk: 'ນຳໃຊ້ໂຄ້ດ SAVE10 ສຳເລັດ (-10%)',
    toastPromoErr: 'ໂຄ້ດສ່ວນຫຼຸດບໍ່ຖືກຕ້ອງ (ລອງ SAVE10)',
    toastPromoAlreadyUsed: 'ສິດສ່ວນຫຼຸດ 10% ຂອງໂປໂມຊັ່ນນີ້ຖືກໃຊ້ໄປແລ້ວ (ຈຳຊື່/ເບີ/ເຄື່ອງ/Google/IP)',
    toastCartEmpty: 'ກະລຸນາເພີ່ມສິນຄ້າໃສ່ກະຕ່າກ່ອນ',
    toastOrderOk: 'ສັ່ງຊື້ສຳເລັດ ແລະ ສົ່ງບິນໄປຫາຮ້ານແລ້ວ',
    toastSynced: 'Sync ຂໍ້ມູນສຳເລັດແລ້ວ',
    toastCopied: 'ຄັດລອກຂໍ້ມູນແລ້ວ'
  },
  th: {
    topbar: '✨ ส่งไวทั่วประเทศ • ใช้โค้ด SAVE10 ลดทันที 10% (1 ครั้ง/ผู้ใช้/โปรโมชั่น) • WhatsApp: +8562096944959',
    brandSub: 'ร้านค้าออนไลน์ครบวงจร',
    adminPortal: '🔐 หน้า Admin',
    syncProdBtn: 'Sync',
    ordersBtn: 'ประวัติคำสั่งซื้อ',
    cartBtn: 'ตะกร้า',
    heroPill: 'สินค้าคุณภาพคัดสรรพิเศษ',
    heroTitle: 'ช้อปออนไลน์ง่าย รวดเร็ว และมั่นใจได้',
    heroDesc: 'เลือกชมสินค้าอิเล็กทรอนิกส์ ของใช้ในบ้าน และอุปกรณ์เสริม พร้อมเลือกขนส่ง ชำระผ่าน QR / Mastercard & Credit Card และส่งบิล.',
    heroShopCta: 'เลือกซื้อสินค้า',
    heroPromoCta: 'ใช้โค้ด SAVE10',
    stat1: 'สินค้าคุณภาพคัดสรร',
    stat2: 'รับคำสั่งซื้อตลอด 24 ชม.',
    stat3: 'ส่วนลด 10% (1 ครั้ง/โปร)',
    stat4: 'WhatsApp แจ้งเตือนร้าน',
    cats: { all: 'ทั้งหมด', electronics: 'อิเล็กทรอนิกส์', accessories: 'อุปกรณ์เสริม', home: 'ของใช้ในบ้าน' },
    searchPlaceholder: 'ค้นหาชื่อสินค้า หรือรายละเอียด...',
    sortFeatured: 'แนะนำ',
    sortPriceAsc: 'ราคา: น้อยไปมาก',
    sortPriceDesc: 'ราคา: มากไปน้อย',
    sortRating: 'คะแนนสูงสุด',
    addToCart: 'หยิบใส่ตะกร้า',
    buyNow: 'ซื้อทันที',
    quickView: 'เปิดหน้าสินค้า',
    backToCatalog: '← กลับไปหน้าสินค้า',
    relatedProductsTitle: 'สินค้าที่เกี่ยวข้องในหมวดเดียวกัน',
    specCategoryLabel: 'หมวดหมู่',
    specCodeLabel: 'รหัสสินค้า',
    specStatusLabel: 'สถานะ',
    specStatusVal: 'พร้อมสั่งซื้อ / จัดส่งทั่วประเทศ',
    specRatingLabel: 'คะแนนรีวิว',
    variantLabelTitle: 'ตัวเลือกสินค้า:',
    productNotFound: 'ไม่พบหน้าสินค้านี้ หรือสินค้าอาจถูกลบออกแล้ว.',
    emptyProducts: 'ไม่พบสินค้าที่ตรงกับการค้นหา.',
    cartTitle: 'ตะกร้าสินค้าของคุณ',
    emptyCart: 'ยังไม่มีสินค้าในตะกร้า.',
    applyPromo: 'ใช้งาน',
    promoRuleNote: 'SAVE10 (-10%): ใช้ได้ 1 ครั้งต่อผู้ใช้ (จำชื่อ เบอร์ เครื่อง บัญชี Google และ IP) จนกว่าจะมีโปรโมชั่นใหม่.',
    subtotal: 'ยอดรวมสินค้า',
    discount: 'ส่วนลด',
    shipping: 'ค่าจัดส่ง',
    freeShipping: 'ฟรี',
    total: 'ยอดชำระทั้งหมด',
    checkoutBtn: 'ดำเนินการสั่งซื้อ',
    checkoutTitle: 'ยืนยันข้อมูลการสั่งซื้อ',
    lblName: 'ชื่อ - นามสกุล',
    lblPhone: 'เบอร์โทรศัพท์ติดต่อ',
    lblGoogleEmail: 'บัญชี Google / Gmail (ถ้ามี — ผูกสิทธิ์ส่วนลด 10%)',
    lblCourier: 'บริษัทขนส่ง',
    lblAddress: 'ที่อยู่จัดส่ง',
    lblPayment: 'วิธีชำระเงิน',
    payCod: 'เก็บเงินปลายทาง (COD)',
    payBank: 'โอนผ่านธนาคาร / QR Code',
    payWallet: 'Mastercard & Credit Card (บัตรมาสเตอร์การ์ด / บัตรเครดิต)',
    checkoutCourierLabel: 'บริษัทขนส่งที่เลือก',
    confirmOrderBtn: 'ยืนยันคำสั่งซื้อและส่งบิล',
    ordersModalTitle: 'ประวัติคำสั่งซื้อ',
    noOrders: 'ยังไม่มีประวัติคำสั่งซื้อ.',
    sendWhatsAppBtn: 'ส่งบิลไป WhatsApp (+8562096944959)',
    cancelOrderBtn: 'ลบคำสั่งซื้อ',
    confirmCancelOrder: 'ต้องการลบคำสั่งซื้อนี้ออกใช่หรือไม่?',
    toastOrderCancelled: 'ลบคำสั่งซื้อออกแล้ว',
    contactTitle: 'ช่องทางติดต่อเจ้าของร้าน',
    contactDesc: 'เมื่อลูกค้ากดสั่งซื้อ ระบบจะส่งข้อมูลเข้า Google Sheets, Email และส่งบิลไป WhatsApp +8562096944959.',
    contactOwnerLabel: 'ผู้ดูแลร้าน',
    contactWaLabel: 'WhatsApp ร้าน',
    contactPhoneLabel: 'เบอร์โทรศัพท์',
    contactEmailLabel: 'อีเมลแจ้งเตือน',
    footerNote: 'ระบบร้านค้าออนไลน์ VONGVILAY STORE',
    toastAdded: 'เพิ่มสินค้าลงตะกร้าแล้ว',
    toastPromoOk: 'ใช้โค้ด SAVE10 สำเร็จ (-10%)',
    toastPromoErr: 'โค้ดส่วนลดไม่ถูกต้อง (ลอง SAVE10)',
    toastPromoAlreadyUsed: 'สิทธิ์ส่วนลด 10% ของโปรโมชั่นนี้ถูกใช้ไปแล้ว (จำชื่อ/เบอร์/เครื่อง/Google/IP)',
    toastCartEmpty: 'กรุณาเพิ่มสินค้าลงตะกร้าก่อน',
    toastOrderOk: 'สั่งซื้อสำเร็จและส่งบิลไปยังร้านแล้ว',
    toastSynced: 'Sync ข้อมูลเรียบร้อยแล้ว',
    toastCopied: 'คัดลอกข้อมูลแล้ว'
  },
  vi: {
    topbar: '✨ Giao hàng nhanh • Mã SAVE10 giảm 10% (1 lần/khách/đợt) • WhatsApp: +8562096944959',
    brandSub: 'Cửa hàng trực tuyến toàn diện',
    adminPortal: '🔐 Trang Admin',
    syncProdBtn: 'Sync',
    ordersBtn: 'Đơn đã đặt',
    cartBtn: 'Giỏ hàng',
    heroPill: 'Sản phẩm chọn lọc chất lượng cao',
    heroTitle: 'Mua sắm trực tuyến nhanh chóng và tiện lợi',
    heroDesc: 'Khám phá thiết bị điện tử, đồ gia dụng và phụ kiện với chọn đơn vị vận chuyển, thanh toán QR / Mastercard & Credit Card và gửi đơn.',
    heroShopCta: 'Khám phá sản phẩm',
    heroPromoCta: 'Dùng mã SAVE10',
    stat1: 'Sản phẩm chọn lọc',
    stat2: 'Đặt hàng 24/7',
    stat3: 'Giảm 10% (1 lần/đợt)',
    stat4: 'WhatsApp cửa hàng',
    cats: { all: 'Tất cả', electronics: 'Điện tử', accessories: 'Phụ kiện', home: 'Gia dụng' },
    searchPlaceholder: 'Tìm tên sản phẩm hoặc mô tả...',
    sortFeatured: 'Nổi bật',
    sortPriceAsc: 'Giá: Thấp đến cao',
    sortPriceDesc: 'Giá: Cao đến thấp',
    sortRating: 'Đánh giá cao nhất',
    addToCart: 'Thêm vào giỏ',
    buyNow: 'Mua ngay',
    quickView: 'Trang sản phẩm',
    backToCatalog: '← Quay lại danh sách',
    relatedProductsTitle: 'Sản phẩm liên quan cùng danh mục',
    specCategoryLabel: 'Danh mục',
    specCodeLabel: 'Mã sản phẩm',
    specStatusLabel: 'Trạng thái',
    specStatusVal: 'Sẵn sàng đặt hàng / Giao toàn quốc',
    specRatingLabel: 'Đánh giá',
    variantLabelTitle: 'Phân loại sản phẩm:',
    productNotFound: 'Không tìm thấy trang sản phẩm hoặc sản phẩm đã bị xóa.',
    emptyProducts: 'Không tìm thấy sản phẩm phù hợp.',
    cartTitle: 'Giỏ hàng của bạn',
    emptyCart: 'Giỏ hàng đang trống.',
    applyPromo: 'Áp dụng',
    promoRuleNote: 'SAVE10 (-10%): Dùng 1 lần/người (nhớ tên, SĐT, thiết bị, Google & IP) cho đến khi có khuyến mãi mới.',
    subtotal: 'Tạm tính',
    discount: 'Giảm giá',
    shipping: 'Phí vận chuyển',
    freeShipping: 'Miễn phí',
    total: 'Tổng thanh toán',
    checkoutBtn: 'Tiến hành đặt hàng',
    checkoutTitle: 'Xác nhận thông tin đặt hàng',
    lblName: 'Họ và tên',
    lblPhone: 'Số điện thoại',
    lblGoogleEmail: 'Tài khoản Google / Gmail (nếu có — ràng buộc ưu đãi 10%)',
    lblCourier: 'Đơn vị vận chuyển',
    lblAddress: 'Địa chỉ nhận hàng',
    lblPayment: 'Phương thức thanh toán',
    payCod: 'Thanh toán khi nhận hàng (COD)',
    payBank: 'Chuyển khoản ngân hàng / QR Code',
    payWallet: 'Mastercard & Credit Card (Thẻ Mastercard / Tín dụng)',
    checkoutCourierLabel: 'Đơn vị vận chuyển đã chọn',
    confirmOrderBtn: 'Xác nhận và gửi đơn',
    ordersModalTitle: 'Lịch sử đơn hàng',
    noOrders: 'Chưa có đơn hàng nào.',
    sendWhatsAppBtn: 'Gửi đơn qua WhatsApp (+8562096944959)',
    cancelOrderBtn: 'Hủy đơn hàng',
    confirmCancelOrder: 'Bạn có chắc muốn xóa đơn hàng này không?',
    toastOrderCancelled: 'Đã xóa đơn hàng',
    contactTitle: 'Thông tin liên hệ chủ cửa hàng',
    contactDesc: 'Khi khách đặt hàng, hệ thống gửi dữ liệu tới Google Sheets, Email và WhatsApp +8562096944959.',
    contactOwnerLabel: 'Quản lý cửa hàng',
    contactWaLabel: 'WhatsApp cửa hàng',
    contactPhoneLabel: 'Số điện thoại',
    contactEmailLabel: 'Email thông báo',
    footerNote: 'Nền tảng cửa hàng VONGVILAY STORE',
    toastAdded: 'Đã thêm sản phẩm vào giỏ',
    toastPromoOk: 'Đã áp dụng mã SAVE10 (-10%)',
    toastPromoErr: 'Mã giảm giá không hợp lệ (thử SAVE10)',
    toastPromoAlreadyUsed: 'Ưu đãi 10% đợt này đã được sử dụng (nhớ tên/SĐT/thiết bị/Google/IP)',
    toastCartEmpty: 'Vui lòng thêm sản phẩm vào giỏ trước',
    toastOrderOk: 'Đặt hàng thành công và đã gửi thông báo',
    toastSynced: 'Đã Sync dữ liệu thành công',
    toastCopied: 'Đã sao chép'
  },
  en: {
    topbar: '✨ Fast delivery • Code SAVE10 for 10% off (1x/user/promo) • WhatsApp: +8562096944959',
    brandSub: 'Modern Online Storefront',
    adminPortal: '🔐 Admin Page',
    syncProdBtn: 'Sync',
    ordersBtn: 'Orders',
    cartBtn: 'Cart',
    heroPill: 'Curated Everyday Essentials',
    heroTitle: 'Shop Smarter with Fast Checkout & Instant Receipts',
    heroDesc: 'Browse electronics, home gear, and accessories with courier selection, QR / Mastercard & Credit Card checkout, and instant order dispatch.',
    heroShopCta: 'Browse Catalog',
    heroPromoCta: 'Apply SAVE10',
    stat1: 'Curated Products',
    stat2: '24/7 Order Intake',
    stat3: '10% Promo (1x/Batch)',
    stat4: 'Store WhatsApp',
    cats: { all: 'All', electronics: 'Electronics', accessories: 'Accessories', home: 'Home & Living' },
    searchPlaceholder: 'Search products or specs...',
    sortFeatured: 'Featured',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortRating: 'Top Rated',
    addToCart: 'Add to Cart',
    buyNow: 'Buy Now',
    quickView: 'Product Page',
    backToCatalog: '← Back to Store',
    relatedProductsTitle: 'Related Products in This Category',
    specCategoryLabel: 'Category',
    specCodeLabel: 'Product ID',
    specStatusLabel: 'Availability',
    specStatusVal: 'In Stock / Nationwide Delivery',
    specRatingLabel: 'Rating',
    variantLabelTitle: 'Options:',
    productNotFound: 'This product page was not found or may have been removed.',
    emptyProducts: 'No matching products found.',
    cartTitle: 'Your Shopping Cart',
    emptyCart: 'Your cart is currently empty.',
    applyPromo: 'Apply',
    promoRuleNote: 'SAVE10 (-10%): Once per user (tracks name, phone, device, Google account & IP) until a new promo batch.',
    subtotal: 'Subtotal',
    discount: 'Discount',
    shipping: 'Shipping',
    freeShipping: 'Free',
    total: 'Total',
    checkoutBtn: 'Proceed to Checkout',
    checkoutTitle: 'Checkout Details',
    lblName: 'Full Name',
    lblPhone: 'Phone Number',
    lblGoogleEmail: 'Google Account / Gmail (optional — binds 10% promo)',
    lblCourier: 'Shipping Courier',
    lblAddress: 'Delivery Address',
    lblPayment: 'Payment Method',
    payCod: 'Cash on Delivery (COD)',
    payBank: 'Bank Transfer / QR Code',
    payWallet: 'Mastercard & Credit Card',
    checkoutCourierLabel: 'Selected Courier',
    confirmOrderBtn: 'Place Order & Notify Store',
    ordersModalTitle: 'Order History',
    noOrders: 'No orders placed yet.',
    sendWhatsAppBtn: 'Send Order to WhatsApp (+8562096944959)',
    cancelOrderBtn: 'Remove Order',
    confirmCancelOrder: 'Remove this order from your history?',
    toastOrderCancelled: 'Order removed',
    contactTitle: 'Store Owner Contact',
    contactDesc: 'Orders dispatch to Google Sheets, Email, and WhatsApp +8562096944959.',
    contactOwnerLabel: 'Store Owner',
    contactWaLabel: 'Store WhatsApp',
    contactPhoneLabel: 'Phone',
    contactEmailLabel: 'Notification Email',
    footerNote: 'VONGVILAY STORE Web App',
    toastAdded: 'Added to cart',
    toastPromoOk: 'Applied SAVE10 (-10%)',
    toastPromoErr: 'Invalid code (try SAVE10)',
    toastPromoAlreadyUsed: 'This batch 10% promo was already claimed (name/phone/device/Google/IP)',
    toastCartEmpty: 'Add at least one item first',
    toastOrderOk: 'Order placed and sent to store',
    toastSynced: 'Synced data',
    toastCopied: 'Copied to clipboard'
  }
};

const storedChannels = JSON.parse(localStorage.getItem(STORAGE_KEYS.PAYMENT_CHANNELS) || 'null');

const state = {
  lang: localStorage.getItem('vs_lang') || 'lo',
  category: 'all',
  promoCode: localStorage.getItem('vs_promo') || '',
  cart: JSON.parse(localStorage.getItem('vs_cart') || '[]'),
  orders: JSON.parse(localStorage.getItem('vs_orders') || '[]'),
  customProducts: JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOM_PRODUCTS) || '[]'),
  remoteProducts: [],
  paymentChannels: Array.isArray(storedChannels) && storedChannels.length ? storedChannels : [...DEFAULT_PAYMENT_CHANNELS]
};

const fxState = {
  ratesToLak: { ...FALLBACK_LAK_RATES },
  loaded: false
};

function getProductVariants(prod) {
  return Array.isArray(prod?.variants) ? prod.variants.filter((v) => v && v.label) : [];
}

function getSelectedVariant(prod) {
  const variants = getProductVariants(prod);
  if (!variants.length) return null;
  const idx = Number(selectedVariantByProduct[prod.id] || 0);
  return variants[idx] || variants[0];
}

function getEffectiveProductPrice(prod) {
  const v = getSelectedVariant(prod);
  if (v && Number(v.price) > 0) return Number(v.price);
  return Number(prod.price || 0);
}

function getEffectiveProductImg(prod) {
  const v = getSelectedVariant(prod);
  if (v && v.img) return v.img;
  return prod.img || prod.image || '';
}

function selectProductVariant(productId, idx) {
  selectedVariantByProduct[productId] = Number(idx || 0);
  if (activeProductId === productId) renderProductPage(productId);
  renderProducts();
}

function formatPrice(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} ₭`;
}

function formatEquivalentPrices(lakAmount) {
  const num = Number(lakAmount || 0);
  if (!Number.isFinite(num) || num <= 0) return '';

  const parts = FX_TARGETS.map((code) => {
    const rate = Number(fxState.ratesToLak[code] || FALLBACK_LAK_RATES[code] || 0);
    if (rate <= 0) return null;
    const converted = num / rate;
    const formatted = converted < 1
      ? converted.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 })
      : converted.toLocaleString('en-US', { maximumFractionDigits: 2 });
    return `≈ ${formatted} ${code}`;
  }).filter(Boolean);

  return parts.join(' • ');
}

function renderAllFxEquivalents() {
  renderProducts();
  if (activeProductId) renderProductPage(activeProductId);
  renderCart();
  const checkoutModal = document.getElementById('checkoutModalBackdrop');
  if (checkoutModal && checkoutModal.classList.contains('open')) {
    const { total } = computeTotals();
    updateCheckoutTotalDisplay(total);
  }
}

function updateCheckoutTotalDisplay(total) {
  const el = document.getElementById('checkoutTotalVal');
  if (!el) return;
  const equiv = formatEquivalentPrices(total);
  el.innerHTML = `
    <div>${escapeHtml(formatPrice(total))}</div>
    ${equiv ? `<div class="fx-equiv" style="text-align:right;">${escapeHtml(equiv)}</div>` : ''}
  `;
}

async function fetchRealtimeLakRates(forceRefresh = false) {
  if (!forceRefresh) {
    try {
      const cachedRaw = sessionStorage.getItem(FX_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (Date.now() - cached.savedAt < FX_TTL_MS && cached.ratesToLak) {
          fxState.ratesToLak = cached.ratesToLak;
          fxState.loaded = true;
          renderAllFxEquivalents();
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
        nextRates[code] = lakPerUnit > 0 ? 1 / lakPerUnit : FALLBACK_LAK_RATES[code];
      }

      fxState.ratesToLak = nextRates;
      fxState.loaded = true;
      sessionStorage.setItem(FX_CACHE_KEY, JSON.stringify({
        savedAt: Date.now(),
        ratesToLak: nextRates
      }));
      renderAllFxEquivalents();
      return;
    }
    throw new Error('Invalid FX response');
  } catch (_) {
    fxState.ratesToLak = { ...FALLBACK_LAK_RATES };
    fxState.loaded = true;
    renderAllFxEquivalents();
  }
}

function getOrCreateDeviceId() {
  let id = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
  if (!id) {
    const sig = [
      screen && screen.width ? `${screen.width}x${screen.height}` : '',
      Intl && Intl.DateTimeFormat ? Intl.DateTimeFormat().resolvedOptions().timeZone : '',
      navigator.platform || ''
    ].join('|');
    id =
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`) +
      (sig ? `-${btoa(unescape(encodeURIComponent(sig))).slice(0, 10)}` : '');
    localStorage.setItem(STORAGE_KEYS.DEVICE_ID, id);
  }
  return id;
}

function normalizePhoneKey(phone) {
  let digits = String(phone || '').replace(/\D+/g, '');
  if (digits.startsWith('00856')) digits = digits.slice(5);
  else if (digits.startsWith('856') && digits.length > 9) digits = digits.slice(3);
  else if (digits.startsWith('0') && digits.length >= 9) digits = digits.slice(1);
  return digits;
}

function normalizeNameKey(name) {
  return String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function normalizeEmailKey(email) {
  return String(email || '').toLowerCase().trim();
}

async function getClientIpSafe() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch('https://api.ipify.org?format=json', { signal: controller.signal });
    clearTimeout(timer);
    const data = await res.json();
    return data && data.ip ? String(data.ip).trim() : '';
  } catch (_) {
    return '';
  }
}

function getLocalPromoClaims() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PROMO_CLAIMS) || '[]');
  } catch (_) {
    return [];
  }
}

function recordLocalPromoClaim(entry) {
  const list = getLocalPromoClaims();
  list.push(entry);
  localStorage.setItem(STORAGE_KEYS.PROMO_CLAIMS, JSON.stringify(list));
}

function hasClaimedPromoInCurrentBatch({ name, phone, googleEmail, deviceId, ip }) {
  const nPhone = normalizePhoneKey(phone);
  const nName = normalizeNameKey(name);
  const nEmail = normalizeEmailKey(googleEmail);
  const cleanDevice = String(deviceId || '').trim();
  const cleanIp = String(ip || '').trim();

  const batchClaims = getLocalPromoClaims().filter((c) => c.campaignId === ACTIVE_PROMO_CAMPAIGN_ID);
  return batchClaims.some((c) => {
    if (cleanDevice && c.deviceId && c.deviceId === cleanDevice) return true;
    if (nPhone && c.normPhone && c.normPhone === nPhone) return true;
    if (nName && c.normName && c.normName === nName) return true;
    if (nEmail && c.normEmail && c.normEmail === nEmail) return true;
    if (cleanIp && c.ip && c.ip === cleanIp) return true;
    return false;
  });
}

async function checkPromoClaimOnServer({ name, phone, googleEmail, deviceId, ip }) {
  try {
    return await StoreAPI.checkPromo({
      campaignId: ACTIVE_PROMO_CAMPAIGN_ID,
      name,
      phone,
      googleEmail,
      deviceId,
      ip
    });
  } catch (_) {
    return { eligible: true };
  }
}

function getProductIdFromHash() {
  const h = window.location.hash || '';
  const match = h.match(/^#product\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function navigateToProductPage(id, pushHash = true) {
  activeProductId = id;
  if (pushHash && window.location.hash !== `#product/${encodeURIComponent(id)}`) {
    window.location.hash = `#product/${encodeURIComponent(id)}`;
  }
  syncRouteView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function navigateToCatalog(resetAll = false) {
  activeProductId = null;
  if (window.location.hash && window.location.hash.startsWith('#product/')) {
    history.pushState(null, '', window.location.pathname + window.location.search);
  }
  if (resetAll) resetFilters();
  syncRouteView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function syncRouteView() {
  const hashId = getProductIdFromHash();
  const targetId = activeProductId || hashId;
  const storefrontEl = document.getElementById('storefrontView');
  const productPageEl = document.getElementById('productPageView');

  if (targetId) {
    activeProductId = targetId;
    storefrontEl.style.display = 'none';
    productPageEl.style.display = 'block';
    renderProductPage(targetId);
  } else {
    activeProductId = null;
    storefrontEl.style.display = 'block';
    productPageEl.style.display = 'none';
  }
}

function renderVariantPickerHtml(prod) {
  const variants = getProductVariants(prod);
  if (!variants.length) return '';
  const activeIdx = Number(selectedVariantByProduct[prod.id] || 0);
  const safeIdx = activeIdx >= 0 && activeIdx < variants.length ? activeIdx : 0;
  const activeVar = variants[safeIdx];
  const fallbackImg = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80';
  const idEsc = escapeJsAttr(prod.id);

  return `
    <div class="variant-picker">
      <div class="variant-picker-head">
        <span>${escapeHtml(t().variantLabelTitle)}</span>
        <strong>${escapeHtml(activeVar.label)}</strong>
      </div>
      <div class="variant-picker-list">
        ${variants
          .map((v, idx) => {
            const rawImg = v.img || prod.img || '';
            const thumb = rawImg ? normalizeMediaUrl(rawImg, fallbackImg) : '';
            const isSelected = idx === safeIdx;
            return `
              <button
                type="button"
                class="variant-option-chip ${isSelected ? 'active' : ''}"
                onclick="selectProductVariant('${idEsc}', ${idx})"
              >
                ${thumb ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(v.label)}" />` : ''}
                <span>${escapeHtml(v.label)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderProductPage(id) {
  const dict = t();
  const catalog = getAllProducts();
  const p = catalog.find((item) => item.id === id);
  const container = document.getElementById('productPageContent');
  const breadcrumb = document.getElementById('productBreadcrumb');
  const relatedWrap = document.getElementById('relatedProductsWrap');
  const relatedGrid = document.getElementById('relatedProductsGrid');

  document.getElementById('backToCatalogBtn').textContent = dict.backToCatalog;
  document.getElementById('relatedProductsTitle').textContent = dict.relatedProductsTitle;

  if (!p) {
    breadcrumb.textContent = '';
    relatedWrap.style.display = 'none';
    container.innerHTML = `
      <div class="empty">
        <p style="margin-bottom:14px;">${escapeHtml(dict.productNotFound)}</p>
        <button type="button" class="btn-accent" onclick="navigateToCatalog(false)">${escapeHtml(dict.backToCatalog)}</button>
      </div>
    `;
    return;
  }

  const txt = getProductText(p);
  const catLabel = dict.cats[p.category] || p.category;
  const fallbackImg = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80';
  const rawImg = getEffectiveProductImg(p);
  const imgUrl = normalizeMediaUrl(rawImg, fallbackImg);
  const rawEsc = escapeJsAttr(rawImg || '');
  const idEsc = escapeJsAttr(p.id);
  const effectivePrice = getEffectiveProductPrice(p);
  const equiv = formatEquivalentPrices(effectivePrice);

  breadcrumb.textContent = `${dict.cats.all} / ${catLabel} / ${txt.name}`;

  container.innerHTML = `
    <div class="product-detail-card">
      <div class="detail-gallery">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(txt.name)}" onerror="handleSmartImageError(this, '${rawEsc}', '${escapeJsAttr(fallbackImg)}')" />
        ${p.badge ? `<span class="card-tag" style="top:14px;left:14px;font-size:12px;padding:5px 12px;">${escapeHtml(p.badge)}</span>` : ''}
      </div>
      <div class="detail-info">
        <div class="detail-cat">${escapeHtml(catLabel)}</div>
        <h1 class="detail-title">${escapeHtml(txt.name)}</h1>
        <div class="detail-meta-row">
          <div>
            <span class="detail-price">${escapeHtml(formatPrice(effectivePrice))}</span>
            ${equiv ? `<div class="fx-equiv">${escapeHtml(equiv)}</div>` : ''}
          </div>
          <span class="rating" style="font-size:14px;">★ ${Number(p.rating || 5).toFixed(1)}</span>
        </div>
        ${renderVariantPickerHtml(p)}
        <p class="detail-desc">${escapeHtml(txt.desc)}</p>
        <div class="detail-specs">
          <div class="detail-spec-item">
            <span>${escapeHtml(dict.specCategoryLabel)}</span>
            <strong>${escapeHtml(catLabel)}</strong>
          </div>
          <div class="detail-spec-item">
            <span>${escapeHtml(dict.specCodeLabel)}</span>
            <strong>${escapeHtml(p.id)}</strong>
          </div>
          <div class="detail-spec-item">
            <span>${escapeHtml(dict.specStatusLabel)}</span>
            <strong>${escapeHtml(dict.specStatusVal)}</strong>
          </div>
          <div class="detail-spec-item">
            <span>${escapeHtml(dict.specRatingLabel)}</span>
            <strong>★ ${Number(p.rating || 5).toFixed(1)} / 5.0</strong>
          </div>
        </div>
        <div class="detail-actions">
          <button type="button" class="btn-add" onclick="addToCart('${idEsc}')">🛒 ${escapeHtml(dict.addToCart)}</button>
          <button type="button" class="btn-accent" onclick="buyProductNow('${idEsc}')">⚡ ${escapeHtml(dict.buyNow)}</button>
        </div>
      </div>
    </div>
  `;

  const related = catalog.filter((item) => item.id !== p.id && item.category === p.category).slice(0, 4);
  if (related.length) {
    relatedWrap.style.display = 'block';
    relatedGrid.innerHTML = related
      .map((rel) => {
        const rTxt = getProductText(rel);
        const rRawImg = getEffectiveProductImg(rel);
        const rImg = normalizeMediaUrl(rRawImg, fallbackImg);
        const rRawEsc = escapeJsAttr(rRawImg || '');
        const rIdEsc = escapeJsAttr(rel.id);
        const rPrice = getEffectiveProductPrice(rel);
        const rEquiv = formatEquivalentPrices(rPrice);
        return `
          <article class="card">
            <div class="card-media" onclick="navigateToProductPage('${rIdEsc}')">
              <img src="${escapeHtml(rImg)}" alt="${escapeHtml(rTxt.name)}" loading="lazy" onerror="handleSmartImageError(this, '${rRawEsc}', '${escapeJsAttr(fallbackImg)}')" />
              ${rel.badge ? `<span class="card-tag">${escapeHtml(rel.badge)}</span>` : ''}
            </div>
            <div class="card-body">
              <div class="card-cat">${escapeHtml(dict.cats[rel.category] || rel.category)}</div>
              <h3 class="card-title" onclick="navigateToProductPage('${rIdEsc}')">${escapeHtml(rTxt.name)}</h3>
              <p class="card-desc">${escapeHtml(rTxt.desc)}</p>
              <div class="card-meta">
                <div>
                  <span class="price">${escapeHtml(formatPrice(rPrice))}</span>
                  ${rEquiv ? `<div class="fx-equiv">${escapeHtml(rEquiv)}</div>` : ''}
                </div>
                <span class="rating">★ ${Number(rel.rating || 5).toFixed(1)}</span>
              </div>
              <div class="card-actions">
                <button class="btn-add" onclick="addToCart('${rIdEsc}')">${escapeHtml(dict.addToCart)}</button>
                <button class="btn-view" onclick="navigateToProductPage('${rIdEsc}')">${escapeHtml(dict.quickView)}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  } else {
    relatedWrap.style.display = 'none';
  }
}

function buyProductNow(id) {
  addToCart(id);
  openCheckoutModal();
}

function getAllProducts() {
  return [...state.customProducts, ...state.remoteProducts, ...PRODUCTS];
}

function t() {
  return UI[state.lang] || UI.lo;
}

function saveState() {
  localStorage.setItem('vs_lang', state.lang);
  localStorage.setItem('vs_promo', state.promoCode);
  localStorage.setItem('vs_cart', JSON.stringify(state.cart));
  localStorage.setItem('vs_orders', JSON.stringify(state.orders));
  localStorage.setItem(STORAGE_KEYS.CUSTOM_PRODUCTS, JSON.stringify(state.customProducts));
  localStorage.setItem(STORAGE_KEYS.PAYMENT_CHANNELS, JSON.stringify(state.paymentChannels));
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function copyContactValue(val) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(() => showToast(`${t().toastCopied}: ${val}`));
  } else {
    showToast(val);
  }
}

async function fetchPromoInfoFromGoogleSheet() {
  try {
    const info = await StoreAPI.getPromoInfo();
    if (info && info.campaignId) {
      ACTIVE_PROMO_CAMPAIGN_ID = String(info.campaignId).trim();
    }
  } catch (_) {}
}

async function syncAllFromGoogleSheet(notify = false) {
  state.customProducts = JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOM_PRODUCTS) || '[]');
  const storedCh = JSON.parse(localStorage.getItem(STORAGE_KEYS.PAYMENT_CHANNELS) || 'null');
  if (Array.isArray(storedCh) && storedCh.length) {
    state.paymentChannels = storedCh;
  }
  renderProducts();
  renderCart();
  renderCheckoutPaymentDetails();
  if (activeProductId) renderProductPage(activeProductId);

  await Promise.all([
    fetchProductsFromGoogleSheet(false),
    fetchPaymentChannelsFromGoogleSheet(),
    fetchPromoInfoFromGoogleSheet(),
    fetchRealtimeLakRates(notify)
  ]);
  if (notify) showToast(t().toastSynced);
}

function getFilteredChannelsForMethod(method) {
  if (method === 'BANK') {
    const qrs = state.paymentChannels.filter((c) => c.type === 'qr');
    return qrs.length ? qrs : state.paymentChannels;
  }
  if (method === 'WALLET') {
    const wallets = state.paymentChannels.filter((c) => c.type === 'wallet');
    return wallets.length ? wallets : state.paymentChannels;
  }
  return [];
}

function selectCheckoutChannel(id) {
  selectedCheckoutChannelId = id;
  renderCheckoutPaymentDetails();
}

function renderCheckoutPaymentDetails() {
  const dict = t();
  const method = document.getElementById('custPayment').value;
  const box = document.getElementById('checkoutPaymentBox');
  if (!box) return;

  if (method === 'COD') {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }

  const channels = getFilteredChannelsForMethod(method);
  if (!channels.length) {
    box.style.display = 'block';
    box.innerHTML = `<div class="payment-instruction-title">${escapeHtml(dict.payBank)} / ${escapeHtml(dict.payWallet)}</div><div class="pay-channel-meta">${escapeHtml(dict.noOrders)}</div>`;
    return;
  }

  if (!channels.some((c) => c.id === selectedCheckoutChannelId)) {
    selectedCheckoutChannelId = channels[0].id;
  }

  const activeCh = channels.find((c) => c.id === selectedCheckoutChannelId) || channels[0];
  const qrSrc = normalizeMediaUrl(activeCh.qrUrl, '');
  const rawEsc = escapeJsAttr(activeCh.qrUrl || '');

  box.style.display = 'block';
  box.innerHTML = `
    <div class="payment-instruction-title">
      ${method === 'BANK' ? '📲 ' + escapeHtml(dict.payBank) : '💳 ' + escapeHtml(dict.payWallet)}
    </div>
    <div class="channel-select-list">
      ${channels
        .map(
          (ch) => `
            <button type="button" class="channel-option-btn ${ch.id === activeCh.id ? 'active' : ''}" onclick="selectCheckoutChannel('${escapeJsAttr(ch.id)}')">
              <div style="font-weight:700;word-break:break-word;">${escapeHtml(ch.name)}</div>
              <div style="color:var(--muted);word-break:break-word;">${escapeHtml(ch.account)}</div>
            </button>
          `
        )
        .join('')}
    </div>
    <div class="channel-detail-card">
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div>
          <div style="font-weight:800;font-size:14px;word-break:break-word;">${escapeHtml(activeCh.name)}</div>
          <div style="font-size:13px;font-weight:700;color:var(--text);word-break:break-word;">${escapeHtml(activeCh.account)}</div>
          <div style="font-size:12.5px;color:var(--muted);word-break:break-word;">${escapeHtml(activeCh.holder || '')}</div>
        </div>
        <div>
          <button type="button" class="btn-copy" onclick="copyContactValue('${escapeJsAttr(activeCh.account)}')">Copy ${escapeHtml(activeCh.account)}</button>
        </div>
      </div>
      ${
        qrSrc
          ? `
            <div class="qr-display-wrap">
              <img src="${escapeHtml(qrSrc)}" alt="${escapeHtml(activeCh.name)}" onerror="handleSmartImageError(this, '${rawEsc}')" />
              <span style="font-size:11.5px;color:var(--muted);text-align:center;word-break:break-word;">QR Code — ${escapeHtml(activeCh.name)}</span>
            </div>
          `
          : ''
      }
      ${activeCh.note ? `<div style="font-size:12.5px;color:var(--muted);word-break:break-word;">${escapeHtml(activeCh.note)}</div>` : ''}
    </div>
  `;
}

function onCourierChange() {
  const sel = document.getElementById('custCourier');
  const valEl = document.getElementById('checkoutCourierVal');
  if (sel && valEl) valEl.textContent = sel.value;
}

function buildWhatsAppOrderUrl(order) {
  const lines = (order.items || []).map(
    (item) => `• ${item.qty}x ${item.name}${item.variantLabel ? ` [${item.variantLabel}]` : ''} — ${formatPrice(item.price * item.qty)}`
  );

  const text = [
    `🛒 *ຄຳສັ່ງຊື້ໃໝ່: ${order.id}*`,
    `ເວລາ: ${order.createdAt}`,
    `────────────────────`,
    `ຊື່ລູກຄ້າ: ${order.customer.name}`,
    `ເບີໂທ: ${order.customer.phone}`,
    `ບໍລິສັດຂົນສົ່ງ: ${order.customer.courier || '-'}`,
    `ທີ່ຢູ່: ${order.customer.address}`,
    `ການຊຳລະ: ${order.customer.paymentMethod}${order.customer.paymentChannel ? ' (' + order.customer.paymentChannel + ')' : ''}`,
    `────────────────────`,
    `*ລາຍການສິນຄ້າ:*`,
    ...lines,
    `────────────────────`,
    `ຍອດສິນຄ້າ: ${formatPrice(order.subtotal)}`,
    `ສ່ວນຫຼຸດ: -${formatPrice(order.discount)}`,
    `ຄ່າຈັດສົ່ງ: ${formatPrice(order.shipping || 0)}`,
    `*ຍອດຊຳລະທັງໝົດ: ${formatPrice(order.total)}*`
  ].join('\n');

  return `https://wa.me/${STORE_WHATSAPP_DIGITS}?text=${encodeURIComponent(text)}`;
}

function applyTranslations() {
  const dict = t();
  document.documentElement.lang = state.lang;
  document.getElementById('langSelect').value = state.lang;
  document.getElementById('topbarText').textContent = dict.topbar;
  document.getElementById('brandSub').textContent = dict.brandSub;
  document.getElementById('adminPortalLink').textContent = dict.adminPortal;
  document.getElementById('syncProdBtnLabel').textContent = dict.syncProdBtn;
  document.getElementById('ordersBtnLabel').textContent = dict.ordersBtn;
  document.getElementById('cartBtnLabel').textContent = dict.cartBtn;
  document.getElementById('heroPill').textContent = dict.heroPill;
  document.getElementById('heroTitle').textContent = dict.heroTitle;
  document.getElementById('heroDesc').textContent = dict.heroDesc;
  document.getElementById('heroShopCta').textContent = dict.heroShopCta;
  document.getElementById('heroPromoCta').textContent = dict.heroPromoCta;
  document.getElementById('stat1').textContent = dict.stat1;
  document.getElementById('stat2').textContent = dict.stat2;
  document.getElementById('stat3').textContent = dict.stat3;
  document.getElementById('stat4').textContent = dict.stat4;
  document.getElementById('searchInput').placeholder = dict.searchPlaceholder;
  document.getElementById('sortFeatured').textContent = dict.sortFeatured;
  document.getElementById('sortPriceAsc').textContent = dict.sortPriceAsc;
  document.getElementById('sortPriceDesc').textContent = dict.sortPriceDesc;
  document.getElementById('sortRating').textContent = dict.sortRating;
  document.getElementById('cartDrawerTitle').textContent = dict.cartTitle;
  document.getElementById('applyPromoBtn').textContent = dict.applyPromo;
  document.getElementById('promoRuleNote').textContent = dict.promoRuleNote;
  document.getElementById('subtotalLabel').textContent = dict.subtotal;
  document.getElementById('discountLabel').textContent = dict.discount;
  document.getElementById('shippingLabel').textContent = dict.shipping;
  document.getElementById('totalLabel').textContent = dict.total;
  document.getElementById('checkoutBtn').textContent = dict.checkoutBtn;
  document.getElementById('checkoutTitle').textContent = dict.checkoutTitle;
  document.getElementById('lblName').textContent = dict.lblName;
  document.getElementById('lblPhone').textContent = dict.lblPhone;
  document.getElementById('lblGoogleEmail').textContent = dict.lblGoogleEmail;
  document.getElementById('lblCourier').textContent = dict.lblCourier;
  document.getElementById('lblAddress').textContent = dict.lblAddress;
  document.getElementById('lblPayment').textContent = dict.lblPayment;
  document.getElementById('payCod').textContent = dict.payCod;
  document.getElementById('payBank').textContent = dict.payBank;
  document.getElementById('payWallet').textContent = dict.payWallet;
  document.getElementById('checkoutCourierLabel').textContent = dict.checkoutCourierLabel;
  document.getElementById('confirmOrderBtn').textContent = dict.confirmOrderBtn;
  document.getElementById('ordersModalTitle').textContent = dict.ordersModalTitle;
  document.getElementById('contactTitle').textContent = dict.contactTitle;
  document.getElementById('contactDesc').textContent = dict.contactDesc;
  document.getElementById('contactOwnerLabel').textContent = dict.contactOwnerLabel;
  document.getElementById('contactWaLabel').textContent = dict.contactWaLabel;
  document.getElementById('contactPhoneLabel').textContent = dict.contactPhoneLabel;
  document.getElementById('contactEmailLabel').textContent = dict.contactEmailLabel;
  document.getElementById('footerNote').textContent = dict.footerNote;
  document.getElementById('promoInput').value = state.promoCode;

  onCourierChange();
  renderCategories();
  renderProducts();
  if (activeProductId) renderProductPage(activeProductId);
  renderCheckoutPaymentDetails();
  renderCart();
  updateBadges();
}

function renderCategories() {
  const cats = t().cats;
  const container = document.getElementById('categoryList');
  container.innerHTML = Object.entries(cats)
    .map(([key, label]) => `
      <button class="cat-btn ${state.category === key ? 'active' : ''}" onclick="selectCategory('${escapeJsAttr(key)}')">
        ${escapeHtml(label)}
      </button>
    `)
    .join('');
}

function selectCategory(cat) {
  state.category = cat;
  renderCategories();
  renderProducts();
}

function resetFilters() {
  state.category = 'all';
  document.getElementById('searchInput').value = '';
  document.getElementById('sortSelect').value = 'featured';
  renderCategories();
  renderProducts();
}

function getProductText(prod) {
  return prod.i18n[state.lang] || prod.i18n.lo || prod.i18n.en;
}

function renderProducts() {
  const q = (document.getElementById('searchInput').value || '').trim().toLowerCase();
  const sort = document.getElementById('sortSelect').value;
  const dict = t();
  const catalog = getAllProducts();

  let list = catalog.filter((p) => {
    const matchCat = state.category === 'all' || p.category === state.category;
    const txt = getProductText(p);
    const matchSearch =
      !q ||
      txt.name.toLowerCase().includes(q) ||
      txt.desc.toLowerCase().includes(q) ||
      (dict.cats[p.category] || '').toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  if (sort === 'price-asc') list.sort((a, b) => getEffectiveProductPrice(a) - getEffectiveProductPrice(b));
  else if (sort === 'price-desc') list.sort((a, b) => getEffectiveProductPrice(b) - getEffectiveProductPrice(a));
  else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);

  const grid = document.getElementById('productGrid');
  if (!list.length) {
    grid.innerHTML = `<div class="empty">${escapeHtml(dict.emptyProducts)}</div>`;
    return;
  }

  const fallbackImg = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80';

  grid.innerHTML = list
    .map((p) => {
      const txt = getProductText(p);
      const rawImg = getEffectiveProductImg(p);
      const imgUrl = normalizeMediaUrl(rawImg, fallbackImg);
      const rawEsc = escapeJsAttr(rawImg || '');
      const idEsc = escapeJsAttr(p.id);
      const effectivePrice = getEffectiveProductPrice(p);
      const equiv = formatEquivalentPrices(effectivePrice);
      const variants = getProductVariants(p);
      const activeIdx = Number(selectedVariantByProduct[p.id] || 0);

      return `
        <article class="card">
          <div class="card-media" onclick="navigateToProductPage('${idEsc}')">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(txt.name)}" loading="lazy" onerror="handleSmartImageError(this, '${rawEsc}', '${escapeJsAttr(fallbackImg)}')" />
            ${p.badge ? `<span class="card-tag">${escapeHtml(p.badge)}</span>` : ''}
          </div>
          <div class="card-body">
            <div class="card-cat">${escapeHtml(dict.cats[p.category] || p.category)}</div>
            <h3 class="card-title" onclick="navigateToProductPage('${idEsc}')">${escapeHtml(txt.name)}</h3>
            <p class="card-desc">${escapeHtml(txt.desc)}</p>
            ${
              variants.length
                ? `<div class="card-variant-pills">${variants
                    .map(
                      (v, idx) =>
                        `<button type="button" class="mini-variant-btn ${idx === activeIdx ? 'active' : ''}" onclick="selectProductVariant('${idEsc}', ${idx})">${escapeHtml(v.label)}</button>`
                    )
                    .join('')}</div>`
                : ''
            }
            <div class="card-meta">
              <div>
                <span class="price">${escapeHtml(formatPrice(effectivePrice))}</span>
                ${equiv ? `<div class="fx-equiv">${escapeHtml(equiv)}</div>` : ''}
              </div>
              <span class="rating">★ ${Number(p.rating || 5).toFixed(1)}</span>
            </div>
            <div class="card-actions">
              <button class="btn-add" onclick="addToCart('${idEsc}')">${escapeHtml(dict.addToCart)}</button>
              <button class="btn-view" onclick="navigateToProductPage('${idEsc}')">${escapeHtml(dict.quickView)}</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

async function fetchProductsFromGoogleSheet(notify = false) {
  try {
    const res = await StoreAPI.getProducts();
    const products = Array.isArray(res) ? res : (res && Array.isArray(res.products) ? res.products : null);
    if (products) {
      state.remoteProducts = products;
      renderProducts();
      renderCart();
      if (activeProductId) renderProductPage(activeProductId);
      if (notify) showToast(t().toastSynced);
    }
  } catch (err) {
    console.warn('Could not fetch products from Google Sheets:', err);
  }
}

async function fetchPaymentChannelsFromGoogleSheet() {
  try {
    const res = await StoreAPI.getPaymentChannels();
    const channels = Array.isArray(res) ? res : (res && Array.isArray(res.channels) ? res.channels : null);
    if (channels && channels.length) {
      state.paymentChannels = channels;
      saveState();
      renderCheckoutPaymentDetails();
    }
  } catch (err) {
    console.warn('Could not fetch payment channels from Google Sheets:', err);
  }
}

function getCartKey(prod, variantIdx) {
  const variants = getProductVariants(prod);
  if (!variants.length) return prod.id;
  return `${prod.id}::v${variantIdx}`;
}

function addToCart(id) {
  const catalog = getAllProducts();
  const prod = catalog.find((p) => p.id === id);
  const variants = prod ? getProductVariants(prod) : [];
  const variantIdx = variants.length ? Number(selectedVariantByProduct[id] || 0) : -1;
  const chosenVariant = variantIdx >= 0 ? variants[variantIdx] : null;
  const cartKey = prod ? getCartKey(prod, variantIdx) : id;

  const existing = state.cart.find((item) => (item.cartKey || item.id) === cartKey);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      cartKey,
      id,
      variantIdx,
      variantLabel: chosenVariant ? chosenVariant.label : ''
    });
    state.cart[state.cart.length - 1].qty = 1;
  }
  saveState();
  renderCart();
  updateBadges();
  showToast(t().toastAdded);
}

function changeQty(cartKeyOrId, delta) {
  const idx = state.cart.findIndex((item) => (item.cartKey || item.id) === cartKeyOrId || item.id === cartKeyOrId);
  if (idx === -1) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  saveState();
  renderCart();
  updateBadges();
}

function getCartItemUnitPrice(prod, cartItem) {
  if (!prod) return 0;
  const variants = getProductVariants(prod);
  if (variants.length && typeof cartItem.variantIdx === 'number' && cartItem.variantIdx >= 0) {
    const v = variants[cartItem.variantIdx];
    if (v && Number(v.price) > 0) return Number(v.price);
  }
  return Number(prod.price || 0);
}

function getCartItemImg(prod, cartItem) {
  const variants = getProductVariants(prod || {});
  if (variants.length && typeof cartItem.variantIdx === 'number' && cartItem.variantIdx >= 0) {
    const v = variants[cartItem.variantIdx];
    if (v && v.img) return v.img;
  }
  return prod?.img || prod?.image || '';
}

function computeTotals() {
  const catalog = getAllProducts();
  const subtotal = state.cart.reduce((sum, item) => {
    const prod = catalog.find((p) => p.id === item.id);
    const unitPrice = getCartItemUnitPrice(prod, item);
    return sum + unitPrice * item.qty;
  }, 0);
  const discount = state.promoCode === PROMO_CODE ? Math.round(subtotal * PROMO_DISCOUNT_RATE) : 0;
  const shipping = 0;
  const total = Math.max(0, subtotal - discount + shipping);
  return { subtotal, discount, shipping, total };
}

function renderCart() {
  const dict = t();
  const container = document.getElementById('cartItemsContainer');
  const catalog = getAllProducts();
  const fallbackImg = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80';

  if (!state.cart.length) {
    container.innerHTML = `<div class="empty" style="padding:36px 12px;">${escapeHtml(dict.emptyCart)}</div>`;
  } else {
    container.innerHTML = state.cart
      .map((item) => {
        const p = catalog.find((prod) => prod.id === item.id);
        if (!p) return '';
        const txt = getProductText(p);
        const imgUrl = normalizeMediaUrl(getCartItemImg(p, item), fallbackImg);
        const keyVal = item.cartKey || item.id;
        const keyEsc = escapeJsAttr(keyVal);
        const unitPrice = getCartItemUnitPrice(p, item);
        const lineLak = unitPrice * item.qty;
        const lineEquiv = formatEquivalentPrices(lineLak);
        return `
          <div class="cart-item">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(txt.name)}" />
            <div>
              <div class="cart-item-title">${escapeHtml(txt.name)}${item.variantLabel ? ` <span style="font-size:12px;color:var(--accent);">(${escapeHtml(item.variantLabel)})</span>` : ''}</div>
              <div class="cart-item-price">${escapeHtml(formatPrice(lineLak))}</div>
              ${lineEquiv ? `<div class="fx-equiv">${escapeHtml(lineEquiv)}</div>` : ''}
              <div class="qty-box" style="margin-top:6px;">
                <button type="button" onclick="changeQty('${keyEsc}', -1)">−</button>
                <span>${item.qty}</span>
                <button type="button" onclick="changeQty('${keyEsc}', 1)">+</button>
              </div>
            </div>
            <button class="btn-close" onclick="changeQty('${keyEsc}', -${item.qty})" aria-label="Remove item">🗑</button>
          </div>
        `;
      })
      .join('');
  }

  const { subtotal, discount, shipping, total } = computeTotals();
  const totalEquiv = formatEquivalentPrices(total);
  document.getElementById('subtotalVal').textContent = formatPrice(subtotal);
  document.getElementById('discountVal').textContent = `-${formatPrice(discount)}`;
  document.getElementById('shippingVal').textContent = shipping === 0 ? dict.freeShipping : formatPrice(shipping);
  document.getElementById('totalVal').innerHTML = `
    <div>${escapeHtml(formatPrice(total))}</div>
    ${totalEquiv ? `<div class="fx-equiv" style="text-align:right;">${escapeHtml(totalEquiv)}</div>` : ''}
  `;
}

function applyPromoCode() {
  const raw = (document.getElementById('promoInput').value || '').trim().toUpperCase();
  if (raw === PROMO_CODE) {
    const deviceId = getOrCreateDeviceId();
    if (hasClaimedPromoInCurrentBatch({ deviceId })) {
      state.promoCode = '';
      saveState();
      renderCart();
      showToast(t().toastPromoAlreadyUsed);
      return;
    }
    state.promoCode = PROMO_CODE;
    saveState();
    renderCart();
    showToast(t().toastPromoOk);
  } else if (!raw) {
    state.promoCode = '';
    saveState();
    renderCart();
  } else {
    showToast(t().toastPromoErr);
  }
}

function applyPromoPreset() {
  const deviceId = getOrCreateDeviceId();
  if (hasClaimedPromoInCurrentBatch({ deviceId })) {
    openCart();
    showToast(t().toastPromoAlreadyUsed);
    return;
  }
  state.promoCode = PROMO_CODE;
  document.getElementById('promoInput').value = PROMO_CODE;
  saveState();
  renderCart();
  openCart();
  showToast(t().toastPromoOk);
}

function openCart() {
  document.getElementById('cartBackdrop').classList.add('open');
}

function closeCart() {
  document.getElementById('cartBackdrop').classList.remove('open');
}

function openCheckoutModal() {
  if (!state.cart.length) {
    showToast(t().toastCartEmpty);
    return;
  }
  const { total } = computeTotals();
  document.getElementById('checkoutTotalLabel').textContent = t().total;
  updateCheckoutTotalDisplay(total);
  onCourierChange();
  renderCheckoutPaymentDetails();
  closeCart();
  document.getElementById('checkoutModalBackdrop').classList.add('open');
}

function closeCheckoutModal() {
  document.getElementById('checkoutModalBackdrop').classList.remove('open');
}

async function submitOrder(e) {
  e.preventDefault();
  if (!state.cart.length) {
    showToast(t().toastCartEmpty);
    return;
  }

  const submitBtn = e.target.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    const custName = document.getElementById('custName').value.trim();
    const custPhone = document.getElementById('custPhone').value.trim();
    const custGoogleEmail = document.getElementById('custGoogleEmail').value.trim();
    const deviceId = getOrCreateDeviceId();
    const clientIp = await getClientIpSafe();

    let { subtotal, discount, shipping, total } = computeTotals();
    let appliedPromoCode = state.promoCode;

    if (appliedPromoCode === PROMO_CODE) {
      const localBlocked = hasClaimedPromoInCurrentBatch({
        name: custName,
        phone: custPhone,
        googleEmail: custGoogleEmail,
        deviceId,
        ip: clientIp
      });

      const serverCheck = localBlocked
        ? { eligible: false }
        : await checkPromoClaimOnServer({
            name: custName,
            phone: custPhone,
            googleEmail: custGoogleEmail,
            deviceId,
            ip: clientIp
          });

      if (!serverCheck.eligible) {
        discount = 0;
        total = Math.max(0, subtotal - discount + shipping);
        appliedPromoCode = '';
        showToast(t().toastPromoAlreadyUsed);
      } else {
        recordLocalPromoClaim({
          campaignId: ACTIVE_PROMO_CAMPAIGN_ID,
          normName: normalizeNameKey(custName),
          normPhone: normalizePhoneKey(custPhone),
          normEmail: normalizeEmailKey(custGoogleEmail),
          deviceId,
          ip: clientIp,
          claimedAt: new Date().toISOString()
        });
      }
    }

    const catalog = getAllProducts();
    const items = state.cart.map((item) => {
      const p = catalog.find((prod) => prod.id === item.id);
      const txt = p ? getProductText(p) : { name: item.id };
      const unitPrice = getCartItemUnitPrice(p, item);
      return {
        id: item.id,
        name: txt.name,
        variantLabel: item.variantLabel || '',
        qty: item.qty,
        price: unitPrice
      };
    });

    const paymentMethod = document.getElementById('custPayment').value;
    const courier = document.getElementById('custCourier').value;
    const channels = getFilteredChannelsForMethod(paymentMethod);
    const activeChannel = channels.find((c) => c.id === selectedCheckoutChannelId) || channels[0];

    const order = {
      id: `ORD-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toLocaleString(),
      currency: 'LAK',
      campaignId: ACTIVE_PROMO_CAMPAIGN_ID,
      promoCode: appliedPromoCode,
      promoMeta: {
        deviceId,
        googleEmail: custGoogleEmail,
        ip: clientIp
      },
      customer: {
        name: custName,
        phone: custPhone,
        googleEmail: custGoogleEmail,
        courier,
        address: document.getElementById('custAddress').value.trim(),
        paymentMethod,
        paymentChannel: paymentMethod !== 'COD' && activeChannel ? `${activeChannel.name} (${activeChannel.account})` : ''
      },
      items,
      subtotal,
      discount,
      shipping,
      total,
      status: 'NEW'
    };

    state.orders.unshift(order);
    state.cart = [];
    state.promoCode = '';
    saveState();
    renderCart();
    updateBadges();
    closeCheckoutModal();
    document.getElementById('checkoutForm').reset();

    try {
      await StoreAPI.createOrder(order, STORE_CONTACT);
    } catch (err) {
      console.error('Order webhook error:', err);
    }

    showToast(t().toastOrderOk);
    openOrdersModal();
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function cancelCustomerOrder(orderId) {
  const dict = t();
  const target = state.orders.find((o) => o.id === orderId);
  if (!target) return;

  const confirmed = confirm(`${dict.confirmCancelOrder} (${orderId})`);
  if (!confirmed) return;

  state.orders = state.orders.filter((o) => o.id !== orderId);
  saveState();
  updateBadges();
  openOrdersModal();
  showToast(`${dict.toastOrderCancelled} (${orderId})`);

  try {
    await StoreAPI.cancelOrder(target.id, target.customer, target.total);
  } catch (err) {
    console.warn('Could not notify order cancellation:', err);
  }
}

function openOrdersModal() {
  const dict = t();
  const container = document.getElementById('ordersListContainer');
  if (!state.orders.length) {
    container.innerHTML = `<div class="empty" style="padding:32px 12px;">${escapeHtml(dict.noOrders)}</div>`;
  } else {
    container.innerHTML = state.orders
      .map((ord) => {
        const waUrl = buildWhatsAppOrderUrl(ord);
        const ordIdEsc = escapeJsAttr(ord.id);
        const ordEquiv = formatEquivalentPrices(ord.total);
        return `
          <div class="order-card">
            <div class="order-top">
              <strong>${escapeHtml(ord.id)}</strong>
              <span class="status-pill">${escapeHtml(ord.status || 'NEW')}</span>
            </div>
            <div style="font-size:12.5px;color:var(--muted);margin-bottom:6px;">${escapeHtml(ord.createdAt)} • ${escapeHtml(ord.customer.name)} (${escapeHtml(ord.customer.phone)})</div>
            <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px;">
              ${escapeHtml(dict.lblCourier)}: <strong>${escapeHtml(ord.customer.courier || '-')}</strong> • ${escapeHtml(ord.customer.paymentMethod)}${ord.customer.paymentChannel ? ' (' + escapeHtml(ord.customer.paymentChannel) + ')' : ''}
            </div>
            <div style="font-size:13px;margin-bottom:8px;">
              ${ord.items.map((i) => `<div>• ${Number(i.qty)}x ${escapeHtml(i.name)}${i.variantLabel ? ` [${escapeHtml(i.variantLabel)}]` : ''} — ${escapeHtml(formatPrice(i.price * i.qty))}</div>`).join('')}
            </div>
            <div style="display:flex;justify-content:space-between;font-weight:800;font-size:14px;">
              <span>${escapeHtml(dict.total)}</span>
              <span style="text-align:right;">
                <div>${escapeHtml(formatPrice(ord.total))}</div>
                ${ordEquiv ? `<div class="fx-equiv">${escapeHtml(ordEquiv)}</div>` : ''}
              </span>
            </div>
            <a class="wa-link-btn" href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">
              <span>💬</span>
              <span>${escapeHtml(dict.sendWhatsAppBtn)}</span>
            </a>
            <button type="button" class="btn-cancel-order" onclick="cancelCustomerOrder('${ordIdEsc}')">
              🗑 ${escapeHtml(dict.cancelOrderBtn)}
            </button>
          </div>
        `;
      })
      .join('');
  }
  document.getElementById('ordersModalBackdrop').classList.add('open');
}

function closeOrdersModal() {
  document.getElementById('ordersModalBackdrop').classList.remove('open');
}

function updateBadges() {
  const cartQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById('cartCount').textContent = cartQty;
  document.getElementById('ordersCount').textContent = state.orders.length;
}

function handleBackdropClick(e, id, closeFn) {
  if (e.target.id === id) closeFn();
}

Object.assign(window, {
  handleSmartImageError,
  navigateToProductPage,
  navigateToCatalog,
  selectProductVariant,
  buyProductNow,
  copyContactValue,
  selectCheckoutChannel,
  onCourierChange,
  selectCategory,
  resetFilters,
  fetchProductsFromGoogleSheet,
  syncAllFromGoogleSheet,
  addToCart,
  changeQty,
  applyPromoCode,
  applyPromoPreset,
  openCart,
  closeCart,
  openCheckoutModal,
  closeCheckoutModal,
  submitOrder,
  cancelCustomerOrder,
  openOrdersModal,
  closeOrdersModal,
  handleBackdropClick
});

document.getElementById('langSelect').addEventListener('change', (e) => {
  state.lang = e.target.value;
  saveState();
  applyTranslations();
});

const adminLink = document.getElementById('adminPortalLink');
const isAdminMode = new URLSearchParams(window.location.search).get('admin') === '1';
if (adminLink && !isAdminMode) {
  adminLink.style.display = 'none';
}

window.addEventListener('hashchange', syncRouteView);

applyTranslations();
syncRouteView();
syncAllFromGoogleSheet(false);
```[cite: 3, 4, 5, 6, 7]

---

### 3. CSS ທີ່ຕ້ອງເພີ່ມໃນ `<style>` ຂອງ `index.html` (ທຽບເທົ່າ `index (47).html`)

```css
.variant-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 4px 0 8px;
}
.variant-picker-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.variant-picker-head span {
  color: var(--muted);
  font-weight: 600;
}
.variant-picker-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.variant-option-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1.5px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  transition: 0.15s ease;
}
.variant-option-chip img {
  width: 30px;
  height: 30px;
  object-fit: cover;
  border-radius: 6px;
  background: var(--surface-2);
}
.variant-option-chip.active {
  border-color: #ec4899;
  background: #fdf2f8;
  color: #be185d;
}
.card-variant-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}
.mini-variant-btn {
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text);
}
.mini-variant-btn.active {
  border-color: #ec4899;
  background: #fdf2f8;
  color: #be185d;
}
