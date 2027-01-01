/* ======================================================================================
   SỔ DOANH THU · trang quản lý lịch (chủ nhà, 14/12/2026)
   Dữ liệu nằm trong Sheet của chủ nhà, đọc / ghi qua API (DoanhThu.gs):
   - tab "Sổ booking": mỗi booking một dòng, khoá bằng mã "Lark: …" trong ghi chú lịch (phòng, ngày, khách, nguồn, tiền
     được chụp lại từ lịch; giấy tờ khách, thông tin xuất hoá đơn, tiền OTA, việc huỷ chỉ có ở sổ);
   - tab "Thu chi": mỗi lần nhận / hoàn tiền một dòng (ngày tiền về, tiền mặt / chuyển khoản, tài khoản, chứng từ).
   Ảnh giấy tờ và chứng từ nằm trong thư mục Drive riêng của chủ nhà; trang chỉ giữ link. File này không chứa dữ liệu khách.
   - moHoSo({ r } | { ma }): hồ sơ một booking.
   - huyCoTien(k, ma): huỷ booking đã nhận tiền, ghi hoàn toàn bộ / một phần / không hoàn.
   - veDoanhThu(box): chế độ xem "💰 Doanh thu" (lọc, nhóm, view lưu sẵn, Excel, sổ S1a-HKD).
   ====================================================================================== */

var SO_DL = null, SO_HUA = null;
var NHOM_NGUON = ['Airbnb', 'Agoda', 'Booking.com', 'Go2joy', 'Đặt trực tiếp', 'Dài hạn'];
var NGUON_OTA = ['Airbnb', 'Agoda', 'Booking.com', 'Go2joy'];
var LOAI_GT = ['CCCD', 'Hộ chiếu', 'GPLX', 'Khác'];
var TT_LOC = [['chua', 'Chưa nhận tiền'], ['con', 'Còn phải thu'], ['du', 'Đã thu đủ'], ['huy', 'Đã huỷ'],
  ['thieuCT', 'Thiếu chứng từ'], ['thieuGT', 'Thiếu giấy tờ']];

(function () {
  var css = document.createElement('style');
  css.textContent =
    '#manChinh.cheDoTien .thanhThang, #manChinh.cheDoTien .chuGiai, #manChinh.cheDoTien .nutMoi, #manChinh.cheDoTien .demTrong { display: none; }' +
    '.hoSo .khoiSo { border: 1px solid var(--vach); border-radius: 10px; padding: 10px 12px; margin: 10px 0; background: #FAFAFA; }' +
    '.hoSo .khoiSo > h4 { margin: 0 0 6px; font-size: 15px; }' +
    '.dongLark { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 7px 0; border-top: 1px dashed var(--vach); font-size: 13px; }' +
    '.dongLark .nhanLark { font-size: 11.5px; padding: 1px 7px; border-radius: 6px; background: #E5E7EB; white-space: nowrap; }' +
    '.dongLark.tay .nhanLark { background: #FDE68A; }' +
    '.hangXoaLark { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; } .ttSo small.duKien { font-weight: 400; opacity: .8; }' +
    '.dongLark .noiDung { flex: 1 1 260px; min-width: 0; } .dongLark .noiDung b { display: block; } .dongLark .noiDung small { display: block; color: var(--phu); margin-top: 2px; word-break: break-word; }' +
    '.dongLark .noiDung small.nghiLark { color: #92400E; font-weight: 700; }' +
    '.dongLark.nghi { background: #FFFBEB; padding-left: 8px; padding-right: 8px; border-radius: 8px; }' +
    '.dongLark.daXoa { opacity: .45; } .dongLark.cho { background: #F3F4F6; }' +
    '.hoSo details > summary { cursor: pointer; font-weight: 800; font-size: 15px; }' +
    '.dongTien { display: flex; gap: 8px; align-items: center; justify-content: space-between; border-bottom: 1px dashed var(--vach); padding: 6px 0; font-size: 14px; }' +
    '.dongTien:last-child { border-bottom: 0; }' +
    '.dongTien .am { color: #B91C1C; }' +
    '.dongTien small { color: var(--phu); display: block; font-size: 12px; }' +
    '.tongTien { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; font-size: 14px; margin: 6px 0; }' +
    '.tongTien b { text-align: right; }' +
    '.dsFile { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }' +
    '.chipFile { display: inline-flex; align-items: center; gap: 2px; border: 1px solid var(--vach); border-radius: 999px; padding: 3px 2px 3px 10px; font-size: 13px; background: #fff; max-width: 100%; }' +
    '.chipFile a { color: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 230px; }' +
    '.chipFile button { border: 0; background: none; font-size: 16px; padding: 0 7px; color: #B91C1C; }' +
    '.oFile { position: relative; width: 96px; border: 1px solid var(--vach); border-radius: 8px; background: #fff; overflow: hidden; font-size: 11px; }' +
    '.oFile > button.xem { display: block; width: 100%; height: 84px; border: 0; padding: 0; border-radius: 0; background: #F3F4F6 center / cover no-repeat; font-size: 28px; cursor: zoom-in; }' +
    '.oFile .tenF { display: block; padding: 3px 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #374151; }' +
    '.oFile > button.bo { position: absolute; top: 3px; right: 3px; width: 26px; height: 26px; border-radius: 50%; border: 0; background: rgba(255,255,255,.92); color: #B91C1C; font-size: 17px; line-height: 1; padding: 0; box-shadow: 0 1px 3px rgba(0,0,0,.25); }' +
    '.oFile.dangTai > button.xem { cursor: default; opacity: .75; } .oFile.loi > button.xem { cursor: pointer; font-weight: 700; color: #B91C1C; }' +
    '.chonTepAn { position: fixed; left: 0; top: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; }' +
    '#thanhTai { position: fixed; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 9999; margin: 0 auto; max-width: 560px; background: #991B1B; color: #fff; border-radius: 12px; padding: 10px 12px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 14px; box-shadow: 0 4px 16px rgba(0,0,0,.3); } #thanhTai[hidden] { display: none; } #thanhTai span { flex: 1 1 150px; } #thanhTai button { flex: none; }' +
    '.oFile.dangTai .tenF { color: #92400E; }' +
    '.oFile.loi { border-color: #FCA5A5; } .oFile.loi .tenF { color: #B91C1C; white-space: normal; }' +
    '.dsFile.nho { margin: 4px 0 2px; gap: 4px; } .dsFile.nho .oFile { width: 58px; } .dsFile.nho .oFile > button.xem { height: 52px; font-size: 20px; } .dsFile.nho .tenF { display: none; }' +
    '.xemTep { position: fixed; inset: 0; z-index: 1000; background: rgba(17,24,39,.94); display: flex; flex-direction: column; color: #fff; }' +
    '.xemTep .dauX { display: flex; gap: 6px; align-items: center; padding: 8px 10px; flex-wrap: wrap; }' +
    '.xemTep .dauX b { flex: 1 1 160px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
    '.xemTep .dauX a, .xemTep .dauX button { color: #fff; background: rgba(255,255,255,.16); border: 0; border-radius: 6px; padding: 7px 11px; font-size: 13px; text-decoration: none; }' +
    '.xemTep .thanX { flex: 1; overflow: auto; display: flex; align-items: center; justify-content: center; padding: 4px; min-height: 0; }' +
    '.xemTep .thanX img { max-width: 100%; max-height: 100%; object-fit: contain; background: #fff; cursor: zoom-in; }' +
    '.xemTep .thanX.to { align-items: flex-start; justify-content: flex-start; } .xemTep .thanX.to img { max-width: none; max-height: none; cursor: zoom-out; }' +
    '.xemTep .thanX iframe { width: 100%; height: 100%; border: 0; background: #fff; }' +
    '.xemTep .thanX p { color: #E5E7EB; text-align: center; }' +
    '.xemTep .chuyen { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,.45); color: #fff; border: 0; font-size: 30px; width: 44px; height: 70px; border-radius: 8px; }' +
    '.xemTep .chuyen:disabled { opacity: .2; }' +
    '.dongLe { display: flex; gap: 10px; align-items: flex-start; border-bottom: 1px dashed var(--vach); padding: 8px 0; }' +
    '.dongLe .dsFile { margin: 0; flex: none; } .dongLe b { display: block; font-size: 13px; word-break: break-word; } .dongLe small { display: block; color: var(--phu); margin: 2px 0 6px; }' +
    '.ttSo { display: inline-block; border-radius: 999px; padding: 1px 8px; font-size: 12px; font-weight: 700; background: #E5E7EB; color: #374151; white-space: nowrap; }' +
    '.ttSo.du { background: #D1FAE5; color: #065F46; } .ttSo.con { background: #FEF3C7; color: #92400E; }' +
    '.ttSo.huy { background: #FEE2E2; color: #991B1B; } .ttSo.chua { background: #E0E7FF; color: #3730A3; }' +
    '.tienLuot { font-size: 13px; margin-top: 4px; }' +
    '.dt { background: var(--the); border: 1px solid var(--vach); border-radius: 10px; padding: 10px 12px; margin: 10px 0; }' +
    '.dt .hangDt { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin: 5px 0; }' +
    '.dt .hangDt > b { font-size: 13px; color: var(--phu); min-width: 70px; }' +
    '.dt .chip { border: 1px solid var(--vach); background: #fff; border-radius: 999px; padding: 5px 11px; font-size: 13px; }' +
    '.dt .chip.on { background: var(--dau); color: #fff; border-color: var(--dau); }' +
    '.dt .ky { font-size: 18px; font-weight: 800; min-width: 150px; text-align: center; }' +
    '.dt input[type=date], .dt input[type=search] { font: inherit; padding: 6px 8px; border: 1px solid var(--vach); border-radius: 8px; }' +
    '.dt details > summary { cursor: pointer; font-weight: 700; margin: 4px 0; }' +
    '.tomTatDt { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin: 10px 0; }' +
    '.tomTatDt div { background: var(--the); border: 1px solid var(--vach); border-radius: 10px; padding: 8px 10px; }' +
    '.tomTatDt small { display: block; color: var(--phu); font-size: 12px; }' +
    '.tomTatDt b { font-size: 17px; font-variant-numeric: tabular-nums; }' +
    '.bangDt { overflow-x: auto; background: var(--the); border: 1px solid var(--vach); border-radius: 10px; }' +
    '.bangDt table { border-collapse: collapse; width: 100%; font-size: 13px; }' +
    '.bangDt th, .bangDt td { padding: 7px 8px; border-bottom: 1px solid #E5E7EB; text-align: left; white-space: nowrap; }' +
    '.bangDt th { background: #F9FAFB; font-size: 12px; color: var(--phu); }' +
    '.bangDt .so { text-align: right; font-variant-numeric: tabular-nums; }' +
    '.bangDt .tang { color: #047857; } .bangDt .giam { color: #B91C1C; } .tomTatDt small.tang { color: #047857; } .tomTatDt small.giam { color: #B91C1C; }' +
    '.bangDt .thanhBc { display: block; height: 4px; border-radius: 2px; background: #790013; opacity: .55; margin-top: 3px; min-width: 2px; }' +
    '.bangDt .thanhBc.lap { background: #2563EB; }' +
    '.bangDt .thanhBc.nt { background: #047857; }' +
    '.bangDt tr.chonBc td { background: #FEF3C7; } .bangDt tbody tr.coBam { cursor: pointer; } .bangDt tr.tongBc td { font-weight: 800; background: #F9FAFB; }' +
    '.ghiBc { font-size: 12.5px; color: var(--phu); margin: 8px 2px; line-height: 1.5; } .dt h3.bc, h3.bc { margin: 14px 2px 6px; font-size: 16px; }' +
    '.bangDt tr.nhom td { background: #F3F4F6; font-weight: 800; }' +
    '.bangDt tr.tong td { font-weight: 800; border-top: 2px solid var(--dau); }' +
    '.bangDt tr.bk { cursor: pointer; } .bangDt tr.bk:hover td { background: #F9FAFB; }' +
    '.bangDt td.am { color: #B91C1C; }' +
    '.bangDt tr.sap td { color: #1D4ED8; font-style: italic; } .bangDt tr.tre td:nth-child(2) { color: #B45309; font-weight: 700; }' +
    '.tomTatDt b.sapVe { color: #1D4ED8; } .tomTatDt b.am { color: #B91C1C; }' +
    '.bangDt td .khachDt { max-width: 180px; overflow: hidden; text-overflow: ellipsis; display: inline-block; vertical-align: bottom; }' +
    '.nutDt { display: flex; gap: 6px; flex-wrap: wrap; margin: 10px 0; }' +
    '.chuaSo { background: #FEF3C7; border-radius: 10px; padding: 8px 12px; margin: 10px 0; font-size: 14px; }' +
    '.chuaSo .dongTien { border-bottom-color: #FCD34D; }';
  document.head.appendChild(css);
})();

/* ---------------------------------------------------------------- dữ liệu sổ */
/* Bản sổ đang có là bản lưu trên máy (_cu) thì vẫn tải bản mới: hồ sơ và mọi thao tác sửa đợi bản mới. */
function taiSo(lai) {
  if (SO_DL && !SO_DL._cu && !lai) return Promise.resolve(SO_DL);
  if (SO_HUA) return SO_HUA;
  SO_HUA = goiApi({ hanh: 'so' }).then(function (kq) { SO_DL = kq; SO_HUA = null; luuSoDem(); return kq; },
    function (e) { SO_HUA = null; throw e; });
  return SO_HUA;
}
/* Sổ lưu trên máy (chủ nhà, 28/12/2026: mở Doanh thu vẫn phải chờ "Đang tải sổ doanh thu…"): lần mở sau hiện ngay bản lưu, trang
   tự tải bản mới cùng lúc với lịch. Bản lưu không giữ số giấy tờ, ngày sinh, địa chỉ, email, ảnh giấy tờ, thông tin hoá đơn
   của khách (chỉ dấu "có"), nên hồ sơ luôn mở từ bản mới. Nút "Thoát" xoá bản lưu. */
var KHO_SO = 'monacaQuanLySo', AN_SO = ['soGT', 'ngaySinh', 'diaChi', 'email', 'fileGT', 'hdMst', 'hdDiaChi', 'hdEmail'];
function luuSoDem() {
  if (!SO_DL || SO_DL._cu) return;
  try {
    var ban = {};
    Object.keys(SO_DL).forEach(function (k) { if (k !== 'so') ban[k] = SO_DL[k]; });
    ban.so = SO_DL.so.map(function (x) {
      var c = {};
      Object.keys(x).forEach(function (k) { c[k] = AN_SO.indexOf(k) >= 0 && String(x[k] || '').trim() ? '•' : x[k]; });
      return c;
    });
    localStorage.setItem(KHO_SO, JSON.stringify(ban));
  } catch (e) { try { localStorage.removeItem(KHO_SO); } catch (e2) {} }
}
function napSoDem() {
  if (SO_DL) return;
  try {
    var d = JSON.parse(localStorage.getItem(KHO_SO) || 'null');
    if (d && d.so && d.thu) { d._cu = true; SO_DL = d; }
  } catch (e) {}
}
function soCua(ma) { return (SO_DL && SO_DL.so.filter(function (s) { return s.ma === ma; })[0]) || null; }
function thuCua(ma) {
  return (SO_DL ? SO_DL.thu.filter(function (t) { return t.ma === ma; }) : [])
    .sort(function (a, b) { return a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : String(a.tao) < String(b.tao) ? -1 : 1; });
}
function datSo(s) {
  if (!SO_DL || !s) return;
  SO_DL.so = SO_DL.so.filter(function (x) { return x.ma !== s.ma; }).concat([s]);
}
function datThu(t) {
  if (!SO_DL || !t) return;
  SO_DL.thu = SO_DL.thu.filter(function (x) { return x.id !== t.id; }).concat([t]);
}
function caiDat() { return (SO_DL && SO_DL.caiDat) || { ho: {}, taiKhoan: [], tienMat: '', view: [] }; }

function soN(v) { return v === '' || v == null ? 0 : Number(v) || 0; }
/* Ô tiền điền sẵn số trong sổ: để nguyên thì giữ đúng số cũ. docTien hiểu số nhỏ là nghìn đồng ("808" = 808.000đ), nên
   "63.843" điền sẵn mà đọc lại sẽ thành 63.843.000đ (lỗi thuế Agoda 30/12, sửa 26/12/2026). */
function datOTien(i, v) {
  i.value = v === '' || v == null || !isFinite(+v) ? '' : (+v).toLocaleString('vi-VN');
  i.dataset.goc = i.value;
  i.dataset.so = i.value === '' ? '' : String(Math.round(+v));
}
function docOTien(i) {
  if ('goc' in i.dataset && i.value.trim() === i.dataset.goc) return i.dataset.so === '' ? '' : +i.dataset.so;
  return docTien(i.value);
}
function nhomNguon(n) {
  n = String(n || '').trim();
  if (/^airbnb/i.test(n)) return 'Airbnb';
  if (/^agoda/i.test(n)) return 'Agoda';
  if (/^booking/i.test(n)) return 'Booking.com';
  if (/^go2joy$/i.test(n)) return 'Go2joy';
  if (/^dài hạn$/i.test(n)) return 'Dài hạn';
  return 'Đặt trực tiếp';
}
function laOta(s) { return NGUON_OTA.indexOf(nhomNguon(s.nguon)) >= 0; }
function ngayVN(s) { var p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
function ngayVNGon(s) { var p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; }
function isoNay() { return iso(homNay()); }
function themNgayIso(s, n) { return iso(phut(s) + n * 1440); }
function gonK(v) {
  v = Math.round(v);
  if (v >= 1e6 && v % 1e5 === 0) return Math.floor(v / 1e6) + 'tr' + (v % 1e6 ? v % 1e6 / 1e5 : '');
  return v % 1000 ? tien(v) : (v / 1000).toLocaleString('vi-VN') + 'k';
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function boDau(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); }

/* Tính tiền của một booking trong sổ.
   - Đặt trực tiếp: tiền phòng = Thu + Cọc trên lịch (sửa ở form booking), hoặc "tiền phòng nhập tay" nếu có.
   - OTA: tiền phòng (gross) nhập ở hồ sơ; chưa nhập thì lấy số trên lịch ("Airbnb trả bạn" là tiền đã trừ phí → cộng lại
     phí + thuế). Thực nhận = gross − phí − thuế.
   - Đã huỷ: doanh thu = tiền giữ lại (đã nhận − đã hoàn). */
function tinhSo(s) {
  var ds = thuCua(s.ma), ota = laOta(s), phi = soN(s.phi), thue = soN(s.thue), huy = s.tt === 'Đã huỷ';
  var gross = s.tienTay !== '' && s.tienTay != null ? soN(s.tienTay)
    : nhomNguon(s.nguon) === 'Airbnb' && s.tu !== 'Lark' ? soN(s.tien) + phi + thue : soN(s.tien);
  var daNhan = 0, daHoan = 0, dangVe = 0, ngayVe = '', coc = null, dau = null, thieuCT = false, tk = [], hom = homNayIso();
  ds.forEach(function (t) {
    var v = soN(t.soTien);
    // Sàn đã chi nhưng chưa tới ngày tiền về tài khoản (Airbnb "Arriving by", Agoda value date): chưa tính là đã nhận.
    if (v > 0 && t.tu === 'OTA' && String(t.ngay).slice(0, 10) > hom) { dangVe += v; if (t.ngay > ngayVe) ngayVe = String(t.ngay).slice(0, 10); return; }
    if (v >= 0) daNhan += v; else daHoan -= v;
    if (t.loai === 'Cọc' && !coc) coc = t;
    if (v > 0 && !dau) dau = t;
    if (!String(t.file || '').trim() && t.tu !== 'Lark' && t.tu !== 'OTA') thieuCT = true;
    var x = tkCuaKhoan(t);
    if (x === '—') x = '';
    String(x || '').split(',').forEach(function (y) { y = y.trim(); if (y && tk.indexOf(y) < 0) tk.push(y); });
  });
  var giu = daNhan - daHoan;
  var net = huy ? giu : gross - phi - thue;
  return {
    ds: ds, ota: ota, huy: huy, phi: huy ? 0 : phi, thue: huy ? 0 : thue, gross: huy ? giu : gross, net: net,
    daNhan: giu, daHoan: daHoan, phaiThu: huy ? 0 : net - giu, ngayDat: (coc || dau || {}).ngay || '', coc: coc,
    dangVe: dangVe, ngayVe: ngayVe, duKien: duKienOTA(s, huy, net - giu - dangVe),
    thieuCT: thieuCT, thieuGT: !String(s.fileGT || '').trim() && !String(s.soGT || '').trim(), tk: tk,
  };
}
/* Ngày tiền OTA dự kiến về tài khoản (chủ nhà, 26/12/2026), cho booking sàn chưa chi:
   - Agoda: khoảng 35 ngày sau ngày check-out. Dòng Lark không có ngày ra: lấy ngày vào + 1.
   - Airbnb: chi 1 ngày sau check-in và tiền về tài khoản ngay ngày đó (chủ nhà xác nhận 26/12/2026; "Arriving by" trên trang
     Airbnb chỉ là hạn chậm nhất, không phải ngày tiền về) → check-in + 1.
   Sàn đã chi (khoản "OTA trả" mang ngày về tài khoản) thì xem dangVe / ngayVe trong tinhSo. */
var AGODA_SAU_RA = 35, AIRBNB_SAU_VAO = 1;
function homNayIso() { return DL && DL.bayGio ? iso(homNay()) : new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); }
function duKienOTA(s, huy, conThu) {
  var nhom = nhomNguon(s.nguon);
  if (huy || !(conThu > 0) || (nhom !== 'Agoda' && nhom !== 'Airbnb')) return null;
  var coRa = /^\d{4}-\d{2}-\d{2}/.test(String(s.ra)), coVao = /^\d{4}-\d{2}-\d{2}/.test(String(s.vao));
  if (nhom === 'Airbnb') return coVao ? { ngay: themNgayIso(String(s.vao).slice(0, 10), AIRBNB_SAU_VAO), uoc: false, san: 'Airbnb' } : null;
  var ra = coRa ? String(s.ra).slice(0, 10) : coVao ? themNgayIso(String(s.vao).slice(0, 10), 1) : '';
  return ra ? { ngay: themNgayIso(ra, AGODA_SAU_RA), uoc: !coRa, san: 'Agoda' } : null;
}
function moTaDuKien(x) {
  return x.duKien.san === 'Airbnb' ? 'Airbnb chi tiền ' + AIRBNB_SAU_VAO + ' ngày sau check-in, tiền về tài khoản ngay ngày đó'
    : 'Agoda chuyển tiền khoảng ' + AGODA_SAU_RA + ' ngày sau check-out' + (x.duKien.uoc ? ' (chưa có ngày ra, tính từ ngày vào + 1)' : '');
}
function ttSo(s, x) {
  if (x.huy) return x.daNhan > 0 ? ['huy', 'Huỷ · giữ ' + gonK(x.daNhan)] : ['huy', 'Đã huỷ'];
  if (s.tt === 'Không còn trên lịch') return ['huy', 'Không còn trên lịch'];
  if (x.daNhan <= 0) return ['chua', 'Chưa nhận tiền'];
  if (x.phaiThu > 0) return ['con', 'Còn thu ' + gonK(x.phaiThu)];
  return ['du', 'Đã thu đủ'];
}
function nhanTT(s, x) {
  var t = ttSo(s, x), n = el('span', 'ttSo ' + t[0], t[1]);
  if (x.dangVe > 0 && (t[0] === 'chua' || t[0] === 'con')) {
    n.appendChild(el('small', 'duKien', ' · đang về ' + ngayVNGon(x.ngayVe)));
    n.title = nhomNguon(s.nguon) + ' đã chi ' + tien(x.dangVe) + ', tiền về tài khoản ngày ' + ngayVN(x.ngayVe) + ' (chưa tính vào Đã nhận)';
  } else if (x.duKien && (t[0] === 'chua' || t[0] === 'con')) {
    n.appendChild(el('small', 'duKien', ' · dự kiến ' + ngayVNGon(x.duKien.ngay)));
    n.title = moTaDuKien(x);
  }
  return n;
}

/* Dòng lịch của một booking: theo mã; chưa có mã thì các dòng cùng phòng, cùng ghi chú, nối nhau dưới 1 ngày.
   Dòng Airbnb tự đồng bộ: mỗi dòng là một lượt đặt riêng (đồng bộ đã gộp các đêm của một lượt), không gộp với dòng liền kề —
   chủ nhà, 27/12/2026: 5 lượt Airbnb nối nhau phòng 202 (07–14/12) từng bị gắn chung một mã sổ, mất tên khách. */
function dongCuaMa(ma) { return DL ? DL.dong.filter(function (r) { return ma && docGhi(r.ghiChu).lark === ma; }) : []; }
function dongCuaBooking(r) {
  var ma = docGhi(r.ghiChu).lark;
  if (ma) return dongCuaMa(ma);
  if (String(r.ghiChu).indexOf(GHI_AIRBNB) >= 0) return [r];
  var ds = [r], doi = true;
  while (doi) {
    doi = false;
    DL.dong.forEach(function (x) {
      if (ds.indexOf(x) >= 0 || !x.bd || x.phong !== r.phong || String(x.ghiChu) !== String(r.ghiChu)) return;
      if (ds.some(function (y) {
        var a = phut(x.bd) - phut(y.kt), b = phut(y.bd) - phut(x.kt);
        return (a >= 0 && a < 1440) || (b >= 0 && b < 1440);
      })) { ds.push(x); doi = true; }
    });
  }
  return ds.sort(function (a, b) { return phut(a.bd) - phut(b.bd); });
}
/* Check-in / check-out của khách theo các dòng lịch (giờ kín + chuẩn bị / dọn). */
function gioKhachCua(ds) {
  if (!ds.length) return null;
  var dau = ds[0], cuoi = ds[ds.length - 1];
  return { vao: phut(dau.bd) + chuanBiCua(dau), ra: phut(cuoi.kt) - donCua(cuoi) };
}
function isoGio(m) { return iso(m) + ' ' + gioPhut(m); }
function maCuaKhoi(k) { for (var i = 0; i < k.dong.length; i++) { var m = docGhi(k.dong[i].ghiChu).lark; if (m) return m; } return ''; }

/* Dòng sổ nhập từ Lark / file đối soát OTA (đã có doanh thu, chưa gắn booking nào trên lịch) của chính booking này:
   - cùng mã đặt của sàn (Mã trên lịch = mã trong file Airbnb / Agoda), ngày lệch cũng được;
   - cùng phòng + cùng ngày check-in;
   - cùng phòng + ngày bắt đầu trên lịch + cùng số tiền: khách vào sau 0h (lịch 23:00) thì Lark / sàn ghi ngày hôm trước.
   Không chắc (nhiều dòng khớp) thì thôi. Chủ nhà, 26/12/2026: booking bị double trong sổ vì lệch ngày một hôm. */
function dongSoCuaBooking(r, ds, g) {
  if (!SO_DL || !ds.length || !g) return null;
  var t = docGhi(r.ghiChu), maDat = String(t.ma || '').trim().toUpperCase(), ngay = iso(g.vao), ngayLich = iso(phut(ds[0].bd));
  var tienLich = soN(t.thu) + soN(t.coc), nguonLich = nhomNguon(t.nguon || (loai(r) === 'airbnb' ? 'Airbnb' : ''));
  var goc = SO_DL.so.filter(function (s) {
    if (s.tu !== 'Lark' && s.tu !== 'OTA' || dongCuaMa(s.ma).length) return false;
    var md = String(s.maDat || '').trim().toUpperCase();
    if (maDat && md && md !== maDat) return false;   // khác mã đặt: booking khác
    // dòng file sàn: chỉ booking cùng mã hoặc cùng sàn (khách đặt trực tiếp cùng phòng cùng ngày không lấy nhầm dòng Airbnb)
    return s.tu !== 'OTA' || !!md && md === maDat || nhomNguon(s.nguon) === nguonLich;
  });
  var theoMa = maDat ? goc.filter(function (s) { return String(s.maDat || '').trim().toUpperCase() === maDat; }) : [];
  if (theoMa.length) return theoMa.length === 1 ? theoMa[0] : null;
  var cung = goc.filter(function (s) { return s.phong === r.phong; });
  var dungNgay = cung.filter(function (s) { return String(s.vao).slice(0, 10) === ngay; });
  if (dungNgay.length) return dungNgay.length === 1 ? dungNgay[0] : null;
  if (ngayLich === ngay || !(tienLich > 0)) return null;
  var homTruoc = cung.filter(function (s) {
    return String(s.vao).slice(0, 10) === ngayLich && soN(s.tienTay !== '' && s.tienTay != null ? s.tienTay : s.tien) === tienLich;
  });
  return homTruoc.length === 1 ? homTruoc[0] : null;
}

/* Gắn mã sổ cho booking chưa có mã (booking Airbnb đồng bộ, booking cũ): ghi "Lark: mã" vào ghi chú các dòng của booking.
   Có dòng nhập từ Lark / file đối soát OTA của chính booking này (dongSoCuaBooking) thì dùng luôn dòng đó. */
function ganMa(r, xong) {
  var ds = dongCuaBooking(r), g = gioKhachCua(ds);
  var goc = dongSoCuaBooking(r, ds, g), lark = goc ? [goc] : [];
  var ma = lark.length === 1 ? lark[0].ma : maLarkMoi();
  var t = docGhi(r.ghiChu);
  t.lark = ma;
  var ghi = taoGhi(t);
  if (ghi.length > 500) { bao('Ghi chú booking quá dài, rút gọn bớt rồi mở lại hồ sơ.', 6000); return null; }
  var moi = ds.map(function (x) { var y = {}; for (var k in x) y[k] = x[k]; y.ghiChu = ghi; y.dang = true; return y; });
  DL.dong = DL.dong.filter(function (x) { return ds.indexOf(x) < 0; }).concat(moi);
  if (!soCua(ma)) {
    datSo({ ma: ma, tt: '', phong: r.phong, vao: isoGio(g.vao), ra: isoGio(g.ra), nguon: t.nguon || (loai(r) === 'airbnb' ? 'Airbnb' : ''),
      maDat: t.ma || '', khach: t.khach || '', sdt: t.sdt || '', soKhach: t.soKhach || '', tien: soN(t.thu) + soN(t.coc),
      tienTay: '', phi: '', thue: '', fileGT: '', tu: 'Web' });
  }
  doiDuLieu();
  xepHang(function () {
    return { hanh: 'suaNgay', sua: ds.map(function (x, i) { return { dong: x.dong, chuKy: x.chuKy, luot: luotGui(moi[i]) }; }), them: [] };
  }, function (kq) {
    moi.forEach(function (x, i) { x.dong = kq.sua[i].dong; x.chuKy = kq.sua[i].chuKy; x.dang = false; });
    if (xong) xong(ma);
  });
  if (lark.length === 1) bao('Đã gắn với dòng doanh thu nhập từ ' + (goc.tu === 'OTA' ? 'file ' + nhomNguon(goc.nguon) : 'Lark') + ' ngày ' +
    ngayVN(String(goc.vao).slice(0, 10)) + '.', 5000);
  return { ma: ma, dong: moi };
}

/* ---------------------------------------------------------------- file (ảnh giấy tờ, chứng từ) */
function docFile(s) {
  return String(s || '').split('\n').map(function (d) {
    var i = d.lastIndexOf(' | ');
    if (i < 0) return null;
    var url = d.slice(i + 3).trim();
    return { ten: d.slice(0, i).trim(), url: url, id: (url.match(/\/d\/([\w-]+)/) || [])[1] || '' };
  }).filter(Boolean);
}
function ghiFile(ds) { return ds.map(function (f) { return String(f.ten).replace(/\s*\|\s*/g, ' ') + ' | ' + f.url; }).join('\n'); }
function docBase64(f) {
  return new Promise(function (ok, hong) {
    var rd = new FileReader();
    rd.onload = function () { ok(String(rd.result).split(',')[1] || ''); };
    rd.onerror = function () { hong(new Error('không đọc được file')); };
    rd.readAsDataURL(f);
  });
}
/* Ảnh: thu nhỏ còn cạnh dài 1600px, JPEG — đủ đọc chữ trên CCCD / biên lai mà nhẹ. Máy không đọc được (vd HEIC), đọc quá lâu
   hoặc hết bộ nhớ thì gửi nguyên. */
var TEP_TOI_DA = 15 * 1024 * 1024;
function kieuTep(f) {
  var d = (String(f.name || '').match(/\.(\w+)$/) || [])[1], t = String(f.type || '').toLowerCase();
  d = d ? d.toLowerCase() : '';
  var theo = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf' };
  return t === 'image/jpg' || t === 'image/pjpeg' ? 'image/jpeg' : t === 'application/x-pdf' ? 'application/pdf' : t || theo[d] || 'image/jpeg';
}
function guiNguyen(f) {
  if (f.size > TEP_TOI_DA) return Promise.reject(loiHan('File lớn quá 15 MB.'));
  return docBase64(f).then(function (b) {
    if (!b) throw loiHan('Máy không đọc được file này, chọn lại giúp mình.');
    var k = kieuTep(f);
    return { du: b, mime: k, duoi: (String(f.name || '').match(/\.\w+$/) || [k === 'application/pdf' ? '.pdf' : '.jpg'])[0] };
  }, function () { throw loiHan('Máy không đọc được file này, chọn lại giúp mình.'); });
}
function loiHan(s) { var e = new Error(s); e.han = true; return e; }   // thử lại cũng vậy: báo ngay
function veAnhNho(img, canh, chat) {
  var k = Math.min(1, canh / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  var g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);   // ảnh PNG trong suốt: nền trắng
  g.drawImage(img, 0, 0, c.width, c.height);
  var u = c.toDataURL('image/jpeg', chat);
  c.width = c.height = 0;   // trả bộ nhớ ngay (iPhone giới hạn tổng canvas)
  return u;
}
function nenAnh(f) {
  return new Promise(function (ok, hong) {
    var url = URL.createObjectURL(f), img = new Image(), xong = false;
    function nguyen() { if (xong) return; xong = true; clearTimeout(hen); URL.revokeObjectURL(url); guiNguyen(f).then(ok, hong); }
    var hen = setTimeout(nguyen, 20000);
    img.onload = function () {
      if (xong) return;
      var du = '', nho = '';
      try { du = veAnhNho(img, 1600, 0.8).split(',')[1] || ''; nho = veAnhNho(img, 240, 0.7); } catch (e) { du = ''; }
      if (du.length < 200) return nguyen();
      xong = true; clearTimeout(hen); URL.revokeObjectURL(url);
      ok({ du: du, mime: 'image/jpeg', duoi: '.jpg', nho: nho });
    };
    img.onerror = nguyen;
    img.src = url;
  });
}
/* Tải file ngầm (chủ nhà, 01/01/2027: tải ảnh giấy tờ không lên mà trang vẫn báo đã lưu). Mỗi file là một việc trong TAI, chạy tối
   đa 2 việc một lúc, tự thử lại 3 lần; rời form vẫn tải tiếp. Hỏng hẳn thì thanh đỏ cuối màn hình giữ lại tới khi bấm Thử lại / Bỏ.
   Việc: { tt: 'cho' | 'dang' | 'nghi' (đợi thử lại) | 'loi', lan, lanTai (mã lần tải, máy chủ không tạo file đôi), x (ảnh đã nén),
   kq (đã lên Drive, còn thiếu bước gắn), gan, hop / ds / ve (chỗ đang hiện) }.
   gan: nơi gắn link ngay khi tải xong ({ ma, cot: 'fileGT' | 'fileCT' }, { thuId, ma } hoặc { chiId }). */
var ANH_DANG = 0, CHON_FILE = 0, TAI = [], TAI_MOI = [];
function chonTaiFile(nhom, tenGoc, thang, hop, ds, veLaiFile, gan) {
  /* Ô chọn file phải nằm trong trang: ô rời bị iPhone dọn mất trong lúc đang chụp / chọn ảnh, chọn xong không có gì xảy ra. */
  [].forEach.call(document.querySelectorAll('.chonTepAn'), function (x) { x.remove(); });
  var inp = el('input', 'chonTepAn');
  inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true; inp.tabIndex = -1;
  inp.setAttribute('aria-hidden', 'true');
  hop._cho = hop._cho || []; hop._dang = hop._dang || [];
  inp.addEventListener('change', function () {
    CHON_FILE = Date.now();
    var tep = [].slice.call(inp.files || []), dau = ds.length + hop._cho.length;
    inp.remove();
    tep.forEach(function (f, i) {
      var so = dau + i + 1, k = kieuTep(f), v = { tt: 'cho', lan: 0, f: f, ten: f.name || 'file', nhom: nhom, thang: thang, gan: gan || null,
        tenGui: tenGoc + (so > 1 || tep.length > 1 ? ' (' + so + ')' : ''), hop: hop, ds: ds, ve: veLaiFile,
        lanTai: Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + i };
      if (/^image\/(jpeg|png|webp)$/.test(k)) v.nho = URL.createObjectURL(f);   // hiện ảnh ngay khi chọn
      v.hua = new Promise(function (ok) { v.xongHua = ok; });
      hop._cho.push(v); hop._dang.push(v.hua);
      TAI.push(v);
    });
    veLaiFile();
    chayTai();
  });
  document.body.appendChild(inp);
  CHON_FILE = Date.now();   // quay lại từ màn chọn / chụp ảnh: không tự tải lại cả trang
  inp.click();
}
function demTai() {
  ANH_DANG = TAI.filter(function (v) { return v.tt !== 'loi'; }).length;
  trangThai(!ANH_DANG && !HANG.length && !TAI.length);
  veThanhTai();
}
function chayTai() {
  var dang = TAI.filter(function (v) { return v.tt === 'dang'; }).length;
  TAI.filter(function (v) { return v.tt === 'cho'; }).slice(0, Math.max(0, 2 - dang)).forEach(taiMot);
  demTai();
}
function hanGio(p, ms) {
  return new Promise(function (ok, hong) {
    var h = setTimeout(function () { hong(new Error('mạng chậm quá')); }, ms);
    p.then(function (x) { clearTimeout(h); ok(x); }, function (e) { clearTimeout(h); hong(e); });
  });
}
function taiMot(v) {
  v.tt = 'dang'; v.lan++;
  v.ve();
  (v.x ? Promise.resolve(v.x) : kieuTep(v.f) === 'application/pdf' ? guiNguyen(v.f) : nenAnh(v.f)).then(function (x) {
    v.x = x;
    if (x.nho) { boNho(v); v.nho = x.nho; }
    if (v.kq) return v.kq;
    var m = { hanh: 'taiLen', nhom: v.nhom, thang: v.thang, mime: x.mime, du: x.du, ten: v.tenGui + x.duoi, lanTai: v.lanTai };
    for (var k in v.gan || {}) if (v.gan[k]) m[k] = v.gan[k];
    return hanGio(goiApi(m), 90000);
  }).then(function (kq) {
    v.kq = kq;
    if (kq.so || kq.thu || !v.gan || !(v.gan.ma || v.gan.thuId)) return kq;
    var g = { hanh: 'ganTep', id: kq.id };   // đã lên Drive nhưng chưa gắn được vào sổ (Sheet bận): gắn lại
    for (var k in v.gan) if (v.gan[k]) g[k] = v.gan[k];
    return hanGio(goiApi(g), 60000).then(function (q) { kq.so = q.so; kq.thu = q.thu; return kq; });
  }).then(function (kq) {
    if (v.x && v.x.nho) ANH_NHO[kq.id] = v.x.nho;
    if (!v.ds.some(function (f) { return f.id === kq.id; })) v.ds.push({ ten: kq.ten, url: kq.url, id: kq.id });
    if (v.gan && v.gan.cot) TAI_MOI.push({ ma: v.gan.ma, cot: v.gan.cot, id: kq.id, dong: ghiFile([{ ten: kq.ten, url: kq.url }]) });
    if (kq.so) datSo(kq.so);
    if (kq.thu) datThu(kq.thu);
    if (kq.chi) datChi(kq.chi);
    thoiTai(v);
  }, function (e) {
    if (TAI.indexOf(v) < 0) return;
    v.loi = String(e.message || 'lỗi không rõ').replace(/\.?$/, '.');
    if (e.han || /Chỉ nhận ảnh|File trống|File lớn|Mã khoá|chỉ gắn được|Không tìm thấy/i.test(v.loi) || v.lan >= 3 || !KHOA) {
      v.tt = 'loi';
      ketThucHua(v);
    } else {
      v.tt = 'nghi';
      setTimeout(function () { if (v.tt === 'nghi') { v.tt = 'cho'; chayTai(); } }, v.lan * 2500);
    }
    v.ve();
  }).then(chayTai);
}
function boNho(v) { if (v.nho && v.nho.indexOf('blob:') === 0) URL.revokeObjectURL(v.nho); v.nho = ''; }
function ketThucHua(v) {
  var i = (v.hop._dang || []).indexOf(v.hua);
  if (i >= 0) v.hop._dang.splice(i, 1);
  v.xongHua();
}
/* Việc đã xong / đã bỏ: rời khỏi danh sách và khỏi ô đang hiện. */
function thoiTai(v) {
  var i = TAI.indexOf(v), j = (v.hop._cho || []).indexOf(v);
  if (i >= 0) TAI.splice(i, 1);
  if (j >= 0) v.hop._cho.splice(j, 1);
  boNho(v);
  ketThucHua(v);
  v.ve();
}
function thuLaiTai(ds) {
  ds.forEach(function (v) {
    if (v.tt !== 'loi') return;
    v.tt = 'cho'; v.lan = 0; v.loi = '';
    v.hua = new Promise(function (ok) { v.xongHua = ok; });
    (v.hop._dang = v.hop._dang || []).push(v.hua);
    v.ve();
  });
  chayTai();
}
function boTai(ds) { ds.slice().forEach(thoiTai); demTai(); }
/* Thanh đỏ: ảnh chưa lên được, còn nguyên tới khi bấm Thử lại hoặc Bỏ (kể cả khi đã rời form). */
function veThanhTai() {
  var t = byId('thanhTai'), hong = TAI.filter(function (v) { return v.tt === 'loi'; });
  if (!hong.length) { if (t) t.hidden = true; return; }
  if (!t) { t = el('div'); t.id = 'thanhTai'; t.setAttribute('role', 'alert'); document.body.appendChild(t); }
  t.textContent = '';
  t.hidden = false;
  t.appendChild(el('span', null, '⚠ ' + hong.length + ' ảnh chưa tải lên được: ' + hong[0].loi));
  t.appendChild(nut('↻ Thử lại', 'nutNho', function () { thuLaiTai(hong); }));
  t.appendChild(nut('Bỏ', 'nutNho', function () { boTai(hong); }));
}
window.addEventListener('online', function () { thuLaiTai(TAI.filter(function (v) { return v.tt === 'loi'; })); });
/* Mở lại hồ sơ khi ảnh của nó còn đang tải / lỗi: hiện tiếp trong form mới. */
function nhanLaiTai(hop, ds, ve, ma, cot) {
  hop._cho = []; hop._dang = [];
  TAI.forEach(function (v) {
    if (!v.gan || v.gan.ma !== ma || v.gan.cot !== cot) return;
    v.hop = hop; v.ds = ds; v.ve = ve;
    hop._cho.push(v);
    if (v.tt !== 'loi') hop._dang.push(v.hua);
  });
}
/* Khoản tiền / chi phí mới vừa có mã thật: ảnh còn lỗi của form đó, lúc thử lại sẽ gắn vào đúng khoản. */
function ganSauTai(hop, gan) { TAI.forEach(function (v) { if (v.hop === hop && !v.gan) v.gan = gan; }); }
/* Trả lời của lần lưu hồ sơ có thể về sau khi ảnh tải ngầm đã gắn: giữ các ảnh vừa gắn mà bản trả lời chưa có. */
function ghepTepMoi(so, bo) {
  TAI_MOI.forEach(function (t) {
    if (t.ma !== so.ma || (bo || []).indexOf(t.id) >= 0 || String(so[t.cot] || '').indexOf(t.id) >= 0) return;
    so[t.cot] = (String(so[t.cot] || '').trim() ? String(so[t.cot]).trim() + '\n' : '') + t.dong;
  });
  return so;
}
/* Đợi các file đang tải trong những hộp này xong (lỗi cũng tính là xong). */
function choTaiXong(hops) {
  var ds = [];
  hops.forEach(function (h) { if (h && h._dang) ds = ds.concat(h._dang); });
  return Promise.all(ds);
}
function dangTaiTrong(hops) { return hops.some(function (h) { return h && h._dang && h._dang.length; }); }
/* Ô ảnh: bấm để xem ngay trên trang. ds = file đã lưu; hop._cho = file đang tải / lỗi. boFile(i) = bỏ file thứ i (null: chỉ xem). */
function veDsFile(hop, ds, boFile) {
  hop.textContent = '';
  ds.forEach(function (f, i) {
    var o = el('div', 'oFile'), x = el('button', 'xem', /\.pdf$/i.test(f.ten) ? '📄' : '🖼');
    x.type = 'button'; x.title = f.ten;
    x.setAttribute('aria-label', 'Xem ' + f.ten);
    anhNho(f.id, x);
    x.addEventListener('click', function () { xemFile(ds, i); });
    o.appendChild(x);
    o.appendChild(el('span', 'tenF', f.ten));
    if (boFile) {
      var b = nut('×', 'bo', function () { boFile(i); });
      b.setAttribute('aria-label', 'Bỏ file ' + f.ten);
      o.appendChild(b);
    }
    hop.appendChild(o);
  });
  (hop._cho || []).forEach(function (c) {
    var hong = c.tt === 'loi', o = el('div', 'oFile ' + (hong ? 'loi' : 'dangTai')), x = el('button', 'xem', hong ? '↻' : '⏳');
    x.type = 'button'; x.disabled = !hong;
    if (hong) { x.title = 'Thử lại'; x.setAttribute('aria-label', 'Thử tải lại ' + c.ten); x.addEventListener('click', function () { thuLaiTai([c]); }); }
    if (c.nho) { x.style.backgroundImage = 'url("' + c.nho + '")'; if (!hong) x.textContent = ''; }
    o.appendChild(x);
    o.appendChild(el('span', 'tenF', hong ? '✗ ' + c.loi + ' Bấm ảnh để thử lại.' : c.lan > 1 ? '⏳ Thử lại lần ' + c.lan + '…' : '⏳ Đang tải…'));
    if (hong) {
      var b = nut('×', 'bo', function () { boTai([c]); });
      b.setAttribute('aria-label', 'Bỏ ảnh ' + c.ten);
      o.appendChild(b);
    }
    hop.appendChild(o);
  });
}
/* Ảnh thu nhỏ: gom các ô cần ảnh trong một lượt rồi hỏi máy chủ một lần (máy chủ nhớ 6 tiếng, trang nhớ trong phiên). */
var ANH_NHO = {}, ANH_LON = {}, CHO_NHO = {}, HEN_NHO = 0;
function datNen(nutXem, url) { nutXem.style.backgroundImage = 'url("' + url + '")'; nutXem.textContent = ''; }
function anhNho(id, nutXem) {
  if (!id) return;
  if (ANH_NHO[id]) return datNen(nutXem, ANH_NHO[id]);
  (CHO_NHO[id] = CHO_NHO[id] || []).push(nutXem);
  if (!HEN_NHO) HEN_NHO = setTimeout(taiAnhNho, 40);
}
function taiAnhNho() {
  HEN_NHO = 0;
  var cho = CHO_NHO, ids = Object.keys(cho);
  CHO_NHO = {};
  for (var i = 0; i < ids.length; i += 40) (function (lo) {
    goiApi({ hanh: 'xemTep', co: 'nho', ids: lo }).then(function (kq) {
      lo.forEach(function (id) {
        var x = kq && kq.tep && kq.tep[id];
        if (x && x.du) ANH_NHO[id] = 'data:' + x.mime + ';base64,' + x.du;
        if (ANH_NHO[id]) cho[id].forEach(function (n) { if (n.isConnected) datNen(n, ANH_NHO[id]); });
      });
    }, function () {});
  })(ids.slice(i, i + 40));
}
/* Xem file ngay trên trang: ảnh to (bấm để phóng / thu), PDF; ‹ › chuyển file; vẫn có link mở trên Drive. */
function xemFile(ds, i) {
  var cu = document.querySelector('.xemTep');
  if (cu) cu.remove();
  var v = el('div', 'xemTep'), dau = el('div', 'dauX'), than = el('div', 'thanX'), ten = el('b');
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Xem file');
  var moPdf = el('a', null, 'Mở PDF ↗'), moDrive = el('a', null, 'Drive ↗');
  moPdf.target = moDrive.target = '_blank'; moPdf.rel = moDrive.rel = 'noopener';
  dau.appendChild(ten); dau.appendChild(moPdf); dau.appendChild(moDrive);
  var dong = nut('✕ Đóng', null, tat);
  dau.appendChild(dong);
  v.appendChild(dau); v.appendChild(than);
  var truoc = nut('‹', 'chuyen', function () { hien(i - 1); }), sau = nut('›', 'chuyen', function () { hien(i + 1); });
  truoc.style.left = '6px'; sau.style.right = '6px';
  truoc.setAttribute('aria-label', 'File trước'); sau.setAttribute('aria-label', 'File sau');
  if (ds.length > 1) { v.appendChild(truoc); v.appendChild(sau); }
  document.body.appendChild(v);
  dong.focus();
  function phim(e) {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); tat(); }
    else if (e.key === 'ArrowLeft') hien(i - 1);
    else if (e.key === 'ArrowRight') hien(i + 1);
  }
  document.addEventListener('keydown', phim, true);
  function tat() { v.remove(); document.removeEventListener('keydown', phim, true); }
  var lan = 0;
  function hien(j) {
    if (j < 0 || j >= ds.length) return;
    i = j;
    var f = ds[i], lanNay = ++lan;
    ten.textContent = (ds.length > 1 ? (i + 1) + '/' + ds.length + ' · ' : '') + f.ten;
    moDrive.href = f.url;
    moPdf.hidden = true;
    truoc.disabled = i === 0; sau.disabled = i === ds.length - 1;
    than.textContent = ''; than.classList.remove('to');
    if (ANH_NHO[f.id]) { var t = el('img'); t.src = ANH_NHO[f.id]; t.alt = ''; t.style.filter = 'blur(3px)'; than.appendChild(t); }
    else than.appendChild(el('p', null, 'Đang mở…'));
    (ANH_LON[f.id] ? Promise.resolve(ANH_LON[f.id]) : goiApi({ hanh: 'xemTep', co: 'lon', ids: [f.id] }).then(function (kq) {
      var x = kq && kq.tep && kq.tep[f.id];
      if (!x) throw new Error('Không mở được file này (có thể đã bị xoá khỏi Drive). Thử bấm "Drive ↗".');
      if (!x.lon) {
        var bin = atob(x.du), u = new Uint8Array(bin.length);
        for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
        x.blob = URL.createObjectURL(new Blob([u], { type: x.mime }));
        delete x.du;
      }
      ANH_LON[f.id] = x;
      return x;
    })).then(function (x) {
      if (lanNay !== lan || !v.isConnected) return;
      than.textContent = '';
      if (x.lon) { than.appendChild(el('p', null, 'File lớn, bấm "Drive ↗" để xem.')); return; }
      if (/pdf/.test(x.mime)) {
        moPdf.href = x.blob; moPdf.hidden = false;
        var fr = el('iframe'); fr.src = x.blob; fr.title = f.ten;
        than.appendChild(fr);
        return;
      }
      var img = el('img'); img.src = x.blob; img.alt = f.ten;
      img.addEventListener('click', function () { than.classList.toggle('to'); });
      than.appendChild(img);
    }, function (e) {
      if (lanNay !== lan) return;
      than.textContent = '';
      than.appendChild(el('p', null, e.message));
    });
  }
  hien(i);
}
function boTepDrive(ids) {
  TAI_MOI = TAI_MOI.filter(function (t) { return ids.indexOf(t.id) < 0; });   // file đã bỏ: đừng ghép lại vào hồ sơ
  ids.forEach(function (id) { if (id) goiApi({ hanh: 'xoaTep', id: id }).catch(function () {}); });
}
function tenGonKhach(s) { return String(s.hoTen || s.khach || s.sdt || 'Khách').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 40).trim(); }

/* ---------------------------------------------------------------- hồ sơ booking */
function quayLaiTuSo() {
  if (NGAY_MO && CHON !== 'tien') moNgay(NGAY_MO.p, NGAY_MO.ngay); else dongPhu();
}
function moHoSo(o) {
  var box = byId('ngang');
  box.textContent = '';
  box.style.setProperty('--mp', '#111111');
  box.appendChild(el('p', 'nhoNhe', 'Đang mở sổ…'));
  byId('phu').hidden = false;
  taiSo(false).then(function () {
    var r = o.r, ma = o.ma || (r ? docGhi(r.ghiChu).lark : '');
    if (!ma && r) {
      var g = ganMa(r, function () { var n = byId('ngang').querySelector('.ghiGanMa'); if (n) n.remove(); });
      if (!g) return quayLaiTuSo();
      ma = g.ma;
    }
    veHoSo(ma);
  }, function (e) {
    box.textContent = '';
    box.appendChild(el('p', 'loiForm', 'Chưa mở được sổ: ' + e.message));
    box.appendChild(nut('← Quay lại', 'nutNho', quayLaiTuSo));
  });
}

function timLark(ma, hop, nutTim) {
  nutTim.disabled = true;
  hop.textContent = '';
  hop.appendChild(el('p', 'nhoNhe', '⏳ Đang tìm bên Lark…'));
  goiApi({ hanh: 'larkTim', ma: ma }).then(function (kq) {
    nutTim.disabled = false;
    veDongLark(ma, hop, kq.dong || []);
  }, function (e) {
    nutTim.disabled = false;
    hop.textContent = '';
    hop.appendChild(el('p', 'loiForm', e.message));
  });
}
function veDongLark(ma, hop, ds) {
  hop.textContent = '';
  if (!ds.length) { hop.appendChild(el('p', 'nhoNhe', 'Bên Lark không có dòng nào cùng phòng quanh ngày check-in (± 1 ngày).')); return; }
  var soTay = ds.filter(function (d) { return d.ai === 'tay'; }).length, coWeb = ds.some(function (d) { return d.ai === 'web'; });
  hop.appendChild(el('p', 'nhoNhe', ds.length + ' dòng cùng phòng quanh ngày check-in' +
    (soTay && coWeb ? '. Có cả dòng web tự ghi và dòng nhập tay: nếu cùng một booking thì xoá dòng nhập tay.' : '.')));
  ds.forEach(function (d) {
    var r = el('div', 'dongLark' + (d.ai === 'tay' ? ' tay' : ''));
    r.appendChild(el('span', 'nhanLark', d.ai === 'web' ? 'Web ghi' : d.ai === 'webKhac' ? 'Web ghi · booking khác' : d.cho ? '⏳ Chờ xoá' : 'Nhập tay'));
    r.appendChild(el('span', null, [ngayVN(d.ngay), tien(d.tien || 0), d.nguon, d.chuThich, d.gan ? 'đang là dòng gốc của booking' : '',
      d.cho ? 'Lark hết lượt: web tự xoá khi Lark có lượt lại' : ''].filter(Boolean).join(' · ')));
    if (d.ai === 'tay' && !d.cho) r.appendChild(nut('🗑 Xoá bên Lark', 'nutNho', function () { xoaDongLark(ma, d, ds, hop, coWeb); }));
    hop.appendChild(r);
  });
}
function xoaDongLark(ma, d, ds, hop, coWeb) {
  var s = soCua(ma), coMa = dongCuaMa(ma).length && !/^(Airbnb|Agoda)$/.test(nhomNguon(s && s.nguon));
  var them = s && s.tu === 'Lark' && d.gan ? '\nDòng sổ web này nhập từ chính dòng Lark đó: xoá xong bỏ luôn khỏi sổ web.' :
    coWeb ? '' : d.gan && coMa ? '\nBooking chưa có dòng web: xoá xong web tự ghi dòng của web thay vào.' :
    '\nBooking này chưa có dòng web: xoá xong bên Lark không còn doanh thu của booking.';
  if (!confirm('Xoá dòng nhập tay bên Lark?\n' + [ngayVN(d.ngay), tien(d.tien || 0), d.chuThich].filter(Boolean).join(' · ') + them +
    '\nDòng bị xoá hẳn khỏi bảng Lark (Lark đang hết lượt API thì web ghi nhớ, tự xoá khi Lark có lượt lại).')) return;
  goiApi({ hanh: 'larkXoa', ma: ma, id: d.id }).then(function (kq) {
    if (kq.choXoa) d.cho = true;
    veDongLark(ma, hop, kq.choXoa ? ds : ds.filter(function (x) { return x.id !== d.id; }));
    baoXoaLark(kq);
    if ((kq.boSo || []).indexOf(ma) >= 0) taiSo(true).then(quayLaiTuSo, function () {});
  }, function (e) { bao('Chưa xoá được: ' + e.message, 8000); });
}
// Xoá một dòng sổ nhập từ Lark (mã L…): máy chủ xoá luôn dòng gốc bên Lark (Lark hết lượt thì vào hàng chờ); dòng bên Lark
// đã bị xoá trong app Lark thì chỉ bỏ khỏi sổ. Dòng bỏ ra được chép vào tab ẩn "Đã xoá khỏi sổ".
function xoaDongSoLark(ma) {
  var s = soCua(ma);
  if (!s) return;
  var x = tinhSo(s), n = x.ds.length, coFile = String(s.fileGT || '').trim() || String(s.fileCT || '').trim();
  if (!confirm('Xoá dòng này khỏi sổ web và xoá luôn dòng bên Lark?\n' + [ngayVN(s.vao), soPhong(s.phong), tien(x.gross), s.khach].filter(Boolean).join(' · ') +
    (n ? '\nKèm ' + n + ' khoản tiền của dòng này.' : '') + (coFile ? '\nẢnh / file đã gắn vẫn nằm trên Drive (xem ở "🗂 Ảnh chưa gắn").' : '') +
    '\nLark đang hết lượt API thì web ghi nhớ, tự xoá bên Lark khi Lark có lượt lại.')) return;
  bao('⏳ Đang xoá…', 20000);
  goiApi({ hanh: 'soXoaLark', ma: ma }).then(function (kq) {
    if (!kq.conBenLark) kq.choXoa = false;
    baoXoaLark(kq);
    taiSo(true).then(function () { if (CHON === 'tien') ve(); quayLaiTuSo(); }, function () {});
  }, function (e) { bao('Chưa xoá được: ' + e.message, 9000); });
}
// Báo kết quả xoá dòng nhập tay bên Lark (hồ sơ booking và bảng theo tháng dùng chung).
function baoXoaLark(kq) {
  if (DL && 'cho' in kq) { DL.larkCho = kq.cho || null; luuDem(); veCanhBaoLark(); }
  var them = [];
  if ((kq.boSo || []).length) them.push('đã bỏ ' + kq.boSo.length + ' dòng tương ứng khỏi sổ web');
  if ((kq.giu || []).length) them.push('dòng sổ web ' + kq.giu.join(', ') + ' có thêm tiền / giấy tờ nhập trên web nên vẫn giữ, mở hồ sơ để kiểm tra');
  if ((kq.ganLai || []).length) them.push('web sẽ tự ghi dòng của booking thay vào');
  if ((kq.boSo || []).length || (kq.ganLai || []).length) taiSo(true).catch(function () {});
  bao(('conBenLark' in kq && !kq.conBenLark ? '✓ Đã bỏ khỏi sổ web (dòng bên Lark đã không còn)' :
    kq.choXoa ? '⏳ Lark đang hết lượt API: web đã ghi nhớ, tự xoá dòng này khi Lark có lượt lại (đầu tháng sau)' :
    '✓ Đã xoá dòng nhập tay bên Lark') + (them.length ? '. ' + them.join('; ') : '') + (kq.lark && !kq.choXoa ? '. ' + kq.lark : ''), 9000);
}

/* ---- dòng nhập tay bên Lark theo tháng (chủ nhà, 26/12/2026: xoá nhanh dòng tự nhập bị trùng / của booking đã huỷ).
   Mở / đổi tháng tốn 1 lượt gọi API Lark (lệnh tìm vẫn chạy khi Lark hết lượt ghi). Lark hết lượt thì lệnh xoá vào hàng chờ,
   web tự xoá khi Lark có lượt lại; sổ web chỉnh ngay. */
var HANG_XOA_LARK = Promise.resolve();
function thangCong(thang, n) {
  var y = +thang.slice(0, 4), m = +thang.slice(5, 7) - 1 + n;
  y += Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return y + '-' + ('0' + (m + 1)).slice(-2);
}
function cachNgay(a, b) {
  return Math.round((Date.parse(String(a).slice(0, 10) + 'T00:00:00Z') - Date.parse(String(b).slice(0, 10) + 'T00:00:00Z')) / 864e5);
}
function phong3(p) { return (String(p || '').match(/\d{3}/) || [''])[0]; }
function moLarkTay(thang) {
  thang = /^\d{4}-\d{2}$/.test(thang || '') ? thang : iso(homNay()).slice(0, 7);
  var box = byId('ngang');
  box.textContent = '';
  box.dataset.hoSo = '';
  box.style.setProperty('--mp', '#111111');
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Quay lại', 'nutNho', dongPhu));
  box.appendChild(dau);
  box.appendChild(el('h3', null, '🧹 Dòng nhập tay bên Lark'));
  var hangT = el('div', 'nutDt');
  hangT.appendChild(nut('‹ Tháng trước', 'nutNho', function () { moLarkTay(thangCong(thang, -1)); }));
  hangT.appendChild(el('b', null, 'Tháng ' + thang.slice(5) + '/' + thang.slice(0, 4)));
  hangT.appendChild(nut('Tháng sau ›', 'nutNho', function () { moLarkTay(thangCong(thang, 1)); }));
  box.appendChild(hangT);
  var than = el('div');
  box.appendChild(than);
  than.appendChild(el('p', 'nhoNhe', '⏳ Đang đọc bảng DOANH THU bên Lark…'));
  byId('phu').hidden = false;
  Promise.all([goiApi({ hanh: 'larkThang', thang: thang }), taiSo(false)]).then(function (r) {
    if (DL && 'cho' in r[0]) { DL.larkCho = r[0].cho || null; luuDem(); veCanhBaoLark(); }
    veLarkTay(than, thang, r[0].dong || []);
  }, function (e) {
    than.textContent = '';
    than.appendChild(el('p', 'loiForm', 'Chưa đọc được bảng Lark: ' + e.message));
  });
}
// So tên khách trong hai đoạn chữ (chú thích Lark / tên trên lịch): bỏ dấu, bỏ số phòng đầu dòng, phần trong ngoặc và từ thường gặp.
var TU_KHONG_PHAI_TEN = ['phong', 'combo', 'qua', 'dem', 'tieng', 'thu', 'coc', 'check', 'in', 'out', 'ins', 'khach', 'dat', 'truc', 'tiep',
  'sau', 'truoc', 'gio', 'va', 'den', 'tu', 'hom', 'con', 'lai', 'tre', 'som', 'phu', 'airbnb', 'agoda', 'zalo', 'instagram', 'booking',
  'tra', 'nhan', 'ngay', 'chung', 'voi', 'da', 'hoan', 'huy', 'nham', 'tam', 'ghi', 'vao', 'phi', 'hoa', 'hong', 'tien', 'ck', 'tm', 'cash', 'nhap'];
function tuTenKhach(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
    .replace(/\([^)]*\)/g, ' ').replace(/^\s*\d{3}\s*-\s*/, '').split(/[^a-z]+/)
    .filter(function (w) { return w.length >= 2 && TU_KHONG_PHAI_TEN.indexOf(w) < 0; });
}
function cungKhach(a, b) {
  var x = tuTenKhach(a), y = tuTenKhach(b);
  if (!x.length || !y.length) return false;
  var ngan = x.length <= y.length ? x : y, dai = ngan === x ? y : x;
  var chung = ngan.filter(function (w) { return dai.indexOf(w) >= 0; });
  return chung.length >= Math.min(2, ngan.length) && chung.some(function (w) { return w.length >= 3; });
}
// Hai dòng (cùng phòng, gần ngày) là một booking? Khớp tên khách; không đọc được tên thì cùng ngày + cùng số tiền.
function cungBooking(a, b, cungNgay) {
  if (cungKhach(a.chuThich, b.chuThich) || b.khach && cungKhach(a.chuThich, b.khach)) return true;
  var coTen = tuTenKhach(a.chuThich).length && (tuTenKhach(b.chuThich).length || tuTenKhach(b.khach).length);
  return cungNgay && !coTen && Math.round(a.tien || 0) === Math.round(b.tien || 0);
}
// Gợi ý cho một dòng nhập tay: nghi (tô vàng) = trùng dòng web ghi / dòng nhập tay khác cho cùng khách, booking trên web đã huỷ.
function xetDongLark(d, ds) {
  var p = phong3(d.phong), so = (SO_DL && SO_DL.so) || [], g = { nghi: [], thuong: [] };
  var khach = function (s) { return [s.khach || s.sdt || '', s.nguon || ''].filter(Boolean).join(' · '); };
  var huy = function (s) { return s.tt === 'Đã huỷ' || s.tt === 'Không còn trên lịch'; };
  g.soL = so.filter(function (s) { return s.lark === d.id && s.tu === 'Lark'; })[0] || null;
  g.goc = so.filter(function (s) { return s.lark === d.id && s.tu !== 'Lark'; })[0] || null;
  if (/^\s*nháp/i.test(String(d.chuThich || '').normalize('NFC'))) g.thuong.push('Dòng nháp (chú thích bắt đầu bằng "Nháp"): không tính vào sổ web');
  if (!p) { g.thuong.push('Dòng không ghi số phòng: không đối chiếu được với lịch'); return g; }
  ds.forEach(function (x) {
    if (x.id === d.id || phong3(x.phong) !== p) return;
    var lech = Math.abs(cachNgay(x.ngay, d.ngay));
    if (lech > 1) return;
    var s = x.ai === 'web' ? soCua(x.webMa) : null, y = { chuThich: x.chuThich, tien: x.tien, khach: s ? s.khach : '' };
    if (cungBooking(d, y, lech === 0)) {
      g.nghi.push((x.ai === 'web' ? 'Trùng? Web đã tự ghi cho cùng khách: ' : 'Trùng? Dòng nhập tay khác cùng khách: ') + ngayVNGon(x.ngay) + ' · ' +
        tien(x.tien || 0) + ' · ' + (s ? khach(s) : String(x.chuThich || '').slice(0, 50)));
    } else if (lech === 0) {
      g.thuong.push('Cùng ngày có ' + (x.ai === 'web' ? 'dòng web ghi' : 'dòng nhập tay') + ' cho khách khác: ' + tien(x.tien || 0) + ' · ' +
        (s ? khach(s) : String(x.chuThich || '').slice(0, 40)));
    }
  });
  var bk = so.filter(function (s) { return s.tu !== 'Lark' && phong3(s.phong) === p && Math.abs(cachNgay(s.vao, d.ngay)) <= 1; });
  var theoTen = bk.filter(function (s) { return cungKhach(d.chuThich, s.khach); });
  var xet = theoTen.length ? theoTen : bk.filter(function (s) { return cachNgay(s.vao, d.ngay) === 0; });
  if (xet.length && xet.every(huy)) xet.forEach(function (s) {
    g.nghi.push('Booking trên web ' + (s.tt === 'Đã huỷ' ? 'đã huỷ' : 'không còn trên lịch') + ': ' + ngayVNGon(s.vao) + ' · ' + khach(s));
  });
  else if (theoTen.length) theoTen.filter(function (s) { return !huy(s) && s !== g.goc; }).slice(0, 2).forEach(function (s) {
    g.thuong.push('Khớp booking trên lịch: ' + ngayVNGon(s.vao) + ' · ' + khach(s));
  });
  else if (!bk.length) g.thuong.push('Không thấy booking cùng phòng ± 1 ngày trên lịch web');
  if (g.soL) g.thuong.push('Đã nhập vào sổ web (dòng ' + g.soL.ma + '): xoá thì bỏ luôn khỏi sổ web');
  if (g.goc) g.thuong.push('Booking ' + khach(g.goc) + ' đang lấy dòng này làm doanh thu (web chưa tự ghi dòng riêng): xoá thì web tự ghi dòng của web');
  return g;
}
function veLarkTay(than, thang, ds) {
  than.textContent = '';
  var tay = ds.filter(function (d) { return d.ai === 'tay'; });
  if (!tay.length) {
    than.appendChild(el('p', null, ds.length ? '✓ Tháng này bên Lark chỉ có ' + ds.length + ' dòng web tự ghi, không có dòng nhập tay.' : 'Tháng này bên Lark chưa có dòng nào.'));
    return;
  }
  var xet = tay.map(function (d) { return { d: d, g: xetDongLark(d, ds) }; });
  var soNghi = xet.filter(function (x) { return x.g.nghi.length; }).length;
  than.appendChild(el('p', 'nhoNhe', ds.length + ' dòng bên Lark (theo ngày check-in): ' + (ds.length - tay.length) + ' dòng web tự ghi, ' + tay.length +
    ' dòng nhập tay' + (soNghi ? ', trong đó ' + soNghi + ' dòng nghi trùng / của booking đã huỷ (tô vàng)' : '') +
    '. Web gợi ý theo phòng, ngày (± 1) và tên khách trong chú thích: kiểm tra kỹ trước khi xoá, dòng bị xoá mất hẳn khỏi bảng Lark. Dòng web tự ghi không xoá ở đây.'));
  if (DL && DL.larkCho && /hết lượt/.test(DL.larkCho.loi || '')) than.appendChild(el('p', 'canhBao',
    'Lark đang hết lượt API tháng này (chỉ còn đọc được): bấm xoá thì web ghi nhớ và tự xoá khi Lark có lượt lại (đầu tháng sau), sổ web chỉnh ngay. ' +
    'Muốn mất khỏi Lark ngay thì xoá thẳng trong app Lark (thao tác tay không tốn lượt API).'));
  var chiNghi = soNghi > 0 && soNghi < tay.length, hopDs = el('div'), nutLoc = null;
  if (chiNghi) { nutLoc = nut('', 'nutNho', function () { chiNghi = !chiNghi; veDs(); }); than.appendChild(nutLoc); }
  than.appendChild(hopDs);
  function veDs() {
    if (nutLoc) nutLoc.textContent = chiNghi ? 'Hiện cả ' + tay.length + ' dòng nhập tay' : 'Chỉ hiện ' + soNghi + ' dòng nghi trùng / huỷ';
    hopDs.textContent = '';
    xet.filter(function (x) { return !chiNghi || x.g.nghi.length; }).forEach(function (x) { hopDs.appendChild(dongLarkTay(x, thang)); });
  }
  veDs();
}
function dongLarkTay(x, thang) {
  var d = x.d, g = x.g, r = el('div', 'dongLark tay' + (g.nghi.length ? ' nghi' : '') + (d.cho ? ' cho' : '') + (d.daXoa ? ' daXoa' : ''));
  var trai = el('div', 'noiDung');
  trai.appendChild(el('b', null, [ngayVN(d.ngay), phong3(d.phong) ? 'phòng ' + phong3(d.phong) : '', tien(d.tien || 0), d.nguon].filter(Boolean).join(' · ')));
  if (d.chuThich) trai.appendChild(el('small', null, d.chuThich));
  g.nghi.forEach(function (t) { trai.appendChild(el('small', 'nghiLark', '⚠ ' + t)); });
  g.thuong.forEach(function (t) { trai.appendChild(el('small', null, t)); });
  r.appendChild(trai);
  var phai = el('div', 'nutDt');
  r.appendChild(phai);
  veNutLarkTay(d, g, thang, phai, r);
  return r;
}
function veNutLarkTay(d, g, thang, phai, r) {
  phai.textContent = '';
  r.classList.toggle('cho', !!d.cho);
  r.classList.toggle('daXoa', !!d.daXoa);
  if (d.daXoa) { phai.appendChild(el('small', null, '✓ Đã xoá bên Lark')); return; }
  if (d.cho) {
    phai.appendChild(el('span', 'nhanLark', '⏳ Chờ xoá (Lark hết lượt)'));
    phai.appendChild(nut('↩ Bỏ chờ xoá', 'nutNho', function () {
      phai.textContent = '';
      phai.appendChild(el('small', null, '⏳ Đang bỏ…'));
      goiApi({ hanh: 'larkBoXoa', id: d.id }).then(function (kq) {
        d.cho = false;
        if (DL && 'cho' in kq) { DL.larkCho = kq.cho || null; luuDem(); veCanhBaoLark(); }
        veNutLarkTay(d, g, thang, phai, r);
        bao('Đã bỏ chờ xoá. Dòng sổ web đã bỏ theo (nếu có) sẽ quay lại khi bấm "Nhập từ Lark" trong ⚙ Cài đặt.', 8000);
      }, function (e) { veNutLarkTay(d, g, thang, phai, r); bao('Chưa bỏ được: ' + e.message, 8000); });
    }));
    return;
  }
  phai.appendChild(nut('🗑 Xoá bên Lark', 'nutNho', function () {
    var them = [];
    if (g.soL) them.push('Dòng này đã nhập vào sổ web: bỏ luôn khỏi sổ web (chép lại ở tab ẩn "Đã xoá khỏi sổ" trong Sheet).');
    if (g.goc) them.push('Booking ' + (g.goc.khach || g.goc.ma) + ' đang lấy dòng này làm doanh thu: xoá xong web tự ghi dòng của web thay vào.');
    if (!confirm('Xoá dòng nhập tay bên Lark?\n' + [ngayVN(d.ngay), phong3(d.phong), tien(d.tien || 0), d.chuThich].filter(Boolean).join(' · ') +
      (them.length ? '\n' + them.join('\n') : '') + '\nDòng bị xoá hẳn khỏi bảng Lark (Lark đang hết lượt API thì web ghi nhớ, tự xoá khi Lark có lượt lại).')) return;
    phai.textContent = '';
    phai.appendChild(el('small', null, '⏳ Đang xoá…'));
    HANG_XOA_LARK = HANG_XOA_LARK.then(function () {
      return goiApi({ hanh: 'larkXoaDong', id: d.id, thang: thang }).then(function (kq) {
        if (kq.choXoa) d.cho = true; else d.daXoa = true;
        veNutLarkTay(d, g, thang, phai, r);
        baoXoaLark(kq);
      }, function (e) { veNutLarkTay(d, g, thang, phai, r); bao('Chưa xoá được: ' + e.message, 8000); });
    });
  }));
}

function veHoSo(ma, nhap) {
  var s = soCua(ma), box = byId('ngang');
  box.textContent = '';
  box.dataset.hoSo = ma;
  if (!s) {
    box.appendChild(el('p', 'loiForm', 'Không tìm thấy booking này trong sổ. Bấm Tải lại rồi thử lại.'));
    box.appendChild(nut('← Quay lại', 'nutNho', quayLaiTuSo));
    return;
  }
  datMau(box, s.phong);
  var x = tinhSo(s), dsLich = dongCuaMa(ma), g = gioKhachCua(dsLich), dangGan = dsLich.some(function (r) { return r.dang; });
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Quay lại', 'nutNho', quayLaiTuSo));
  box.appendChild(dau);
  box.appendChild(el('h3', null, '💰 Hồ sơ · ' + tenGon(s.phong)));
  var vao = g ? isoGio(g.vao) : s.vao, ra = g ? isoGio(g.ra) : s.ra;
  box.appendChild(el('p', 'phuDe', [s.khach || s.sdt || 'Khách', ngayVN(vao) + ' ' + String(vao).slice(11) + (ra ? ' → ' + ngayVN(ra) + ' ' + String(ra).slice(11) : ''),
    s.nguon || nhomNguon(s.nguon)].filter(Boolean).join(' · ')));
  var hangTT = el('div', 'hangDt');
  hangTT.appendChild(nhanTT(s, x));
  hangTT.appendChild(el('span', 'nhoNhe', x.ngayDat ? ' Ngày đặt (nhận cọc): ' + ngayVN(x.ngayDat) : ' Chưa ghi ngày nhận cọc'));
  box.appendChild(hangTT);
  if (x.dangVe > 0) box.appendChild(el('p', 'nhoNhe', '🚚 ' + nhomNguon(s.nguon) + ' đã chi ' + tien(x.dangVe) + ', tiền về tài khoản ngày ' + ngayVN(x.ngayVe) +
    ' (theo trang tài chính của sàn). Tới ngày đó sổ tự tính là đã nhận.'));
  if (x.duKien) box.appendChild(el('p', 'nhoNhe', '📅 ' + x.duKien.san + ' dự kiến chuyển ' + tien(x.phaiThu - x.dangVe) + ' về tài khoản khoảng ngày ' +
    ngayVN(x.duKien.ngay) + ' (' + (x.duKien.san === 'Airbnb' ? 'check-in + ' + AIRBNB_SAU_VAO + ' ngày' : 'check-out + ' + AGODA_SAU_RA + ' ngày' +
    (x.duKien.uoc ? ', chưa có ngày ra nên tính từ ngày vào + 1' : '')) + '). Tiền về tài khoản thì ghi khoản "OTA trả".'));
  if (x.huy) box.appendChild(el('p', 'canhBao', 'Đã huỷ ngày ' + ngayVN(s.ngayHuy) + (s.lyDoHuy ? ' · ' + s.lyDoHuy : '') +
    (x.daHoan ? '\nĐã hoàn khách ' + tien(x.daHoan) + ', giữ lại ' + tien(x.daNhan) + '.' : '')));
  if (s.tt === 'Không còn trên lịch') box.appendChild(el('p', 'canhBao', 'Booking này không còn trên lịch (có thể khách huỷ trên ' +
    (s.nguon || 'nền tảng') + ') nhưng đã có tiền / giấy tờ trong sổ. Kiểm tra lại và ghi hoàn tiền nếu có.'));
  if (s.tu === 'Lark') {
    var hL = el('div', 'hangXoaLark');
    hL.appendChild(el('p', 'nhoNhe', 'Dòng này nhập từ bảng DOANH THU bên Lark' + (s.ghi ? ' (' + s.ghi + ')' : '') +
      '. Sửa ở đây chỉ đổi sổ trên web, không đổi bên Lark. Trùng / huỷ thì bấm Xoá: bỏ khỏi sổ web và xoá luôn dòng bên Lark.'));
    hL.appendChild(nut('🗑 Xoá dòng này (cả bên Lark)', 'nutNho', function () { xoaDongSoLark(ma); }));
    box.appendChild(hL);
  }
  if (s.tu === 'OTA') box.appendChild(el('p', 'nhoNhe', 'Dòng này nhập từ file đối soát ' + nhomNguon(s.nguon) + (s.maDat ? ' (mã ' + s.maDat + ')' : '') +
    '. Nhập lại file của sàn sẽ cập nhật tiền theo số của sàn.'));
  if (dangGan) box.appendChild(el('p', 'nhoNhe ghiGanMa', '⏳ Đang gắn mã hồ sơ vào booking trên lịch…'));

  var f = el('form', 'booking hoSo');
  f.noValidate = true;
  f.addEventListener('input', function () { f.dataset.ban = '1'; });
  box.appendChild(f);

  /* ---- tiền */
  var kT = el('div', 'khoiSo');
  kT.appendChild(el('h4', null, '💰 Tiền'));
  var tong = el('div', 'tongTien');
  function hang(nhan, v, cls) { tong.appendChild(el('span', null, nhan)); tong.appendChild(el('b', cls || null, v)); }
  if (x.ota && !x.huy) {
    var hOta = el('div', 'hang');
    [['tienTay', 'Khách trả (gross)'], ['phi', 'Phí nền tảng'], ['thue', 'Thuế nền tảng khấu trừ']].forEach(function (c) {
      var l = el('label', null, c[1]), i = el('input');
      i.name = c[0]; i.autocomplete = 'off'; i.inputMode = 'numeric';
      var v = nhap && c[0] in nhap ? nhap[c[0]] : c[0] === 'tienTay' ? (s.tienTay !== '' ? s.tienTay : '') : s[c[0]];
      datOTien(i, v);
      if (c[0] === 'tienTay' && s.tienTay === '' && x.gross) i.placeholder = 'theo lịch: ' + gonK(x.gross);
      l.appendChild(i); hOta.appendChild(l);
    });
    kT.appendChild(hOta);
    hang('Thực nhận dự kiến (gross − phí − thuế)', tien(x.net));
  } else if (!x.huy) {
    hang('Tiền phòng' + (s.tienTay !== '' ? ' (nhập tay)' : ' (Thu + Cọc trên lịch)'), tien(x.gross));
  }
  hang('Đã nhận', tien(x.daNhan + x.daHoan));
  if (x.dangVe) hang('Sàn đã chi, đang về (' + ngayVNGon(x.ngayVe) + ')', tien(x.dangVe));
  if (x.daHoan) hang('Đã hoàn khách', '−' + tien(x.daHoan), 'am');
  if (!x.huy) hang(x.phaiThu >= 0 ? 'Còn phải thu' : 'Nhận dư', tien(Math.abs(x.phaiThu)));
  kT.appendChild(tong);
  var dsT = el('div');
  x.ds.forEach(function (t) {
    var d = el('div', 'dongTien'), trai = el('div');
    trai.appendChild(el('b', soN(t.soTien) < 0 ? 'am' : null, ngayVNGon(t.ngay) + ' · ' + t.loai + ' · ' + (soN(t.soTien) < 0 ? '−' : '') + tien(Math.abs(soN(t.soTien))) +
      (t.tu === 'OTA' && soN(t.soTien) > 0 && String(t.ngay).slice(0, 10) > homNayIso() ? ' · ⏳ đang về' : '')));
    var fT = docFile(t.file), nf = fT.length;
    trai.appendChild(el('small', null, [t.hinhThuc, tkCuaKhoan(t) !== t.hinhThuc ? tkCuaKhoan(t) : ''].filter(Boolean).join(' · ') + (nf ? ' · 📎 ' + nf + ' chứng từ' : t.tu === 'Lark' || t.tu === 'OTA' ? '' : ' · chưa có chứng từ') +
      (t.ghi ? ' · ' + t.ghi : '')));
    if (nf) { var hopT = el('div', 'dsFile nho'); veDsFile(hopT, fT, null); trai.appendChild(hopT); }
    d.appendChild(trai);
    if (String(t.id).indexOf('tam') === 0) d.appendChild(el('small', null, 'đang lưu…'));
    else d.appendChild(nut('✎', 'nutNho', function () { moKhoan(ma, t); }));
    dsT.appendChild(d);
  });
  kT.appendChild(dsT);
  var nutT = el('div', 'nutDt');
  if (!x.huy) {
    var tg = docGhi((dsLich[0] || {}).ghiChu || '');
    var conThu = x.phaiThu > 0 || x.daNhan <= 0;
    if (x.ota) {
      if (conThu) nutT.appendChild(nut('✓ ' + nhomNguon(s.nguon) + ' đã trả tiền', 'nutNho', function () {
        moKhoan(ma, null, { loai: 'OTA trả', hinhThuc: 'OTA', soTien: Math.max(x.phaiThu, 0) });
      }));
    } else {
      if (!x.coc) nutT.appendChild(nut('✓ Đã nhận cọc', 'nutNho', function () {
        moKhoan(ma, null, { loai: 'Cọc', soTien: soN(tg.coc) || '' });
      }));
      if (conThu) nutT.appendChild(nut(x.daNhan > 0 ? '✓ Đã nhận thanh toán còn lại' : '✓ Đã nhận đủ tiền', 'nutNho', function () {
        moKhoan(ma, null, { loai: 'Thanh toán', soTien: Math.max(x.phaiThu, 0) || '' });
      }));
    }
  }
  nutT.appendChild(nut('+ Khoản khác', 'nutNho', function () { moKhoan(ma, null, { loai: x.huy ? 'Hoàn tiền' : 'Phụ thu' }); }));
  kT.appendChild(nutT);
  f.appendChild(kT);

  /* ---- chứng từ đặt phòng: thư xác nhận của sàn (Agoda tự lấy từ Gmail qua menu trong Sheet), hợp đồng, hoá đơn… */
  var fileCT = docFile(nhap && 'fileCT' in nhap ? nhap.fileCT : s.fileCT), boCT = [];
  var kC = el('div', 'khoiSo');
  kC.appendChild(el('h4', null, '🧾 Chứng từ đặt phòng'));
  if (!fileCT.length && nhomNguon(s.nguon) === 'Agoda') kC.appendChild(el('p', 'nhoNhe',
    'Thư xác nhận của Agoda: trong Google Sheet bấm menu 🏡 Homestay → Lấy chứng từ Agoda từ Gmail.'));
  var hopCT = el('div', 'dsFile');
  function veCT() {
    veDsFile(hopCT, fileCT, function (i) { boCT.push(fileCT[i].id); fileCT.splice(i, 1); veCT(); });
  }
  nhanLaiTai(hopCT, fileCT, veCT, ma, 'fileCT');
  veCT();
  kC.appendChild(hopCT);
  kC.appendChild(nut('📎 Thêm chứng từ', 'nutNho', function () {
    f.dataset.ban = '1';
    chonTaiFile('chungTu', [String(vao).slice(0, 10), soPhong(s.phong), s.nguon || 'booking', s.maDat || ''].filter(Boolean).join(' · '),
      String(vao).slice(0, 7), hopCT, fileCT, veCT, { ma: ma, cot: 'fileCT' });
  }));
  f.appendChild(kC);

  /* ---- dòng bên Lark (chủ nhà, 26/12/2026): tìm dòng quanh ngày check-in, xoá nhanh dòng nhập tay bị trùng. Mỗi lần bấm tốn
     1 lượt gọi API Lark (gói Starter 10.000 lượt/tháng dùng chung với POS quán), nên chỉ tìm khi bấm. */
  var kL = el('div', 'khoiSo'), hopL = el('div');
  kL.appendChild(el('h4', null, '🔗 Dòng bên Lark'));
  var ota = /^(Airbnb|Agoda)$/.test(nhomNguon(s.nguon));
  hopL.appendChild(el('p', 'nhoNhe', s.tu === 'Lark' ? 'Dòng sổ này nhập từ một dòng nhập tay bên Lark: xoá bằng nút "🗑 Xoá dòng này" ở đầu hồ sơ.' :
    ota ? 'Booking ' + nhomNguon(s.nguon) + ': web không tự ghi sang Lark.' :
    dongCuaMa(ma).length ? 'Web tự ghi doanh thu booking này sang Lark mỗi lần lưu. Thấy trùng (bạn nhập tay thêm một dòng) thì bấm tìm rồi xoá dòng nhập tay.' :
    'Booking cũ (không có mã Lark): web không tự ghi sang Lark.'));
  kL.appendChild(hopL);
  var nutTimL = nut('🔎 Tìm dòng Lark của booking', 'nutNho', function () { timLark(ma, hopL, nutTimL); });
  kL.appendChild(nutTimL);
  f.appendChild(kL);

  /* ---- khách & giấy tờ */
  var kK = el('div', 'khoiSo');
  kK.appendChild(el('h4', null, '🪪 Khách & giấy tờ'));
  kK.appendChild(el('p', 'nhoNhe', 'Tên gọi, SĐT, nguồn sửa ở form booking trên lịch. Ở đây là thông tin theo giấy tờ.'));
  function o(ten, nhan, kieu, rong, goiY) {
    var l = el('label', rong ? 'rong' : null, nhan), i = el('input');
    i.name = ten; i.autocomplete = 'off'; i.type = kieu || 'text';
    if (goiY) i.placeholder = goiY;
    i.value = nhap && ten in nhap ? nhap[ten] : s[ten] || '';
    l.appendChild(i);
    return l;
  }
  var h1 = el('div', 'hang');
  h1.appendChild(o('hoTen', 'Họ tên trên giấy tờ', 'text', true, s.khach || ''));
  kK.appendChild(h1);
  var lgt = el('div', 'goiY');
  var loaiGT = nhap && 'loaiGT' in nhap ? nhap.loaiGT : s.loaiGT || '';
  function veLoaiGT() {
    lgt.textContent = '';
    LOAI_GT.forEach(function (v) {
      var b = nut(v, v === loaiGT ? 'on' : '', function () { loaiGT = loaiGT === v ? '' : v; veLoaiGT(); });
      b.setAttribute('aria-pressed', v === loaiGT);
      lgt.appendChild(b);
    });
  }
  veLoaiGT();
  kK.appendChild(lgt);
  var h2 = el('div', 'hang');
  h2.appendChild(o('soGT', 'Số giấy tờ'));
  h2.appendChild(o('ngaySinh', 'Ngày sinh', 'date'));
  h2.appendChild(o('quocTich', 'Quốc tịch', 'text', false, 'Việt Nam'));
  h2.appendChild(o('email', 'Email', 'email'));
  h2.appendChild(o('diaChi', 'Địa chỉ', 'text', true));
  kK.appendChild(h2);
  var fileGT = docFile(nhap && 'fileGT' in nhap ? nhap.fileGT : s.fileGT), boGT = [];
  var hopGT = el('div', 'dsFile');
  function veGT() {
    veDsFile(hopGT, fileGT, function (i) { boGT.push(fileGT[i].id); fileGT.splice(i, 1); veGT(); });
  }
  nhanLaiTai(hopGT, fileGT, veGT, ma, 'fileGT');
  veGT();
  kK.appendChild(el('b', null, 'Ảnh / PDF giấy tờ'));
  kK.appendChild(hopGT);
  kK.appendChild(nut('📷 Thêm ảnh giấy tờ', 'nutNho', function () {
    f.dataset.ban = '1';
    chonTaiFile('giayTo', [String(vao).slice(0, 10), soPhong(s.phong), tenGonKhach({ hoTen: f.elements.hoTen.value, khach: s.khach, sdt: s.sdt }),
      loaiGT || 'giấy tờ'].join(' · '), String(vao).slice(0, 7), hopGT, fileGT, veGT, { ma: ma, cot: 'fileGT' });
  }));
  f.appendChild(kK);

  /* ---- hoá đơn */
  var kH = el('details', 'khoiSo');
  if (s.hdTen || s.hdMst || (nhap && nhap.hdTen)) kH.open = true;
  kH.appendChild(el('summary', null, '🧾 Thông tin xuất hoá đơn (nếu khách cần)'));
  var h3 = el('div', 'hang');
  h3.appendChild(o('hdTen', 'Người mua / đơn vị', 'text', true));
  h3.appendChild(o('hdMst', 'Mã số thuế'));
  h3.appendChild(o('hdEmail', 'Email nhận hoá đơn', 'email'));
  h3.appendChild(o('hdDiaChi', 'Địa chỉ', 'text', true));
  kH.appendChild(h3);
  f.appendChild(kH);
  var h4 = el('div', 'hang');
  h4.appendChild(o('ghi', 'Ghi chú sổ', 'text', true));
  if (x.huy) { h4.appendChild(o('ngayHuy', 'Ngày huỷ', 'date')); h4.appendChild(o('lyDoHuy', 'Lý do huỷ')); }
  f.appendChild(h4);
  var loi = el('div', 'loiForm');
  loi.hidden = true;
  f.appendChild(loi);
  var luu = el('button', 'nutLon luuBooking', 'Lưu hồ sơ');
  luu.type = 'submit';
  f.appendChild(luu);
  f.appendChild(nut('🖨 In phiếu thu', 'nutLon phu2', function () { inPhieuThu(ma); }));
  f.appendChild(el('p', 'nhoNhe', 'Bấm vào ảnh để xem ngay trên trang. Ảnh tải lên là gắn vào hồ sơ luôn, không mất khi rời form. ' +
    'File lưu trong thư mục Drive riêng của bạn "Monaca · Sổ doanh thu (riêng tư)", không chia sẻ cho ai.'));

  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var e = f.elements, truong = { loaiGT: loaiGT };
    ['hoTen', 'soGT', 'ngaySinh', 'quocTich', 'email', 'diaChi', 'hdTen', 'hdMst', 'hdEmail', 'hdDiaChi', 'ghi', 'ngayHuy', 'lyDoHuy']
      .forEach(function (k) { if (e[k]) truong[k] = e[k].value.trim(); });
    if (x.ota && !x.huy) {
      for (var i = 0, ks = ['tienTay', 'phi', 'thue']; i < ks.length; i++) {
        var v = docOTien(e[ks[i]]);
        if (v === null) { loi.textContent = 'Chưa hiểu số tiền. Ghi dạng 808k, 1tr480 hoặc 1.480.000.'; loi.hidden = false; return; }
        truong[ks[i]] = v === '' ? '' : String(v);
      }
      var gr = truong.tienTay !== '' ? +truong.tienTay : x.gross;
      if (gr > 0 && soN(truong.phi) + soN(truong.thue) > gr) {
        loi.textContent = 'Phí + thuế (' + tien(soN(truong.phi) + soN(truong.thue)) + ') lớn hơn tiền khách trả (' + tien(gr) + '): kiểm tra lại số.';
        loi.hidden = false; return;
      }
    }
    if (truong.hdMst && !/^\d{10}(-?\d{3})?$/.test(truong.hdMst.replace(/\s/g, ''))) {
      loi.textContent = 'Mã số thuế gồm 10 hoặc 13 chữ số.'; loi.hidden = false; return;
    }
    loi.hidden = true;
    s = soCua(ma) || s;   // ảnh vừa tải có thể đã cập nhật hồ sơ trong sổ
    var cu = {};
    for (var k in s) cu[k] = s[k];
    for (k in truong) s[k] = truong[k];
    s.fileGT = ghiFile(fileGT); s.fileCT = ghiFile(fileCT);
    /* Ảnh tải ngầm tự gắn vào hồ sơ trên máy chủ: lưu ngay, không chờ ảnh; chỉ gửi mã các file bỏ bớt. */
    var bo = boGT.concat(boCT), boTep = { fileGT: boGT.slice(), fileCT: boCT.slice() }, cho = dangTaiTrong([hopGT, hopCT]);
    var hong = (hopGT._cho || []).concat(hopCT._cho || []).filter(function (v) { return v.tt === 'loi'; }).length;
    xepHang(function () { return { hanh: 'luuSo', ma: ma, truong: truong, boTep: boTep }; }, function (kq) {
      datSo(ghepTepMoi(kq.so, bo));
      boTepDrive(bo);
      if (CHON === 'tien') ve();
    }, function () { datSo(cu); moHoSo({ ma: ma }); });
    bao(hong ? 'Đã lưu hồ sơ, nhưng ' + hong + ' ảnh CHƯA tải lên được: bấm Thử lại ở thanh đỏ bên dưới.' :
      cho ? 'Đã lưu hồ sơ. Ảnh đang tải nốt, cứ dùng tiếp nhưng đừng đóng trang.' : 'Đã lưu hồ sơ', hong ? 7000 : 3000);
    quayLaiTuSo();
  });
}

/* Một khoản tiền: nhận cọc, thanh toán còn lại, OTA trả, phụ thu, hoàn tiền… t = khoản đang sửa (null = khoản mới). */
function moKhoan(ma, t, mac) {
  var s = soCua(ma), box = byId('ngang'), cd = caiDat();
  mac = mac || {};
  box.textContent = '';
  box.dataset.hoSo = '';
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Hồ sơ', 'nutNho', function () { veHoSo(ma); box.dataset.hoSo = ma; }));
  box.appendChild(dau);
  box.appendChild(el('h3', null, t ? 'Sửa khoản tiền' : 'Ghi nhận tiền'));
  box.appendChild(el('p', 'phuDe', [tenGon(s.phong), s.khach || s.sdt, ngayVN(s.vao)].filter(Boolean).join(' · ')));
  var f = el('form', 'booking');
  f.noValidate = true;
  box.appendChild(f);
  var loai = t ? t.loai : mac.loai || 'Thanh toán', hinhThuc = t ? t.hinhThuc : mac.hinhThuc || '', taiKhoan = t ? t.taiKhoan : '';
  var file = docFile(t ? t.file : ''), boTep = [];
  f.appendChild(el('div', 'nhomTieuDe', 'Loại'));
  var hopLoai = el('div', 'goiY');
  function veLoai() {
    hopLoai.textContent = '';
    (SO_DL.loai || ['Cọc', 'Thanh toán', 'OTA trả', 'Phụ thu', 'Hoàn tiền', 'Khác']).forEach(function (v) {
      var b = nut(v, v === loai ? 'on' : '', function () { loai = v; veLoai(); });
      b.setAttribute('aria-pressed', v === loai);
      hopLoai.appendChild(b);
    });
  }
  veLoai();
  f.appendChild(hopLoai);
  var h = el('div', 'hang');
  var lTien = el('label', null, 'Số tiền'), iTien = el('input');
  iTien.name = 'soTien'; iTien.autocomplete = 'off'; iTien.placeholder = 'vd 300k';
  var v0 = t ? Math.abs(soN(t.soTien)) : mac.soTien;
  datOTien(iTien, v0 || '');
  var docRa = el('small', 'docRa');
  lTien.appendChild(iTien); lTien.appendChild(docRa);
  iTien.addEventListener('input', function () { var v = docOTien(iTien); docRa.textContent = v === null ? 'Chưa hiểu số tiền này' : v === '' ? '' : '= ' + tien(v); });
  var lNgay = el('label', null, 'Ngày nhận / chi tiền'), iNgay = el('input');
  iNgay.type = 'date'; iNgay.name = 'ngay'; iNgay.value = t ? t.ngay : isoNay();
  lNgay.appendChild(iNgay);
  h.appendChild(lTien); h.appendChild(lNgay);
  f.appendChild(h);
  f.appendChild(el('div', 'nhomTieuDe', 'Hình thức'));
  var hopHT = el('div', 'goiY'), hopTK = el('div', 'goiY'), tieuTK = el('div', 'nhomTieuDe', 'Tài khoản nhận (tự điền cột Hình thức thanh toán bên Lark)');
  if (hinhThuc === 'Tiền mặt') taiKhoan = cd.tienMat || taiKhoan;
  function veHT() {
    hopHT.textContent = '';
    (SO_DL.hinhThuc || ['Tiền mặt', 'Chuyển khoản', 'OTA']).forEach(function (v) {
      var b = nut(v === 'OTA' ? 'Qua OTA' : v, v === hinhThuc ? 'on' : '', function () {
        hinhThuc = v;
        taiKhoan = doiHinhThuc(cd, v, taiKhoan);
        veHT();
      });
      b.setAttribute('aria-pressed', v === hinhThuc);
      hopHT.appendChild(b);
    });
    veTaiKhoan(hopTK, cd, hinhThuc, taiKhoan, function (v) { taiKhoan = v; veHT(); });
    tieuTK.hidden = !hinhThuc;
  }
  veHT();
  f.appendChild(hopHT);
  f.appendChild(tieuTK);
  f.appendChild(hopTK);
  f.appendChild(el('div', 'nhomTieuDe', 'Chứng từ (ảnh chuyển khoản, biên lai, PDF)'));
  var hopF = el('div', 'dsFile');
  function veF() { veDsFile(hopF, file, function (i) { boTep.push(file[i].id); file.splice(i, 1); veF(); }); }
  veF();
  f.appendChild(hopF);
  f.appendChild(nut('📎 Thêm chứng từ', 'nutNho', function () {
    var v = docOTien(iTien);
    chonTaiFile('chungTu', [iNgay.value || isoNay(), soPhong(s.phong), tenGonKhach(s), loai + (v ? ' ' + gonK(v) : ''),
      hinhThuc === 'Tiền mặt' ? 'TM' : taiKhoan || (hinhThuc === 'Chuyển khoản' && cd.macDinhCK) || hinhThuc]
      .filter(Boolean).join(' · '), (iNgay.value || isoNay()).slice(0, 7), hopF, file, veF, t && String(t.id).indexOf('tam') !== 0 ? { thuId: t.id, ma: ma } : null);
  }));
  var hg = el('div', 'hang'), lg = el('label', 'rong', 'Ghi chú'), ig = el('input');
  ig.name = 'ghi'; ig.autocomplete = 'off'; ig.maxLength = 300; ig.value = t ? t.ghi : '';
  lg.appendChild(ig); hg.appendChild(lg); f.appendChild(hg);
  var loi = el('div', 'loiForm');
  loi.hidden = true;
  f.appendChild(loi);
  var luu = el('button', 'nutLon luuBooking', t ? 'Lưu thay đổi' : 'Lưu khoản tiền');
  luu.type = 'submit';
  f.appendChild(luu);
  if (t) f.appendChild(nut('Xoá khoản này', 'nutLon phu2', function () {
    xacNhan('Xoá khoản ' + t.loai + ' ' + tien(Math.abs(soN(t.soTien))) + ' ngày ' + ngayVN(t.ngay) + '?\nFile chứng từ của khoản này chuyển vào Thùng rác Drive (khôi phục được 30 ngày).', 'Xoá khoản này', function () {
      SO_DL.thu = SO_DL.thu.filter(function (x) { return x.id !== t.id; });
      xepHang(function () { return { hanh: 'xoaThu', id: t.id }; }, function () { boTepDrive(docFile(t.file).map(function (x) { return x.id; })); });
      veHoSo(ma);
    });
  }));
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = docOTien(iTien);
    var sai = v === null || v === '' || !(v > 0) ? 'Ghi số tiền (vd 300k, 1tr2).' : !/^\d{4}-\d{2}-\d{2}$/.test(iNgay.value) ? 'Chọn ngày.'
      : !hinhThuc ? 'Chọn tiền mặt, chuyển khoản hoặc qua OTA.' : '';
    if (sai) { loi.textContent = sai; loi.hidden = false; return; }
    var tkGui = hinhThuc === 'Tiền mặt' ? cd.tienMat || '' : taiKhoan || (hinhThuc === 'Chuyển khoản' ? cd.macDinhCK || '' : '');
    var gui = { id: t ? t.id : '', ma: ma, loai: loai, soTien: v, ngay: iNgay.value, hinhThuc: hinhThuc, taiKhoan: tkGui,
      file: ghiFile(file), ghi: ig.value.trim() };
    var tam = { id: gui.id || 'tam' + Date.now(), ma: ma, loai: loai, soTien: loai === 'Hoàn tiền' ? -v : v, ngay: gui.ngay, hinhThuc: hinhThuc,
      taiKhoan: tkGui, file: gui.file, ghi: gui.ghi, tu: 'Web', tao: t ? t.tao : '9999' };
    datThu(tam);
    var bo = boTep.slice(), cho = dangTaiTrong([hopF]);
    if (cho) bao('Đang tải nốt chứng từ, xong sẽ tự lưu khoản tiền', 3000);
    choTaiXong([hopF]).then(function () {
    gui.file = ghiFile(file);
    xepHang(function () { return { hanh: 'luuThu', thu: gui }; }, function (kq) {
      SO_DL.thu = SO_DL.thu.filter(function (x) { return x.id !== tam.id; });
      datThu(kq.thu);
      ganSauTai(hopF, { thuId: kq.thu.id, ma: ma });
      boTepDrive(bo);
      var fh = byId('ngang').querySelector('form.hoSo');   // hồ sơ đang mở mà chưa gõ gì: vẽ lại để có mã khoản thật
      if (fh && !fh.dataset.ban && byId('ngang').dataset.hoSo === ma && !byId('phu').hidden) veHoSo(ma);
      if (CHON === 'tien') ve();
    }, function () { SO_DL.thu = SO_DL.thu.filter(function (x) { return x.id !== tam.id; }); if (t) datThu(t); });
    });
    veHoSo(ma);
    box.dataset.hoSo = ma;
  });
  byId('phu').hidden = false;
}

/* Dòng tóm tắt tiền trên thẻ booking (khi đã mở sổ). */
function tienTrenThe(r) {
  var ma = docGhi(r.ghiChu).lark, s = ma && soCua(ma);
  if (!s) return null;
  var x = tinhSo(s), d = el('div', 'tienLuot');
  d.appendChild(nhanTT(s, x));
  if (x.ngayDat) d.appendChild(document.createTextNode(' cọc ' + ngayVNGon(x.ngayDat)));
  return d;
}

/* ---------------------------------------------------------------- huỷ booking đã nhận tiền */
function huyCoTien(k, ma) {
  var s = soCua(ma), x = tinhSo(s), box = byId('ngang'), cd = caiDat();
  box.textContent = '';
  datMau(box, s.phong);
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Quay lại', 'nutNho', quayLaiTuSo));
  box.appendChild(dau);
  box.appendChild(el('h3', null, 'Huỷ booking đã nhận tiền'));
  box.appendChild(el('p', 'phuDe', [tenGon(s.phong), s.khach || s.sdt, ngayVN(s.vao) + ' → ' + ngayVN(s.ra)].filter(Boolean).join(' · ')));
  var ct = el('div', 'khoiSo');
  ct.appendChild(el('b', null, 'Khách đã chuyển ' + tien(x.daNhan)));
  x.ds.forEach(function (t) {
    ct.appendChild(el('div', 'nhoNhe', ngayVNGon(t.ngay) + ' · ' + t.loai + ' ' + tien(soN(t.soTien)) + ' · ' + [t.hinhThuc, t.taiKhoan].filter(Boolean).join(' ')));
  });
  box.appendChild(ct);
  var f = el('form', 'booking');
  f.noValidate = true;
  box.appendChild(f);
  var che = 'khong', hinhThuc = (x.ds[0] || {}).hinhThuc === 'Tiền mặt' ? 'Tiền mặt' : 'Chuyển khoản';
  var taiKhoan = doiHinhThuc(cd, hinhThuc, (x.ds[0] || {}).taiKhoan || '');
  var file = [];
  f.appendChild(el('div', 'nhomTieuDe', 'Hoàn tiền cho khách'));
  var hopChe = el('div', 'goiY'), khungHoan = el('div'), giu = el('p', 'canhBao');
  var h = el('div', 'hang'), lT = el('label', null, 'Số tiền hoàn'), iT = el('input'), lN = el('label', null, 'Ngày hoàn'), iN = el('input');
  iT.autocomplete = 'off'; iT.placeholder = 'vd 100k';
  iN.type = 'date'; iN.value = isoNay();
  lT.appendChild(iT); lN.appendChild(iN); h.appendChild(lT); h.appendChild(lN);
  var hopHT = el('div', 'goiY'), hopTK = el('div', 'goiY'), hopF = el('div', 'dsFile');
  function tinhGiu() {
    var v = che === 'het' ? x.daNhan : che === 'mot' ? docTien(iT.value) : 0;
    if (v === null || v === '') v = 0;
    giu.textContent = 'Giữ lại ' + tien(x.daNhan - v) + (x.daNhan - v > 0 ? ' → ghi vào doanh thu (tiền cọc khách huỷ' + (laOta(s) ? '' : ', tự gửi sang Lark') + ').' : '.');
    return v;
  }
  function veChe() {
    hopChe.textContent = '';
    [['khong', 'Không hoàn'], ['het', 'Hoàn toàn bộ ' + gonK(x.daNhan)], ['mot', 'Hoàn một phần']].forEach(function (c) {
      var b = nut(c[1], c[0] === che ? 'on' : '', function () { che = c[0]; if (che === 'het') iT.value = x.daNhan.toLocaleString('vi-VN'); veChe(); });
      hopChe.appendChild(b);
    });
    khungHoan.hidden = che === 'khong';
    iT.readOnly = che === 'het';
    hopHT.textContent = '';
    ['Tiền mặt', 'Chuyển khoản'].forEach(function (v) {
      hopHT.appendChild(nut(v, v === hinhThuc ? 'on' : '', function () { hinhThuc = v; taiKhoan = doiHinhThuc(cd, v, taiKhoan); veChe(); }));
    });
    veTaiKhoan(hopTK, cd, hinhThuc, taiKhoan, function (v) { taiKhoan = v; veChe(); });
    tinhGiu();
  }
  iT.addEventListener('input', tinhGiu);
  function veF() { veDsFile(hopF, file, function (i) { boTepDrive([file[i].id]); file.splice(i, 1); veF(); }); }
  f.appendChild(hopChe);
  khungHoan.appendChild(h);
  khungHoan.appendChild(el('div', 'nhomTieuDe', 'Hoàn bằng'));
  khungHoan.appendChild(hopHT);
  khungHoan.appendChild(hopTK);
  khungHoan.appendChild(el('div', 'nhomTieuDe', 'Chứng từ hoàn tiền'));
  khungHoan.appendChild(hopF);
  khungHoan.appendChild(nut('📎 Thêm chứng từ', 'nutNho', function () {
    chonTaiFile('chungTu', [iN.value || isoNay(), soPhong(s.phong), tenGonKhach(s), 'Hoàn tiền'].join(' · '), (iN.value || isoNay()).slice(0, 7), hopF, file, veF);
  }));
  f.appendChild(khungHoan);
  f.appendChild(giu);
  var h2 = el('div', 'hang'), lL = el('label', 'rong', 'Lý do huỷ'), iL = el('input'), lH = el('label', null, 'Ngày huỷ'), iH = el('input');
  iL.autocomplete = 'off'; iL.maxLength = 200; iL.placeholder = 'vd khách đổi lịch, không đến';
  iH.type = 'date'; iH.value = isoNay();
  lL.appendChild(iL); lH.appendChild(iH); h2.appendChild(lL); h2.appendChild(lH);
  f.appendChild(h2);
  if (k.loai === 'airbnb') f.appendChild(el('p', 'canhBao', 'Huỷ ở đây chỉ mở phòng trên trang tra cứu, lượt đặt trên Airbnb vẫn giữ nguyên.'));
  var loi = el('div', 'loiForm');
  loi.hidden = true;
  f.appendChild(loi);
  var luu = el('button', 'nutLon luuBooking', 'Huỷ booking');
  luu.type = 'submit';
  f.appendChild(luu);
  veChe();
  veF();
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = tinhGiu();
    var sai = che !== 'khong' && !(v > 0) ? 'Ghi số tiền hoàn.' : v > x.daNhan ? 'Số tiền hoàn lớn hơn số khách đã chuyển.' :
      che !== 'khong' && !/^\d{4}-\d{2}-\d{2}$/.test(iN.value) ? 'Chọn ngày hoàn.' : '';
    if (sai) { loi.textContent = sai; loi.hidden = false; return; }
    var tkGui = hinhThuc === 'Tiền mặt' ? cd.tienMat || '' : taiKhoan || cd.macDinhCK || '';
    var hoan = che === 'khong' ? null : { soTien: v, ngay: iN.value, hinhThuc: hinhThuc, taiKhoan: tkGui, file: ghiFile(file), ghi: iL.value.trim() };
    /* Tìm lại dòng lúc bấm: trong lúc điền form, lịch có thể đã tự tải lại (dòng cũ không còn trong DL). */
    var dsXoa = dongCuaMa(ma).filter(function (r) { return !r.dang; });
    if (!dsXoa.length) {
      var khoa = k.dong.map(function (r) { return r.dong + '|' + r.chuKy; });
      dsXoa = DL.dong.filter(function (r) { return khoa.indexOf(r.dong + '|' + r.chuKy) >= 0; });
    }
    var ngayHuy = /^\d{4}-\d{2}-\d{2}$/.test(iH.value) ? iH.value : isoNay();
    DL.dong = DL.dong.filter(function (r) { return dsXoa.indexOf(r) < 0; });
    s.tt = 'Đã huỷ'; s.ngayHuy = ngayHuy; s.lyDoHuy = iL.value.trim();
    if (hoan) datThu({ id: 'tam' + Date.now(), ma: ma, loai: 'Hoàn tiền', soTien: -v, ngay: hoan.ngay, hinhThuc: hinhThuc, taiKhoan: tkGui, file: hoan.file, ghi: hoan.ghi, tu: 'Web', tao: '9999' });
    doiDuLieu();
    quayLaiTuSo();
    choTaiXong([hopF]).then(function () {
    if (hoan) hoan.file = ghiFile(file);
    xepHang(function () {
      return { hanh: 'huy', ma: ma, ngay: ngayHuy, lyDo: iL.value.trim(), hoan: hoan,
        cac: dsXoa.map(function (r) { return { dong: r.dong, chuKy: r.chuKy }; }) };
    }, function (kq) {
      SO_DL.thu = SO_DL.thu.filter(function (t) { return String(t.id).indexOf('tam') !== 0; });
      datSo(kq.so);
      if (kq.thu) { datThu(kq.thu); ganSauTai(hopF, { thuId: kq.thu.id, ma: ma }); }
    });
    });
  });
  byId('phu').hidden = false;
}

/* ---------------------------------------------------------------- ảnh đã tải mà chưa gắn vào sổ */
/* Đoán nơi gắn từ tên file trang đã đặt: giấy tờ "ngày nhận · phòng · khách · loại"; chứng từ khoản tiền "ngày · phòng · khách ·
   Cọc 200k · TK"; chứng từ đặt phòng "ngày nhận · phòng · nguồn · mã". Không chắc (nhiều booking khớp) thì không đoán. */
function goiYGan(f) {
  var p = f.ten.replace(/\.\w+$/, '').replace(/ \(\d+\)$/, '').split(' · ');
  var ngay = p[0] || '', phong = p[1] || '', khach = boDau(p[2] || '').trim(), sau = p[3] || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || !phong) return null;
  function mot(ds, uuTien) {
    if (ds.length === 1) return ds[0];
    var u = ds.filter(uuTien);
    return u.length === 1 ? u[0] : null;
  }
  var cungPhong = SO_DL.so.filter(function (s) { return soPhong(s.phong) === phong; });
  var hopKhach = function (s) { return !!khach && boDau(tenGonKhach(s)).trim() === khach; };
  var ten = function (s) { return soPhong(s.phong) + ' · ' + (s.khach || s.sdt || 'khách') + ' · nhận ' + ngayVN(s.vao); };
  if (f.nhom === 'giayTo') {
    var g = mot(cungPhong.filter(function (s) { return String(s.vao).slice(0, 10) === ngay; }), hopKhach);
    return g ? { ma: g.ma, cot: 'fileGT', moTa: 'giấy tờ của ' + ten(g) } : null;
  }
  var loai = (SO_DL.loai || []).filter(function (l) { return sau.indexOf(l) === 0; })[0];
  if (loai) {
    var v = docTien(sau.slice(loai.length).trim());
    var t = mot(SO_DL.thu.filter(function (t) {
      var s = soCua(t.ma);
      return t.ngay === ngay && t.loai === loai && s && soPhong(s.phong) === phong && (!v || Math.abs(soN(t.soTien)) === v);
    }), function (t) { return !String(t.file || '').trim(); });
    if (t) return { ma: t.ma, thuId: t.id, moTa: 'khoản ' + t.loai + ' ' + tien(Math.abs(soN(t.soTien))) + ' ngày ' + ngayVN(t.ngay) + ' · ' + ten(soCua(t.ma)) };
    var ms = new Date(ngay + 'T00:00:00Z').getTime();
    var b = mot(cungPhong.filter(function (s) { return hopKhach(s) && Math.abs(new Date(String(s.vao).slice(0, 10) + 'T00:00:00Z').getTime() - ms) < 90 * 864e5; }), function () { return false; });
    return b ? { ma: b.ma, cot: 'fileCT', moTa: 'chứng từ của ' + ten(b), them: 'Sổ chưa có khoản ' + sau.split(' · ')[0] + ' ngày ' + ngayVN(ngay) +
      ': gắn vào chứng từ của booking, hoặc mở hồ sơ ghi khoản tiền trước rồi quay lại gắn.' } : null;
  }
  var c = mot(cungPhong.filter(function (s) { return String(s.vao).slice(0, 10) === ngay; }), function (s) { return !sau || !s.maDat || sau.indexOf(s.maDat) >= 0 || boDau(s.nguon) === boDau(p[2]); });
  return c ? { ma: c.ma, cot: 'fileCT', moTa: 'chứng từ đặt phòng của ' + ten(c) } : null;
}
function moTepLe() {
  var box = byId('ngang');
  box.textContent = '';
  box.dataset.hoSo = '';
  box.style.setProperty('--mp', '#111111');
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Quay lại', 'nutNho', dongPhu));
  box.appendChild(dau);
  box.appendChild(el('h3', null, '🗂 Ảnh đã tải chưa gắn vào sổ'));
  var than = el('div');
  box.appendChild(than);
  than.appendChild(el('p', 'nhoNhe', 'Đang tìm trong thư mục Drive của sổ…'));
  byId('phu').hidden = false;
  Promise.all([goiApi({ hanh: 'tepLe' }), taiSo(false)]).then(function (r) {
    var ds = r[0].tep || [];
    than.textContent = '';
    if (!ds.length) { than.appendChild(el('p', null, '✓ Không còn ảnh / file nào chưa gắn.')); return; }
    than.appendChild(el('p', 'nhoNhe', 'File đã tải lên Drive nhưng chưa nằm trong hồ sơ nào (thường do rời form khi ảnh chưa tải xong, ở bản trang cũ). ' +
      'Bấm ảnh để xem, kiểm tra gợi ý rồi bấm Gắn. Ảnh giấy tờ khách chỉ gắn vào phần giấy tờ, không gửi sang Lark.'));
    var cacGan = [], hopTatCa = el('div', 'nutDt');
    than.appendChild(hopTatCa);
    ds.forEach(function (f) {
      var g = goiYGan(f), d = el('div', 'dongLe'), hop = el('div', 'dsFile'), phai = el('div'), nutG = el('div', 'nutDt');
      veDsFile(hop, [f], null);
      d.appendChild(hop);
      phai.appendChild(el('b', null, f.ten));
      phai.appendChild(el('small', null, (f.nhom === 'giayTo' ? '🪪 Giấy tờ khách' : '🧾 Chứng từ') + (g ? ' → ' + g.moTa : ' · chưa đoán được booking, mở hồ sơ để tải lại ảnh')));
      if (g && g.them) phai.appendChild(el('small', null, g.them));
      function gan() {
        nutG.textContent = '';
        nutG.appendChild(el('small', null, '⏳ Đang gắn…'));
        return goiApi({ hanh: 'ganTep', id: f.id, ma: g.ma, cot: g.cot || '', thuId: g.thuId || '' }).then(function (kq) {
          if (kq.so) datSo(kq.so);
          if (kq.thu) datThu(kq.thu);
          nutG.textContent = '';
          nutG.appendChild(el('small', null, '✓ Đã gắn'));
          nutG.appendChild(nut('Mở hồ sơ', 'nutNho', function () { moHoSo({ ma: g.ma }); }));
        }, function (e) {
          nutG.textContent = '';
          nutG.appendChild(el('small', 'am', '✗ ' + e.message));
        });
      }
      if (g) {
        cacGan.push(gan);
        nutG.appendChild(nut('Gắn', 'nutNho', gan));
        nutG.appendChild(nut('Mở hồ sơ', 'nutNho', function () { moHoSo({ ma: g.ma }); }));
      }
      phai.appendChild(nutG);
      d.appendChild(phai);
      than.appendChild(d);
    });
    if (cacGan.length > 1) hopTatCa.appendChild(nut('Gắn tất cả ' + cacGan.length + ' gợi ý', 'nutNho', function () {
      hopTatCa.textContent = '';
      cacGan.reduce(function (p, g) { return p.then(g); }, Promise.resolve());
    }));
  }, function (e) {
    than.textContent = '';
    than.appendChild(el('p', 'loiForm', 'Chưa tìm được: ' + e.message));
  });
}

/* ---------------------------------------------------------------- chế độ xem Doanh thu */
var DT = { ky: 'thang', moc: 0, tu: '', den: '', che: 'o', loc: { nguon: [], phong: [], hinhThuc: [], taiKhoan: [], tt: [] }, tim: '', nhom: '', view: 'tat' };
var VIEW_SAN = [
  { id: 'tat', ten: 'Tất cả', loc: {} },
  { id: 'airbnb', ten: 'Airbnb', loc: { nguon: ['Airbnb'] } },
  { id: 'agoda', ten: 'Agoda', loc: { nguon: ['Agoda'] } },
  { id: 'tt', ten: 'Đặt trực tiếp', loc: { nguon: ['Đặt trực tiếp'] } },
  { id: 'phong', ten: 'Theo phòng', loc: { nhom: 'phong' } },
  { id: 'nguon', ten: 'Theo nguồn', loc: { nhom: 'nguon' } },
  { id: 'tk', ten: 'Theo tài khoản nhận', loc: { che: 'tien', nhom: 'taiKhoan' } },
  { id: 'con', ten: 'Còn phải thu', loc: { tt: ['chua', 'con'] } },
  { id: 'ct', ten: 'Thiếu chứng từ', loc: { tt: ['thieuCT'] } },
];
function kyHienTai() {
  if (!DT.moc) DT.moc = dauThang(homNay());
  var d = new Date(DT.moc * 60000), y = d.getUTCFullYear(), m = d.getUTCMonth();
  if (DT.ky === 'thang') return { tu: iso(DT.moc), den: iso(themThang(DT.moc, 1)), ten: 'Tháng ' + (m + 1) + '/' + y };
  if (DT.ky === 'quy') { var q = Math.floor(m / 3), dq = Date.UTC(y, q * 3, 1) / 60000; return { tu: iso(dq), den: iso(themThang(dq, 3)), ten: 'Quý ' + (q + 1) + '/' + y }; }
  if (DT.ky === 'nam') return { tu: y + '-01-01', den: (y + 1) + '-01-01', ten: 'Năm ' + y };
  var tu = DT.tu || iso(dauThang(homNay())), den = DT.den || isoNay();
  if (den < tu) { var c = tu; tu = den; den = c; }
  return { tu: tu, den: themNgayIso(den, 1), ten: 'Từ ' + ngayVN(tu) + ' đến ' + ngayVN(den) };
}
function luiKy(n) {
  if (DT.ky === 'thang') DT.moc = themThang(DT.moc, n);
  else if (DT.ky === 'quy') DT.moc = themThang(DT.moc, 3 * n);
  else if (DT.ky === 'nam') DT.moc = themThang(DT.moc, 12 * n);
  ve();
}
function apView(v) {
  DT.view = v.id;
  DT.loc = { nguon: (v.loc.nguon || []).slice(), phong: (v.loc.phong || []).slice(), hinhThuc: (v.loc.hinhThuc || []).slice(),
    taiKhoan: (v.loc.taiKhoan || []).slice(), tt: (v.loc.tt || []).slice() };
  DT.nhom = v.loc.nhom || '';
  DT.che = v.loc.che || 'o';
  DT.tim = v.loc.tim || '';
  ve();
}
/* Tài khoản nhận của một khoản: tiền mặt → tài khoản tiền mặt; chuyển khoản không chọn → tài khoản mặc định (giống bên Lark). */
function tkCuaKhoan(t) {
  var cd = caiDat();
  if (t.hinhThuc === 'Tiền mặt') return cd.tienMat || 'Tiền mặt';
  return t.taiKhoan || (t.hinhThuc === 'Chuyển khoản' ? cd.macDinhCK : '') || t.hinhThuc || '—';
}
/* Đổi hình thức: tiền mặt luôn là tài khoản tiền mặt; chuyển khoản bỏ tài khoản tiền mặt, chưa chọn thì chọn sẵn tài khoản mặc định. */
function doiHinhThuc(cd, ht, tk) {
  if (ht === 'Tiền mặt') return cd.tienMat || '';
  if (tk === cd.tienMat) tk = '';
  return tk || (ht === 'Chuyển khoản' ? cd.macDinhCK || '' : '');
}
function veTaiKhoan(hop, cd, ht, tk, chon) {
  hop.textContent = '';
  if (!ht) return;
  if (ht === 'Tiền mặt') { hop.appendChild(el('span', 'nhoNhe', 'Tiền mặt → Lark ghi "' + (cd.tienMat || 'tiền mặt') + '"')); return; }
  (cd.taiKhoan || []).forEach(function (v) {
    if (v === cd.tienMat) return;   // tài khoản tiền mặt chỉ dành cho tiền mặt
    var b = nut(v, v === tk ? 'on' : '', function () { chon(tk === v ? '' : v); });
    b.setAttribute('aria-pressed', v === tk);
    hop.appendChild(b);
  });
  if (ht === 'Chuyển khoản' && !tk && cd.macDinhCK) hop.appendChild(el('span', 'nhoNhe', 'Không chọn → ' + cd.macDinhCK));
}
function moTaBooking(s, ngan) {
  var vao = String(s.vao), ra = String(s.ra || '');
  var dem = ra ? Math.round((phut(ra.slice(0, 10)) - phut(vao.slice(0, 10))) / 1440) : 0;
  if (!s.phong) return ngan ? '' : ngayVN(vao);
  return 'phòng ' + soPhong(s.phong) + (ngan ? '' : ', ' + (ra && dem > 0 ? ngayVNGon(vao) + '–' + ngayVN(ra) + ' (' + dem + ' đêm)'
    : ngayVN(vao) + (ra && vao.length > 10 ? ' ' + vao.slice(11) + '–' + ra.slice(11) : '')));
}

/* Tài khoản (hoặc hình thức, truong = 'hinhThuc') hay nhận tiền của một sàn: giá trị dùng nhiều nhất ở các khoản "OTA trả" của sàn đó. */
function tkHayCuaSan(nhom, truong) {
  var dem = {}, k = truong || 'taiKhoan';
  (SO_DL ? SO_DL.thu : []).forEach(function (t) {
    var s = soCua(t.ma);
    if (t.loai === 'OTA trả' && t[k] && s && nhomNguon(s.nguon) === nhom) dem[t[k]] = (dem[t[k]] || 0) + 1;
  });
  return Object.keys(dem).sort(function (a, b) { return dem[b] - dem[a]; })[0] || '';
}
/* Tiền sẽ nhận nhưng chưa có khoản trong sổ (chủ nhà, 27/12/2026: chọn kỳ theo ngày nhận tiền thì phải thấy hết tiền sẽ về):
   - OTA chưa chi: phần còn lại vào ngày dự kiến (Agoda check-out + 35, Airbnb check-in + 1 — xem duKienOTA); sàn khác: ngày check-in.
     Sàn đã chi mà chưa về tài khoản thì đã có khoản "OTA trả" mang ngày về, không tính lại ở đây.
   - Khách trực tiếp còn nợ sau cọc: phần còn lại vào ngày check-in.
   - Booking trên lịch chưa có trong sổ: theo số trên lịch (trực tiếp: "Thu" lúc check-in, coi như cọc đã nhận; OTA: Thu + Cọc).
   Ngày dự kiến đã qua mà chưa ghi nhận → xếp vào hôm nay, ghi "trễ". */
function tienSapNhan(hom) {
  var kq = [], nho = {};
  function hay(nhom, k) { var m = nhom + '|' + k; if (!(m in nho)) nho[m] = tkHayCuaSan(nhom, k); return nho[m]; }
  function them(s, nhom, con, ngay, ghi, r) {
    var ota = NGUON_OTA.indexOf(nhom) >= 0;
    kq.push({
      s: s, r: r || null, ngay: ngay < hom ? hom : ngay, tien: con, trang: ngay < hom ? 'tre' : 'duKien', ngayDuKien: ngay,
      t: { ngay: ngay < hom ? hom : ngay, loai: ota ? 'OTA trả' : 'Còn phải thu', soTien: con,
        hinhThuc: ota ? hay(nhom, 'hinhThuc') || 'Chuyển khoản' : 'Chưa rõ', taiKhoan: ota ? hay(nhom, 'taiKhoan') || 'Chưa rõ' : 'Chưa rõ',
        file: '', tu: 'duKien', ghi: ghi },
    });
  }
  SO_DL.so.forEach(function (s) {
    if (s.tt === 'Không còn trên lịch' || !/^\d{4}-\d{2}-\d{2}/.test(String(s.vao))) return;
    var x = tinhSo(s), con = Math.round(x.phaiThu - x.dangVe), nhom = nhomNguon(s.nguon);
    if (x.huy || !(con > 0)) return;
    var ngay = x.duKien ? x.duKien.ngay : String(s.vao).slice(0, 10);
    them(s, nhom, con, ngay, x.duKien ? moTaDuKien(x) : x.ota ? nhom + ': chưa rõ ngày chi, tạm lấy ngày check-in'
      : 'Khách trả phần còn lại lúc check-in' + (x.daNhan > 0 ? ' (đã nhận ' + tien(x.daNhan) + ')' : ''));
  });
  bookingChuaVaoSo({ tu: '', den: '9999-12-31' }).forEach(function (c) {
    var g = docGhi(c.r.ghiChu), nguon = g.nguon || (loai(c.r) === 'airbnb' ? 'Airbnb' : ''), nhom = nhomNguon(nguon);
    var ota = NGUON_OTA.indexOf(nhom) >= 0, con = Math.round(ota ? soN(g.thu) + soN(g.coc) : soN(g.thu));
    if (!(con > 0)) return;
    var s = { phong: c.r.phong, nguon: nguon, khach: tenKhach(c.r), sdt: g.sdt || '', maDat: g.ma || '', vao: iso(c.vao), ra: iso(c.ra) };
    var dk = ota ? duKienOTA(s, false, con) : null, ngay = dk ? dk.ngay : s.vao;
    if (ngay < hom) return;   // đã qua mà chưa có hồ sơ: không đoán là còn nợ (xem cảnh báo "chưa có trong sổ")
    them(s, nhom, con, ngay, 'Booking trên lịch chưa có hồ sơ trong sổ: số tiền theo lịch' +
      (!ota && soN(g.coc) > 0 ? ' (cọc ' + tien(soN(g.coc)) + ' coi như đã nhận, chưa ghi vào sổ)' : ''), c.r);
  });
  return kq;
}
function nhanLoaiDong(d) {
  var t = d.t;
  if (d.trang === 'dangVe') return t.loai + ' · đang về';
  if (d.trang === 'duKien') return t.loai + ' · dự kiến';
  if (d.trang === 'tre') return t.loai + ' · trễ (dự kiến ' + ngayVNGon(d.ngayDuKien) + ')';
  return t.loai;
}

/* Dòng của bảng theo bộ lọc. che 'o': mỗi booking một dòng theo ngày check-in (booking huỷ: theo ngày huỷ);
   che 'tien': mỗi khoản thu / hoàn một dòng theo ngày tiền. */
function dongDoanhThu(ky, boQuaLoc) {
  var L = boQuaLoc ? { nguon: [], phong: [], hinhThuc: [], taiKhoan: [], tt: [] } : DT.loc, tim = boQuaLoc ? '' : boDau(DT.tim).trim();
  function hop(ds, v) { return !ds.length || ds.indexOf(v) >= 0; }
  function hopSo(s) {
    if (!s) return !L.nguon.length && !L.phong.length && !tim;
    if (!hop(L.nguon, nhomNguon(s.nguon)) || !hop(L.phong, s.phong)) return false;
    if (tim && boDau([s.khach, s.sdt, s.maDat, s.hoTen, s.ghi, s.ma, s.soGT].join(' ')).indexOf(tim) < 0) return false;
    return true;
  }
  var kq = [];
  if (DT.che === 'tien' && !boQuaLoc || boQuaLoc === 'tien') {
    // Trạng thái (chế độ dòng tiền): đã nhận / sắp nhận (sàn đã chi chưa về + dự kiến); không chọn = cả hai.
    var hom = homNayIso(), thieuCT = L.tt.indexOf('thieuCT') >= 0;
    var lNhan = L.tt.indexOf('daNhan') >= 0, lSap = L.tt.indexOf('sapNhan') >= 0, muonNhan = lNhan || !lSap, muonSap = lSap || !lNhan;
    SO_DL.thu.forEach(function (t) {
      if (!(t.ngay >= ky.tu && t.ngay < ky.den)) return;
      var s = soCua(t.ma), v = soN(t.soTien), dangVe = v > 0 && t.tu === 'OTA' && String(t.ngay).slice(0, 10) > hom;
      if (dangVe ? !muonSap : !muonNhan) return;
      if (!hopSo(s) || !hop(L.hinhThuc, t.hinhThuc) || !hop(L.taiKhoan, tkCuaKhoan(t))) return;
      if (thieuCT && String(t.file || '').trim()) return;
      kq.push({ t: t, s: s, ngay: t.ngay, tien: v, trang: dangVe ? 'dangVe' : 'nhan' });
    });
    // Tiền chưa có khoản trong sổ nhưng sẽ nhận trong kỳ: OTA chưa chi (ngày dự kiến), khách còn nợ sau cọc (ngày check-in).
    if (!boQuaLoc && muonSap && !thieuCT) tienSapNhan(hom).forEach(function (d) {
      if (!(d.ngay >= ky.tu && d.ngay < ky.den) || !hopSo(d.s) || !hop(L.hinhThuc, d.t.hinhThuc) || !hop(L.taiKhoan, tkCuaKhoan(d.t))) return;
      kq.push(d);
    });
  } else {
    SO_DL.so.forEach(function (s) {
      var x = tinhSo(s), ngay = x.huy ? String(s.ngayHuy || s.vao).slice(0, 10) : String(s.vao).slice(0, 10);
      if (!(ngay >= ky.tu && ngay < ky.den) || !hopSo(s)) return;
      if (x.huy && x.daNhan <= 0 && !boQuaLoc && L.tt.indexOf('huy') < 0) return;   // huỷ không giữ đồng nào: chỉ hiện khi lọc "Đã huỷ"
      if (L.hinhThuc.length && !x.ds.some(function (t) { return L.hinhThuc.indexOf(t.hinhThuc) >= 0; })) return;
      if (L.taiKhoan.length && !x.ds.some(function (t) { return L.taiKhoan.indexOf(tkCuaKhoan(t)) >= 0; })) return;
      if (L.tt.length) {
        var tt = ttSo(s, x)[0], co = L.tt.some(function (k) {
          return k === 'thieuCT' ? x.thieuCT : k === 'thieuGT' ? x.thieuGT && !x.huy : k === 'con' ? tt === 'con' : k === tt;
        });
        if (!co) return;
      }
      kq.push({ s: s, x: x, ngay: ngay, tien: x.gross });
    });
  }
  return kq.sort(function (a, b) { return a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : 0; });
}
function khoaNhom(d) {
  var s = d.s || {};
  if (DT.nhom === 'nguon') return nhomNguon(s.nguon);
  if (DT.nhom === 'phong') return s.phong ? tenGon(s.phong) : '—';
  if (DT.nhom === 'thang') return 'Tháng ' + Number(d.ngay.slice(5, 7)) + '/' + d.ngay.slice(0, 4);
  if (DT.nhom === 'taiKhoan') return d.t ? tkCuaKhoan(d.t) : (d.x.tk.join(', ') || 'Chưa nhận tiền');
  return '';
}

function veDoanhThu(box) {
  box.textContent = '';
  if (!SO_DL) {
    box.appendChild(el('p', 'dangTai', 'Đang tải sổ doanh thu…'));
    taiSo(false).then(function () { if (CHON === 'tien') ve(); }, function (e) {
      box.textContent = '';
      box.appendChild(el('p', 'loiForm', 'Chưa tải được sổ: ' + e.message));
      box.appendChild(nut('Thử lại', 'nutNho', function () { ve(); }));
    });
    return;
  }
  var ky = kyHienTai(), cd = caiDat();
  /* ---- thanh điều khiển */
  var dt = el('div', 'dt');
  if (SO_DL._cu) dt.appendChild(el('small', 'dangMoi', '⟳ Đang tải số mới nhất… (đang hiện bản lưu trên máy)'));
  var h1 = el('div', 'hangDt');
  if (DT.ky !== 'tuy') {
    h1.appendChild(nut('‹', 'chip', function () { luiKy(-1); }));
    h1.appendChild(el('span', 'ky', ky.ten));
    h1.appendChild(nut('›', 'chip', function () { luiKy(1); }));
  } else {
    var iTu = el('input'), iDen = el('input');
    iTu.type = iDen.type = 'date';
    iTu.value = ky.tu; iDen.value = themNgayIso(ky.den, -1);
    iTu.addEventListener('change', function () { DT.tu = iTu.value; ve(); });
    iDen.addEventListener('change', function () { DT.den = iDen.value; ve(); });
    h1.appendChild(iTu); h1.appendChild(el('span', null, '→')); h1.appendChild(iDen);
  }
  [['thang', 'Tháng'], ['quy', 'Quý'], ['nam', 'Năm'], ['tuy', 'Tuỳ chọn']].forEach(function (c) {
    h1.appendChild(nut(c[1], 'chip' + (DT.ky === c[0] ? ' on' : ''), function () { DT.ky = c[0]; ve(); }));
  });
  dt.appendChild(h1);
  var h2 = el('div', 'hangDt');
  h2.appendChild(el('b', null, 'Tính theo'));
  [['o', 'Ngày ở (doanh thu)'], ['tien', 'Ngày nhận tiền (dòng tiền)'], ['tt', '📈 Tăng trưởng']].forEach(function (c) {
    h2.appendChild(nut(c[1], 'chip' + (DT.che === c[0] ? ' on' : ''), function () { DT.che = c[0]; ve(); }));
  });
  dt.appendChild(h2);
  if (DT.che === 'tt') { h1.hidden = true; box.appendChild(dt); veTangTruong(box, dt); return; }
  var h3 = el('div', 'hangDt');
  h3.appendChild(el('b', null, 'View'));
  VIEW_SAN.concat((cd.view || []).map(function (v, i) { return { id: 'luu' + i, ten: '★ ' + v.ten, loc: v.loc || {}, luu: i }; })).forEach(function (v) {
    h3.appendChild(nut(v.ten, 'chip' + (DT.view === v.id ? ' on' : ''), function () { apView(v); }));
  });
  h3.appendChild(nut('💾 Lưu view này', 'chip', luuView));
  if (/^luu/.test(DT.view)) h3.appendChild(nut('🗑 Xoá view', 'chip', function () { xoaView(+DT.view.slice(3)); }));
  dt.appendChild(h3);
  /* bộ lọc */
  var loc = el('details');
  var soLoc = ['nguon', 'phong', 'hinhThuc', 'taiKhoan', 'tt'].reduce(function (a, k) { return a + DT.loc[k].length; }, 0) + (DT.tim ? 1 : 0);
  if (soLoc) loc.open = true;
  loc.appendChild(el('summary', null, 'Bộ lọc' + (soLoc ? ' (' + soLoc + ')' : '') + ' · nhóm theo'));
  function hangChip(nhan, khoa, ds) {
    var h = el('div', 'hangDt');
    h.appendChild(el('b', null, nhan));
    ds.forEach(function (c) {
      var v = Array.isArray(c) ? c[0] : c, ten = Array.isArray(c) ? c[1] : c, on = DT.loc[khoa].indexOf(v) >= 0;
      h.appendChild(nut(ten, 'chip' + (on ? ' on' : ''), function () {
        DT.loc[khoa] = on ? DT.loc[khoa].filter(function (x) { return x !== v; }) : DT.loc[khoa].concat([v]);
        DT.view = '';
        ve();
      }));
    });
    loc.appendChild(h);
  }
  hangChip('Nguồn', 'nguon', NHOM_NGUON);
  hangChip('Phòng', 'phong', DL.phong.map(function (p) { return [p, tenGon(p)]; }));
  hangChip('Hình thức', 'hinhThuc', SO_DL.hinhThuc || ['Tiền mặt', 'Chuyển khoản', 'OTA']);
  hangChip('Tài khoản', 'taiKhoan', cd.taiKhoan || []);
  if (DT.che === 'o') hangChip('Trạng thái', 'tt', TT_LOC);
  else hangChip('Trạng thái', 'tt', [['daNhan', 'Đã nhận'], ['sapNhan', 'Sắp nhận (dự kiến)'], ['thieuCT', 'Thiếu chứng từ']]);
  var hT = el('div', 'hangDt'), iTim = el('input');
  iTim.type = 'search'; iTim.placeholder = 'Tìm tên, SĐT, mã đặt, số giấy tờ…'; iTim.value = DT.tim;
  iTim.addEventListener('change', function () { DT.tim = iTim.value; DT.view = ''; ve(); });
  hT.appendChild(el('b', null, 'Tìm'));
  hT.appendChild(iTim);
  loc.appendChild(hT);
  var hN = el('div', 'hangDt');
  hN.appendChild(el('b', null, 'Nhóm theo'));
  [['', 'Không'], ['nguon', 'Nguồn'], ['phong', 'Phòng'], ['taiKhoan', 'Tài khoản'], ['thang', 'Tháng']].forEach(function (c) {
    hN.appendChild(nut(c[1], 'chip' + (DT.nhom === c[0] ? ' on' : ''), function () { DT.nhom = c[0]; DT.view = ''; ve(); }));
  });
  loc.appendChild(hN);
  if (soLoc) loc.appendChild(nut('Bỏ hết lọc', 'chip', function () { apView(VIEW_SAN[0]); }));
  dt.appendChild(loc);
  box.appendChild(dt);

  /* ---- số liệu */
  var ds = dongDoanhThu(ky), tt = el('div', 'tomTatDt');
  function o(nhan, v, cls) { var d = el('div'); d.appendChild(el('small', null, nhan)); d.appendChild(el('b', cls || null, v)); tt.appendChild(d); }
  if (DT.che === 'o') {
    var g = 0, pt = 0, n = 0, nh = 0, con = 0;
    ds.forEach(function (d) { g += d.x.gross; pt += d.x.phi + d.x.thue; n += d.x.net; nh += d.x.daNhan; con += Math.max(d.x.phaiThu, 0); });
    o('Booking', String(ds.length));
    o('Doanh thu (gross)', tien(g));
    o('Phí + thuế nền tảng', tien(pt));
    o('Thực nhận dự kiến', tien(n));
    o('Đã nhận', tien(nh));
    o('Còn phải thu', tien(con));
  } else {
    var daVe = 0, sapVe = 0, raT = 0, theo = {};
    ds.forEach(function (d) {
      if (d.tien < 0) raT -= d.tien; else if (d.trang === 'nhan') daVe += d.tien; else sapVe += d.tien;
      theo[d.t.hinhThuc || '—'] = (theo[d.t.hinhThuc || '—'] || 0) + d.tien;
    });
    o('Tiền vào trong kỳ', tien(daVe + sapVe));
    o('Đã nhận', tien(daVe));
    o('Sắp nhận (dự kiến)', tien(sapVe), 'sapVe');
    if (raT) o('Hoàn khách', tien(raT), 'am');
    o('Thu ròng', tien(daVe + sapVe - raT));
    Object.keys(theo).forEach(function (k) { o(k === 'OTA' ? 'Qua OTA' : k === 'Chưa rõ' ? 'Chưa rõ hình thức' : k, tien(theo[k])); });
  }
  box.appendChild(tt);

  /* ---- bảng */
  var bang = el('div', 'bangDt'), tb = el('table'), th = el('thead'), tr = el('tr'), body = el('tbody');
  var cot = DT.che === 'o'
    ? [['Ngày ở'], ['Phòng'], ['Khách'], ['Nguồn'], ['Doanh thu', 1], ['Phí+thuế', 1], ['Thực nhận', 1], ['Đã nhận', 1], ['Còn thu', 1], ['Tài khoản'], ['📎'], ['Trạng thái']]
    : [['Ngày tiền'], ['Loại'], ['Số tiền', 1], ['Hình thức'], ['Tài khoản'], ['Phòng'], ['Khách'], ['Ngày ở'], ['📎']];
  cot.forEach(function (c) { tr.appendChild(el('th', c[1] ? 'so' : null, c[0])); });
  th.appendChild(tr); tb.appendChild(th); tb.appendChild(body);
  var nhom = [], theoNhom = {};
  ds.forEach(function (d) { var k = khoaNhom(d); if (!theoNhom[k]) { theoNhom[k] = []; nhom.push(k); } theoNhom[k].push(d); });
  if (DT.nhom) nhom.sort();
  function cong(dsN) {
    return dsN.reduce(function (a, d) {
      if (DT.che === 'o') { a[0] += d.x.gross; a[1] += d.x.phi + d.x.thue; a[2] += d.x.net; a[3] += d.x.daNhan; a[4] += Math.max(d.x.phaiThu, 0); }
      else a[0] += d.tien;
      return a;
    }, [0, 0, 0, 0, 0]);
  }
  function dongTong(nhan, c, cls) {
    var r = el('tr', cls);
    if (DT.che === 'o') {
      r.appendChild(el('td', null, nhan)); r.lastChild.colSpan = 4;
      [0, 1, 2, 3, 4].forEach(function (i) { r.appendChild(el('td', 'so', tien(c[i]))); });
      r.appendChild(el('td')); r.lastChild.colSpan = 3;
    } else {
      r.appendChild(el('td', null, nhan)); r.lastChild.colSpan = 2;
      r.appendChild(el('td', 'so', tien(c[0])));
      r.appendChild(el('td')); r.lastChild.colSpan = 6;
    }
    body.appendChild(r);
  }
  nhom.forEach(function (k) {
    var dsN = theoNhom[k];
    if (DT.nhom) dongTong(k + ' · ' + dsN.length, cong(dsN), 'nhom');
    dsN.forEach(function (d) {
      var s = d.s || {}, r = el('tr', 'bk' + (d.trang && d.trang !== 'nhan' ? ' sap' : '') + (d.trang === 'tre' ? ' tre' : ''));
      function td(v, cls) { r.appendChild(el('td', cls || null, v)); }
      if (DT.che === 'o') {
        var x = d.x;
        td(ngayVNGon(d.ngay) + (x.huy ? ' (huỷ)' : ''));
        td(soPhong(s.phong));
        var kc = el('td'); kc.appendChild(el('span', 'khachDt', s.khach || s.hoTen || s.sdt || '—')); r.appendChild(kc);
        td(s.nguon || nhomNguon(s.nguon));
        td(tien(x.gross), 'so'); td(x.phi + x.thue ? tien(x.phi + x.thue) : '', 'so'); td(tien(x.net), 'so');
        td(tien(x.daNhan), 'so'); td(x.phaiThu > 0 ? tien(x.phaiThu) : '', 'so');
        td(x.tk.join(', '));
        td(x.ds.length ? (x.thieuCT ? '✗' : '✓') : '');
        var ttd = el('td'); ttd.appendChild(nhanTT(s, x)); r.appendChild(ttd);
      } else {
        var t = d.t;
        td(ngayVNGon(t.ngay)); td(nhanLoaiDong(d)); td((d.tien < 0 ? '−' : '') + tien(Math.abs(d.tien)), 'so' + (d.tien < 0 ? ' am' : ''));
        if (t.ghi && t.tu === 'duKien') r.title = t.ghi;
        td(t.hinhThuc === 'OTA' ? 'Qua OTA' : t.hinhThuc || '—'); td(tkCuaKhoan(t)); td(s.phong ? soPhong(s.phong) : '');
        var kc2 = el('td'); kc2.appendChild(el('span', 'khachDt', s.khach || s.hoTen || '—')); r.appendChild(kc2);
        td(s.vao ? ngayVNGon(s.vao) : ''); td(String(t.file || '').trim() ? '✓' : t.tu === 'Lark' || t.tu === 'OTA' || t.tu === 'duKien' ? '' : '✗');
      }
      if (s.ma) r.addEventListener('click', function () { moHoSo({ ma: s.ma }); });
      else if (d.r) r.addEventListener('click', function () { moHoSo({ r: d.r }); });
      body.appendChild(r);
    });
  });
  if (!ds.length) { var r0 = el('tr'), c0 = el('td', null, 'Không có dòng nào trong kỳ này với bộ lọc đang chọn.'); c0.colSpan = cot.length; r0.appendChild(c0); body.appendChild(r0); }
  else dongTong('Tổng cộng · ' + ds.length + (DT.che === 'o' ? ' booking' : ' khoản'), cong(ds), 'tong');
  bang.appendChild(tb);
  box.appendChild(bang);

  /* ---- booking trên lịch chưa có trong sổ (vd Airbnb đồng bộ) */
  var chua = bookingChuaVaoSo(ky);
  if (chua.length) {
    var hop = el('details', 'chuaSo');
    hop.appendChild(el('summary', null, '⚠ ' + chua.length + ' booking trên lịch trong kỳ chưa có trong sổ (chưa ghi tiền)'));
    chua.forEach(function (c) {
      var d = el('div', 'dongTien'), tx = el('div');
      tx.appendChild(el('b', null, ngayVNGon(iso(c.vao)) + ' · ' + tenGon(c.r.phong)));
      tx.appendChild(el('small', null, (tenKhach(c.r) || TEN_LOAI[loai(c.r)] || '') + ' · ' + (docGhi(c.r.ghiChu).nguon || (loai(c.r) === 'airbnb' ? 'Airbnb' : ''))));
      d.appendChild(tx);
      d.appendChild(nut('Mở hồ sơ', 'nutNho', function () { moHoSo({ r: c.r }); }));
      hop.appendChild(d);
    });
    box.appendChild(hop);
  }

  /* ---- nút */
  var nb = el('div', 'nutDt');
  nb.appendChild(nut('⬇ Excel bảng này', 'nutNho', function () { xuatExcelBang(ky, ds); }));
  nb.appendChild(nut('📒 Sổ S1a-HKD', 'nutNho', function () { moS1a(ky); }));
  nb.appendChild(nut('🗂 Ảnh chưa gắn', 'nutNho', moTepLe));
  nb.appendChild(nut('🧹 Dòng Lark nhập tay', 'nutNho', function () { moLarkTay(); }));
  nb.appendChild(nut('⚙ Cài đặt · nhập Lark', 'nutNho', moCaiDatSo));
  nb.appendChild(nut('↻ Tải lại sổ', 'nutNho', function () { SO_DL = null; ve(); }));
  box.appendChild(nb);
  box.appendChild(el('p', 'nhoNhe', DT.che === 'o'
    ? 'Bấm một dòng để mở hồ sơ booking. Doanh thu theo ngày check-in; booking huỷ có giữ tiền tính vào ngày huỷ. Dòng nhập từ Lark lấy ngày check-in làm ngày nhận tiền.'
    : 'Bấm một dòng để mở hồ sơ booking. Dòng chữ nghiêng màu xanh là tiền sắp nhận: "đang về" = sàn đã chi, chờ tiền về tài khoản; ' +
      '"dự kiến" = Agoda ~' + AGODA_SAU_RA + ' ngày sau check-out, Airbnb ' + AIRBNB_SAU_VAO + ' ngày sau check-in, khách trực tiếp trả phần còn lại (sau cọc) lúc check-in; ' +
      '"trễ" = đã qua ngày dự kiến mà chưa ghi nhận, xếp vào hôm nay. Ghi khoản thu thì dòng dự kiến tự mất. Dòng nhập từ Lark lấy ngày check-in làm ngày nhận tiền.'));
}

/* Báo cáo tăng trưởng (chủ nhà, 28/12/2026): doanh thu và tỷ lệ lấp đầy theo tháng / quý, tổng thể và từng phòng, so với kỳ trước
   và cùng kỳ năm trước.
   - Doanh thu = gross theo ngày nhận phòng, như chế độ "Ngày ở" (booking huỷ = tiền giữ lại, theo ngày huỷ).
   - Đêm bán: mỗi đêm của booking (trừ booking huỷ / doanh thu 0) tính vào kỳ của đêm đó. Booking nhập từ Lark chỉ có ngày nhận phòng:
     số đêm ước = tiền phòng / giá đêm trung bình của phòng (dưới ~0,6 đêm coi là combo giờ, không tính đêm).
   - Lấp đầy = đêm bán / đêm có thể bán; mỗi phòng tính từ tháng có booking đầu tiên. Giá TB/đêm = doanh thu / số đêm của các booking
     nhận phòng trong kỳ. RevPAR = doanh thu / đêm có thể bán. */
var BC = { ky: 'thang', so: 12, pham: 'tong', nguon: [], chon: '' };
function kyBc(d) {
  d = String(d).slice(0, 10);
  return BC.ky === 'quy' ? d.slice(0, 4) + '-Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1) : d.slice(0, 7);
}
function dauKyBc(k) {
  if (/Q/.test(k)) return k.slice(0, 4) + '-' + ('0' + ((+k.slice(6) - 1) * 3 + 1)).slice(-2) + '-01';
  return k + '-01';
}
function luiKyBc(k, n) {
  var m = phut(dauKyBc(k)), b = BC.ky === 'quy' ? 3 : 1;
  return kyBc(iso(themThang(m, n * b)));
}
function tenKyBc(k) {
  return /Q/.test(k) ? 'Quý ' + k.slice(6) + '/' + k.slice(0, 4) : 'T' + Number(k.slice(5, 7)) + '/' + k.slice(0, 4);
}
function tinhTangTruong() {
  var phong = DL.phong.slice(), gia = {}, dau = {}, uoc = 0, daBan = {};
  /* giá đêm trung bình từng phòng (booking có đủ ngày vào / ra), để ước số đêm cho dòng Lark */
  SO_DL.so.forEach(function (s) {
    var x = tinhSo(s);
    if (x.huy || !(x.gross > 0) || !s.ra) return;
    var n = Math.round((phut(String(s.ra).slice(0, 10)) - phut(String(s.vao).slice(0, 10))) / 1440);
    if (n < 1 || n > 14) return;
    var g = gia[s.phong] || (gia[s.phong] = { t: 0, n: 0 }), t = gia[''] || (gia[''] = { t: 0, n: 0 });
    g.t += x.gross; g.n += n; t.t += x.gross; t.n += n;
  });
  function giaDem(p) { var g = gia[p] && gia[p].n >= 5 ? gia[p] : gia['']; return g && g.n ? g.t / g.n : 600000; }
  var A = {};
  function o(k, p) {
    var a = A[k] || (A[k] = {});
    return a[p] || (a[p] = { dt: 0, nt: 0, dtO: 0, ban: 0, co: 0, demBk: 0, bk: 0, uoc: 0 });
  }
  SO_DL.so.forEach(function (s) {
    var x = tinhSo(s), vao = String(s.vao).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(vao)) return;
    if (!x.huy && x.gross > 0 && s.phong && (!dau[s.phong] || vao < dau[s.phong])) dau[s.phong] = vao;
    if (BC.nguon.length && BC.nguon.indexOf(nhomNguon(s.nguon)) < 0) return;
    if (x.huy && x.daNhan <= 0) return;
    var ngay = x.huy ? String(s.ngayHuy || s.vao).slice(0, 10) : vao, k = kyBc(ngay), p = s.phong || '';
    var cho = p ? [p, ''] : [''];   // tổng thể luôn cộng; phòng chỉ khi biết phòng
    cho.forEach(function (q) { var a = o(k, q); a.dt += x.gross; a.nt += x.net; });   // nt: thực nhận = gross − phí nền tảng − thuế (đơn OTA)
    if (x.huy || !(x.gross > 0)) return;
    var n, laUoc = !s.ra;
    if (s.ra) n = Math.round((phut(String(s.ra).slice(0, 10)) - phut(vao)) / 1440);
    else n = Math.floor(x.gross / giaDem(p) + 0.4);
    if (laUoc) uoc++;
    n = Math.max(0, Math.min(n, 400));
    cho.forEach(function (q) { var a = o(k, q); a.dtO += x.gross; a.demBk += n; a.bk++; if (laUoc) a.uoc++; });
    if (!p) return;
    for (var i = 0, m = phut(vao); i < n; i++, m += 1440) {
      var dem = iso(m), kd = kyBc(dem);
      if (daBan[p + dem]) continue;   // hai booking trùng một đêm (dòng Lark ước + dòng sàn, đổi phòng…): đêm chỉ bán một lần
      daBan[p + dem] = 1;
      o(kd, p).ban++; o(kd, '').ban++;
    }
  });
  /* các kỳ hiển thị: tới kỳ hiện tại; "Tất cả" = từ kỳ có booking đầu tiên */
  var nay = kyBc(homNayIso()), dauNhat = Object.keys(dau).map(function (p) { return dau[p]; }).sort()[0] || homNayIso();
  var ky = [nay];
  while (ky.length < (BC.so || 999) && ky[ky.length - 1] > kyBc(dauNhat)) ky.push(luiKyBc(ky[ky.length - 1], -1));
  /* đêm có thể bán (tính cả kỳ trước của kỳ cũ nhất và cùng kỳ năm trước, để so sánh) */
  var canCo = {};
  ky.forEach(function (k) { canCo[k] = 1; canCo[luiKyBc(k, -1)] = 1; canCo[luiKyBc(k, BC.ky === 'quy' ? -4 : -12)] = 1; });
  Object.keys(canCo).forEach(function (k) {
    var tu = phut(dauKyBc(k)), den = phut(dauKyBc(luiKyBc(k, 1)));
    phong.forEach(function (p) {
      if (!dau[p]) return;
      var batDau = phut(dau[p].slice(0, 8) + '01'), c = 0;
      for (var m = Math.max(tu, batDau); m < den; m += 1440) c++;
      o(k, p).co += c; o(k, '').co += c;
    });
  });
  return { A: A, ky: ky, nay: nay, phong: phong, uoc: uoc, o: o };
}
function gonTr(v) {   // tiền gọn cho bảng báo cáo: 85,4tr · 702k
  v = Math.round(v || 0);
  var a = Math.abs(v);
  return a >= 1e6 ? (v / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace('.', ',') + 'tr' : Math.round(v / 1000) + 'k';
}
function veTangTruong(box, dt) {
  var h = el('div', 'hangDt');
  h.appendChild(el('b', null, 'Kỳ'));
  [['thang', 'Theo tháng'], ['quy', 'Theo quý']].forEach(function (c) {
    h.appendChild(nut(c[1], 'chip' + (BC.ky === c[0] ? ' on' : ''), function () { BC.ky = c[0]; BC.chon = ''; ve(); }));
  });
  [[BC.ky === 'quy' ? 4 : 6, ''], [BC.ky === 'quy' ? 8 : 12, ''], [0, 'Tất cả']].forEach(function (c) {
    var ten = c[1] || c[0] + (BC.ky === 'quy' ? ' quý' : ' tháng');
    h.appendChild(nut(ten, 'chip' + ((BC.so || 0) === c[0] ? ' on' : ''), function () { BC.so = c[0]; ve(); }));
  });
  dt.appendChild(h);
  var hP = el('div', 'hangDt');
  hP.appendChild(el('b', null, 'Xem'));
  [['tong', 'Tổng thể']].concat(DL.phong.map(function (p) { return [p, tenGon(p)]; })).forEach(function (c) {
    hP.appendChild(nut(c[1], 'chip' + (BC.pham === c[0] ? ' on' : ''), function () { BC.pham = c[0]; ve(); }));
  });
  dt.appendChild(hP);
  var hN = el('div', 'hangDt');
  hN.appendChild(el('b', null, 'Nguồn'));
  hN.appendChild(nut('Tất cả', 'chip' + (!BC.nguon.length ? ' on' : ''), function () { BC.nguon = []; ve(); }));
  NHOM_NGUON.forEach(function (n) {
    var on = BC.nguon.indexOf(n) >= 0;
    hN.appendChild(nut(n, 'chip' + (on ? ' on' : ''), function () {
      BC.nguon = on ? BC.nguon.filter(function (x) { return x !== n; }) : BC.nguon.concat([n]);
      ve();
    }));
  });
  dt.appendChild(hN);

  var T = tinhTangTruong(), q = BC.pham === 'tong' ? '' : BC.pham, namTruoc = BC.ky === 'quy' ? -4 : -12;
  if (!BC.chon || T.ky.indexOf(BC.chon) < 0) BC.chon = T.nay;
  function lay(k, p) { return (T.A[k] && T.A[k][p]) || { dt: 0, nt: 0, dtO: 0, ban: 0, co: 0, demBk: 0, bk: 0, uoc: 0 }; }
  function lap(a) { return a.co ? a.ban / a.co : null; }
  function adr(a) { return a.demBk ? a.dtO / a.demBk : null; }
  function phanTram(v) { return v == null ? '—' : Math.round(v * 100) + '%'; }
  function soSanh(moi, cu, laDiem) {
    var td = el('td', 'so');
    if (moi == null || cu == null || (!laDiem && !(cu > 0))) { td.textContent = '—'; return td; }
    var d = laDiem ? (moi - cu) * 100 : (moi - cu) / cu * 100, r = Math.round(d);
    td.textContent = (r > 0 ? '▲ +' : r < 0 ? '▼ ' : '') + r + (laDiem ? ' điểm' : '%');
    if (r) td.className = 'so ' + (r > 0 ? 'tang' : 'giam');
    return td;
  }
  function oSo(v, rong) { var td = el('td', 'so', v); if (rong != null) { var b = el('span', 'thanhBc' + (rong.lap ? ' lap' : rong.nt ? ' nt' : '')); b.style.width = Math.max(2, Math.round(rong.w * 100)) + '%'; td.appendChild(b); } return td; }

  /* ---- tóm tắt kỳ đang chọn */
  var a = lay(BC.chon, q), tr0 = lay(luiKyBc(BC.chon, -1), q), tt = el('div', 'tomTatDt');
  function the(nhan, v, moi, cu, laDiem) {
    var d = el('div');
    d.appendChild(el('small', null, nhan));
    d.appendChild(el('b', null, v));
    if (moi != null && cu != null && (laDiem || cu > 0)) {
      var r = Math.round(laDiem ? (moi - cu) * 100 : (moi - cu) / cu * 100);
      d.appendChild(el('small', r > 0 ? 'tang' : r < 0 ? 'giam' : null, (r > 0 ? '▲ +' : r < 0 ? '▼ ' : '± ') + r + (laDiem ? ' điểm' : '%') + ' so ' + tenKyBc(luiKyBc(BC.chon, -1))));
    }
    tt.appendChild(d);
  }
  box.appendChild(el('h3', 'bc', (q ? tenGon(q) : 'Tổng thể') + ' · ' + tenKyBc(BC.chon) + (BC.chon === T.nay ? ' (đang chạy)' : '')));
  the('Doanh thu (gross)', tien(a.dt), a.dt, tr0.dt);
  the('Thực nhận (sau phí, thuế OTA)', tien(a.nt), a.nt, tr0.nt);
  the('Tỷ lệ lấp đầy', phanTram(lap(a)), lap(a), lap(tr0), true);
  the('Đêm bán / có thể bán', a.ban + ' / ' + a.co);
  the('Giá TB / đêm', adr(a) == null ? '—' : tien(adr(a)), adr(a), adr(tr0));
  the('RevPAR', a.co ? tien(a.dt / a.co) : '—', a.co ? a.dt / a.co : null, tr0.co ? tr0.dt / tr0.co : null);
  the('Booking', String(a.bk), a.bk, tr0.bk);
  box.appendChild(tt);

  /* ---- theo kỳ */
  box.appendChild(el('h3', 'bc', 'Tăng trưởng ' + (BC.ky === 'quy' ? 'theo quý' : 'theo tháng') + ' · ' + (q ? tenGon(q) : 'tổng thể')));
  var maxDt = Math.max.apply(null, T.ky.map(function (k) { return lay(k, q).dt; }).concat([1]));
  var bang = el('div', 'bangDt'), tb = el('table'), th = el('thead'), tr = el('tr'), body = el('tbody');
  var coNamTruoc = T.ky.some(function (k) { return lay(luiKyBc(k, namTruoc), q).dt > 0; });   // chưa đủ 1 năm dữ liệu thì ẩn cột
  [['Kỳ'], ['Doanh thu', 1], ['Thực nhận', 1], ['± kỳ trước', 1], ['Lấp đầy', 1], ['± kỳ trước', 1], ['Đêm bán', 1], ['Giá TB/đêm', 1], ['RevPAR', 1], ['Booking', 1]]
    .concat(coNamTruoc ? [['DT ± cùng kỳ năm trước', 1]] : [])
    .forEach(function (c) { tr.appendChild(el('th', c[1] ? 'so' : null, c[0])); });
  th.appendChild(tr); tb.appendChild(th);
  T.ky.forEach(function (k) {
    var x = lay(k, q), tr1 = lay(luiKyBc(k, -1), q), nt = lay(luiKyBc(k, namTruoc), q), row = el('tr', 'coBam' + (k === BC.chon ? ' chonBc' : ''));
    row.appendChild(el('td', null, tenKyBc(k) + (k === T.nay ? ' *' : '') + (x.uoc ? ' ≈' : '')));
    row.appendChild(oSo(gonTr(x.dt), { w: x.dt / maxDt }));
    row.appendChild(oSo(gonTr(x.nt), { w: Math.max(0, x.nt) / maxDt, nt: true }));
    row.appendChild(soSanh(x.dt, tr1.dt));
    row.appendChild(oSo(phanTram(lap(x)), lap(x) == null ? null : { w: lap(x), lap: true }));
    row.appendChild(soSanh(lap(x), lap(tr1), true));
    row.appendChild(oSo(x.ban + (x.co ? '/' + x.co : '')));
    row.appendChild(oSo(adr(x) == null ? '—' : gonTr(adr(x))));
    row.appendChild(oSo(x.co ? gonTr(x.dt / x.co) : '—'));
    row.appendChild(oSo(String(x.bk)));
    if (coNamTruoc) row.appendChild(soSanh(x.dt, nt.dt));
    row.addEventListener('click', function () { BC.chon = k; ve(); });
    body.appendChild(row);
  });
  tb.appendChild(body); bang.appendChild(tb); box.appendChild(bang);

  /* ---- so sánh các phòng trong kỳ đang chọn */
  box.appendChild(el('h3', 'bc', 'Các phòng · ' + tenKyBc(BC.chon)));
  var bang2 = el('div', 'bangDt'), tb2 = el('table'), th2 = el('thead'), tr2 = el('tr'), body2 = el('tbody');
  [['Phòng'], ['Doanh thu', 1], ['Thực nhận', 1], ['± kỳ trước', 1], ['Lấp đầy', 1], ['± kỳ trước', 1], ['Tỷ trọng DT', 1], ['Đêm bán', 1], ['Giá TB/đêm', 1], ['RevPAR', 1]]
    .forEach(function (c) { tr2.appendChild(el('th', c[1] ? 'so' : null, c[0])); });
  th2.appendChild(tr2); tb2.appendChild(th2);
  var tong = lay(BC.chon, '');
  T.phong.concat(['']).forEach(function (p) {
    var x = lay(BC.chon, p), tr1 = lay(luiKyBc(BC.chon, -1), p), row = el('tr', p ? 'coBam' + (p === q ? ' chonBc' : '') : 'tongBc');
    row.appendChild(el('td', null, p ? tenGon(p) : 'Tổng'));
    row.appendChild(oSo(gonTr(x.dt), p && tong.dt ? { w: x.dt / tong.dt } : null));
    row.appendChild(oSo(gonTr(x.nt)));
    row.appendChild(soSanh(x.dt, tr1.dt));
    row.appendChild(oSo(phanTram(lap(x)), lap(x) == null ? null : { w: lap(x), lap: true }));
    row.appendChild(soSanh(lap(x), lap(tr1), true));
    row.appendChild(oSo(tong.dt ? Math.round(x.dt / tong.dt * 100) + '%' : '—'));
    row.appendChild(oSo(x.ban + (x.co ? '/' + x.co : '')));
    row.appendChild(oSo(adr(x) == null ? '—' : gonTr(adr(x))));
    row.appendChild(oSo(x.co ? gonTr(x.dt / x.co) : '—'));
    if (p) row.addEventListener('click', function () { BC.pham = p; ve(); });
    body2.appendChild(row);
  });
  tb2.appendChild(body2); bang2.appendChild(tb2); box.appendChild(bang2);

  box.appendChild(el('p', 'ghiBc',
    'Bấm một kỳ để xem chi tiết các phòng của kỳ đó; bấm một phòng để xem tăng trưởng riêng phòng đó. ' +
    'Doanh thu tính theo ngày nhận phòng (như sổ "Ngày ở"); thực nhận = doanh thu − phí nền tảng − thuế của đơn OTA (đặt trực tiếp: bằng doanh thu). Lấp đầy = đêm đã bán / đêm có thể bán, mỗi phòng tính từ tháng có booking đầu tiên; ' +
    'kỳ đánh dấu * đang chạy (gồm cả các đêm đã đặt tới cuối kỳ). ' +
    (T.uoc ? 'Kỳ có ≈: có booking nhập từ Lark chỉ ghi ngày nhận phòng, số đêm được ước theo tiền phòng ÷ giá đêm trung bình của phòng. ' : '') +
    (BC.nguon.length ? 'Đang lọc nguồn: ' + BC.nguon.join(', ') + ' (lấp đầy = đêm bán qua nguồn này / tổng đêm có thể bán).' : '')));
}

function bookingChuaVaoSo(ky) {
  var tu = ky.tu < iso(homNay() - 60 * 1440) ? iso(homNay() - 60 * 1440) : ky.tu, da = [], kq = [];
  DL.dong.forEach(function (r) {
    if (!r.bd || da.indexOf(r) >= 0 || !laKhach(r) || docGhi(r.ghiChu).lark) return;
    var ds = dongCuaBooking(r);
    da = da.concat(ds);
    var g = gioKhachCua(ds), ngay = iso(g.vao);
    if (ngay < tu || ngay >= ky.den) return;
    if (SO_DL.so.some(function (s) { return (s.tu === 'Lark' || s.tu === 'OTA') && s.phong === r.phong && String(s.vao).slice(0, 10) === ngay; })) return;
    if (dongSoCuaBooking(r, ds, g)) return;   // dòng Lark / sàn lệch ngày một hôm (khách vào sau 0h) hoặc cùng mã đặt
    kq.push({ r: ds[0], vao: g.vao, ra: g.ra });
  });
  return kq.sort(function (a, b) { return a.vao - b.vao; });
}

function luuView() {
  var ten = prompt('Tên view (vd "Airbnb theo phòng"):');
  if (!ten || !ten.trim()) return;
  var cd = caiDat(), v = { ten: ten.trim().slice(0, 60), loc: { nguon: DT.loc.nguon, phong: DT.loc.phong, hinhThuc: DT.loc.hinhThuc,
    taiKhoan: DT.loc.taiKhoan, tt: DT.loc.tt, nhom: DT.nhom, che: DT.che, tim: DT.tim } };
  var moi = { ho: cd.ho, taiKhoan: cd.taiKhoan, tienMat: cd.tienMat, macDinhCK: cd.macDinhCK, view: (cd.view || []).concat([v]) };
  SO_DL.caiDat = moi;
  DT.view = 'luu' + (moi.view.length - 1);
  ve();
  xepHang(function () { return { hanh: 'caiDat', caiDat: moi }; }, function (kq) { SO_DL.caiDat = kq; });
}
function xoaView(i) {
  var cd = caiDat(), v = (cd.view || [])[i];
  if (!v || !confirm('Xoá view "' + v.ten + '"?')) return;
  var moi = { ho: cd.ho, taiKhoan: cd.taiKhoan, tienMat: cd.tienMat, macDinhCK: cd.macDinhCK, view: cd.view.filter(function (x, j) { return j !== i; }) };
  SO_DL.caiDat = moi;
  apView(VIEW_SAN[0]);
  xepHang(function () { return { hanh: 'caiDat', caiDat: moi }; }, function (kq) { SO_DL.caiDat = kq; });
}

/* ---------------------------------------------------------------- cài đặt + nhập Lark */
function moCaiDatSo() {
  var box = byId('ngang'), cd = caiDat();
  box.textContent = '';
  box.style.setProperty('--mp', '#111111');
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Quay lại', 'nutNho', dongPhu));
  box.appendChild(dau);
  box.appendChild(el('h3', null, '⚙ Cài đặt sổ doanh thu'));
  var f = el('form', 'booking');
  f.noValidate = true;
  box.appendChild(f);
  f.appendChild(el('div', 'nhomTieuDe', 'Hộ kinh doanh (in trên sổ S1a-HKD và phiếu thu)'));
  var h = el('div', 'hang');
  [['ten', 'Tên hộ kinh doanh', 1], ['mst', 'Mã số thuế'], ['daiDien', 'Người đại diện'], ['diaChi', 'Địa chỉ', 1],
    ['diaDiem', 'Địa điểm kinh doanh (để trống = địa chỉ)', 1], ['sdt', 'SĐT'], ['email', 'Email'], ['nganHang', 'Tài khoản ngân hàng (in phiếu thu)', 1]]
    .forEach(function (c) {
      var l = el('label', c[2] ? 'rong' : null, c[1]), i = el('input');
      i.name = c[0]; i.autocomplete = 'off'; i.value = (cd.ho || {})[c[0]] || '';
      l.appendChild(i); h.appendChild(l);
    });
  f.appendChild(h);
  f.appendChild(el('div', 'nhomTieuDe', 'Tài khoản nhận tiền (mỗi dòng một tài khoản, giống lựa chọn "Hình thức thanh toán" bên Lark)'));
  var ta = el('textarea');
  ta.rows = 6; ta.style.width = '100%'; ta.style.font = 'inherit'; ta.style.padding = '8px';
  ta.value = (cd.taiKhoan || []).join('\n');
  f.appendChild(ta);
  var lTm = el('label', null, 'Tài khoản ghi cho tiền mặt'), iTm = el('input');
  iTm.value = cd.tienMat || ''; lTm.appendChild(iTm);
  var lCk = el('label', null, 'Chuyển khoản không chọn tài khoản → ghi'), iCk = el('input');
  iCk.value = cd.macDinhCK || ''; lCk.appendChild(iCk);
  var h2 = el('div', 'hang'); h2.appendChild(lTm); h2.appendChild(lCk); f.appendChild(h2);
  var luu = el('button', 'nutLon', 'Lưu cài đặt');
  luu.type = 'submit';
  f.appendChild(luu);
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var ho = {};
    ['ten', 'mst', 'daiDien', 'diaChi', 'diaDiem', 'sdt', 'email', 'nganHang'].forEach(function (k) { ho[k] = f.elements[k].value.trim(); });
    var moi = { ho: ho, taiKhoan: ta.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), tienMat: iTm.value.trim(),
      macDinhCK: iCk.value.trim(), view: cd.view || [] };
    SO_DL.caiDat = moi;
    xepHang(function () { return { hanh: 'caiDat', caiDat: moi }; }, function (kq) { SO_DL.caiDat = kq; });
    bao('Đã lưu cài đặt', 2500);
    dongPhu();
  });

  var k = el('div', 'khoiSo');
  k.appendChild(el('h4', null, '⇪ Nhập doanh thu từ Lark'));
  k.appendChild(el('p', 'nhoNhe', 'Đọc bảng DOANH THU bên Lark (chỉ đọc, không sửa gì bên Lark) và thêm vào sổ các dòng của năm đã chọn. ' +
    'Bỏ qua dòng do trang này tự gửi sang Lark, dòng đã nhập lần trước và dòng nháp (chú thích bắt đầu bằng "Nháp"); dòng trùng booking của web (cùng phòng, cùng ngày) thì gắn vào booking đó.'));
  var hN = el('div', 'hangDt'), iNam = el('input');
  iNam.type = 'number'; iNam.value = String(new Date(homNay() * 60000).getUTCFullYear()); iNam.style.width = '90px';
  hN.appendChild(el('b', null, 'Năm'));
  hN.appendChild(iNam);
  var kq = el('div');
  hN.appendChild(nut('Xem trước', 'nutNho', function () { nhapLark(+iNam.value, false, kq); }));
  k.appendChild(hN);
  k.appendChild(kq);
  box.appendChild(k);

  var ko = el('div', 'khoiSo');
  ko.appendChild(el('h4', null, '⇪ Nhập đối soát OTA (Airbnb, Agoda)'));
  ko.appendChild(el('p', 'nhoNhe', 'Chọn file CSV: lịch sử chi trả tải ở Airbnb (Thu nhập → Đã thanh toán → Export CSV), hoặc file đối soát Agoda. ' +
    'File chỉ được đọc trên máy này; sổ ghi từng booking theo số của sàn: giá khách trả, phí, thuế khấu trừ và từng lần sàn chi tiền ' +
    '(thay khoản "OTA trả" lấy ngày check-in từ Lark). Xem trước rồi mới ghi; trước khi ghi, Sheet tự sao lưu hai tab sổ.'));
  var iF = el('input'), kqO = el('div');
  iF.type = 'file'; iF.accept = '.csv,text/csv';
  iF.addEventListener('change', function () { var tep = iF.files && iF.files[0]; if (tep) docFileOTA(tep, kqO); });
  ko.appendChild(iF);
  ko.appendChild(kqO);
  box.appendChild(ko);
  byId('phu').hidden = false;
}

/* ---------------------------------------------------------------- đối soát OTA: đọc file trên máy */
function docCSV(t) {
  t = String(t || '').replace(/^\uFEFF/, '');
  var hang = [], o = [], v = '', q = false;
  for (var i = 0; i < t.length; i++) {
    var c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; }
    else if (c === '"') q = true;
    else if (c === ',') { o.push(v); v = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; o.push(v); hang.push(o); o = []; v = ''; }
    else v += c;
  }
  if (v !== '' || o.length) { o.push(v); hang.push(o); }
  return hang.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
}
function soCSV(s) { s = String(s || '').replace(/[^\d.\-]/g, ''); return s ? Math.round(Number(s)) || 0 : 0; }
function phongTheoSo(v) {
  v = String(v || '').trim();
  if (DL.phong.indexOf(v) >= 0) return v;
  var so3 = (v.match(/\d{3}/) || [''])[0];
  return (so3 && DL.phong.filter(function (p) { return p.indexOf(so3) >= 0; })[0]) || '';
}
// CSV lịch sử chi trả Airbnb: dòng "Payout" đứng trước các dòng (Reservation, Resolution…) của lần chi đó.
// Ngày nhận = ngày Airbnb gửi (cột Date): tiền về tài khoản ngay ngày đó (chủ nhà xác nhận 26/12/2026), "Arriving by date" chỉ là hạn chậm nhất.
function otaTuAirbnb(hang) {
  var dau = hang[0].map(function (x) { return String(x).trim(); });
  function cot(r, ten) { var i = dau.indexOf(ten); return i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim(); }
  var cotThue = dau.filter(function (t) { return /withh?eld|khấu trừ/i.test(t); });
  function ngay(s) { var m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) : ''; }
  var bk = {}, thuTu = [], chi = null, khongMa = 0;
  hang.slice(1).forEach(function (r) {
    var loai = cot(r, 'Type');
    if (loai === 'Payout') { chi = { gui: ngay(cot(r, 'Date')), ve: ngay(cot(r, 'Arriving by date')), ma: cot(r, 'Reference code') }; return; }
    var ma = cot(r, 'Confirmation code');
    if (!ma) { if (soCSV(cot(r, 'Amount'))) khongMa++; return; }
    var b = bk[ma];
    if (!b) {
      var sk = soCSV(cot(r, 'Adults')) + soCSV(cot(r, 'Children'));
      b = bk[ma] = { ma: ma, tin: cot(r, 'Listing'), vao: ngay(cot(r, 'Start date')), ra: ngay(cot(r, 'End date')), khach: cot(r, 'Guest'),
        soKhach: sk ? String(sk) : '', gross: 0, phi: 0, thue: 0, chi: [], tt: '' };
      thuTu.push(ma);
    }
    // Dòng đầu của booking có thể là khoản phụ thu (Resolution) thiếu thông tin: điền từ dòng sau.
    if (!b.tin) b.tin = cot(r, 'Listing');
    if (!b.vao) { b.vao = ngay(cot(r, 'Start date')); b.ra = ngay(cot(r, 'End date')); }
    if (!b.khach) b.khach = cot(r, 'Guest');
    if (!b.soKhach) { var sk2 = soCSV(cot(r, 'Adults')) + soCSV(cot(r, 'Children')); b.soKhach = sk2 ? String(sk2) : ''; }
    if (/cancel/i.test(cot(r, 'Booking status'))) b.tt = 'huy';
    b.gross += soCSV(cot(r, 'Gross earnings'));
    b.phi += soCSV(cot(r, 'Service fee')) + soCSV(cot(r, 'Fast pay fee'));
    cotThue.forEach(function (t) { b.thue += Math.abs(soCSV(cot(r, t))); });
    var tienV = soCSV(cot(r, 'Amount')), gui = (chi && chi.gui) || ngay(cot(r, 'Date'));
    if (tienV) b.chi.push({ ngay: gui, soTien: tienV,
      ghi: 'Airbnb ' + (loai === 'Reservation' ? 'chi' : loai) + ' gửi ' + ngayVN(gui) + (chi && chi.ma ? ' · mã chi ' + chi.ma : '') });
  });
  var ds = thuTu.map(function (m) {
    var b = bk[m];
    if (b.tt === 'huy') b.ghiChu = b.chi.reduce(function (a, c) { return a + c.soTien; }, 0) > 0 ? 'Khách huỷ, Airbnb vẫn trả theo chính sách huỷ' : 'Khách huỷ';
    return b;
  });
  return { nguon: 'Airbnb', ds: ds, khongMa: khongMa };
}
// File đối soát dạng bảng (Agoda…): Nguồn, Mã đặt, Mã trong sổ, Phòng, Check-in, Check-out, Khách, Số khách, Doanh thu,
// Phí nền tảng, Thuế khấu trừ, Chi trả ("yyyy-mm-dd|số tiền|ghi chú; …"), Ghi chú.
function otaTuBang(hang) {
  var dau = hang[0].map(function (x) { return String(x).trim(); });
  function cot(r, ten) { var i = dau.indexOf(ten); return i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim(); }
  var nguon = {}, ds = hang.slice(1).map(function (r) {
    nguon[nhomNguon(cot(r, 'Nguồn'))] = true;
    return { ma: cot(r, 'Mã đặt'), maCu: cot(r, 'Mã trong sổ'), phong: phongTheoSo(cot(r, 'Phòng')), vao: cot(r, 'Check-in'), ra: cot(r, 'Check-out'),
      khach: cot(r, 'Khách'), soKhach: cot(r, 'Số khách'), gross: soCSV(cot(r, 'Doanh thu')), phi: soCSV(cot(r, 'Phí nền tảng')),
      thue: soCSV(cot(r, 'Thuế khấu trừ')), ghiChu: cot(r, 'Ghi chú'),
      chi: cot(r, 'Chi trả').split(';').map(function (x) {
        var p = x.split('|');
        return { ngay: String(p[0] || '').trim(), soTien: soCSV(p[1]), ghi: String(p.slice(2).join('|') || '').trim() };
      }).filter(function (c) { return c.ngay && c.soTien; }) };
  });
  var n = Object.keys(nguon);
  if (n.length !== 1 || NGUON_OTA.indexOf(n[0]) < 0) throw new Error('Cột "Nguồn" phải là một sàn (Agoda, Airbnb, Booking.com, Go2joy) cho cả file.');
  return { nguon: n[0], ds: ds, khongMa: 0 };
}
function docFileOTA(tep, hop) {
  hop.textContent = '';
  if (tep.size > 5 * 1024 * 1024) { hop.appendChild(el('p', 'loiForm', 'File lớn quá 5 MB.')); return; }
  var fr = new FileReader();
  fr.onload = function () {
    var f;
    try {
      var hang = docCSV(fr.result);
      if (hang.length < 2) throw new Error('File không có dòng nào.');
      var dau = hang[0].map(function (x) { return String(x).trim(); });
      if (dau.indexOf('Confirmation code') >= 0 && dau.indexOf('Gross earnings') >= 0) f = otaTuAirbnb(hang);
      else if (dau.indexOf('Mã đặt') >= 0 && dau.indexOf('Doanh thu') >= 0) f = otaTuBang(hang);
      else throw new Error('Không nhận ra file. Cần file CSV lịch sử chi trả của Airbnb, hoặc file đối soát có cột "Mã đặt", "Doanh thu".');
    } catch (e) { hop.appendChild(el('p', 'loiForm', e.message)); return; }
    veNhapOTA(f, hop, tep.name);
  };
  fr.onerror = function () { hop.appendChild(el('p', 'loiForm', 'Không đọc được file.')); };
  fr.readAsText(tep);
}
function veNhapOTA(f, hop, ten) {
  hop.textContent = '';
  function hangO() { var h = el('div', 'hangDt'); h.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0'; return h; }
  var cd = caiDat(), luu = (SO_DL && SO_DL.otaPhong) || {}, chon = {};
  hop.appendChild(el('p', 'nhoNhe', ten + ': ' + f.ds.length + ' booking ' + f.nguon + (f.khongMa ? ' · ' + f.khongMa + ' dòng tiền không có mã booking (không nhập)' : '') + '.'));
  var tin = [];
  f.ds.forEach(function (b) { if (b.tin && tin.indexOf(b.tin) < 0) tin.push(b.tin); });
  if (tin.length) {
    hop.appendChild(el('div', 'nhoNhe', 'Tin đăng Airbnb là phòng nào:'));
    tin.forEach(function (t) {
      var h = hangO(), s = el('select');
      s.appendChild(el('option', null, '— chọn phòng —')).value = '';
      DL.phong.forEach(function (p) { s.appendChild(el('option', null, tenGon(p))).value = p; });
      s.value = luu[t] || '';
      chon[t] = s;
      h.appendChild(el('span', null, t + ' (' + f.ds.filter(function (b) { return b.tin === t; }).length + ')'));
      h.appendChild(s);
      hop.appendChild(h);
    });
  }
  // Tài khoản nhận tiền của sàn: mặc định là tài khoản hay dùng nhất ở các khoản "OTA trả" của sàn này.
  var hay = tkHayCuaSan(f.nguon);
  var hT = hangO(), sTk = el('select');
  sTk.appendChild(el('option', null, '(giữ như trong sổ)')).value = '';
  (cd.taiKhoan || []).forEach(function (t) { sTk.appendChild(el('option', null, t)).value = t; });
  sTk.value = hay && (cd.taiKhoan || []).indexOf(hay) >= 0 ? hay : '';
  hT.appendChild(el('b', null, 'Tiền ' + f.nguon + ' về tài khoản'));
  hT.appendChild(sTk);
  hop.appendChild(hT);
  var cTong = null;
  if (f.nguon === 'Airbnb') {
    var l = el('label', 'nhoNhe');
    cTong = el('input'); cTong.type = 'checkbox'; cTong.checked = true;
    l.appendChild(cTong);
    l.appendChild(document.createTextNode(' Xoá các dòng "Tổng doanh thu" Airbnb theo tháng nhập từ Lark (file đã có từng booking); sau này nhập Lark sẽ bỏ qua dòng tổng Airbnb.'));
    hop.appendChild(l);
  }
  var kq = el('div');
  function goi(ghi) {
    var map = {}, thieu = [];
    tin.forEach(function (t) { map[t] = chon[t].value; if (!map[t]) thieu.push(t); });
    if (thieu.length) { kq.textContent = ''; kq.appendChild(el('p', 'loiForm', 'Chọn phòng cho: ' + thieu.join(', '))); return; }
    var ds = f.ds.map(function (b) {
      return { ma: b.ma, maCu: b.maCu || '', phong: b.tin ? map[b.tin] : b.phong, vao: b.vao, ra: b.ra, khach: b.khach, soKhach: b.soKhach,
        gross: b.gross, phi: b.phi, thue: b.thue, ghiChu: b.ghiChu || '', chi: b.chi };
    });
    kq.textContent = '';
    kq.appendChild(el('p', 'nhoNhe', ghi ? '⏳ Đang ghi vào sổ…' : '⏳ Đang so với sổ…'));
    goiApi({ hanh: 'nhapOTA', nguon: f.nguon, ds: ds, ghi: ghi, taiKhoan: sTk.value, thayTong: !!(cTong && cTong.checked), otaPhong: tin.length ? map : null })
      .then(function (q) { veKqOTA(q, kq, function () { goi(true); }); }, function (e) { kq.textContent = ''; kq.appendChild(el('p', 'loiForm', 'Chưa nhập được: ' + e.message)); });
  }
  hop.appendChild(nut('Xem trước', 'nutNho', function () { goi(false); }));
  hop.appendChild(kq);
}
function veKqOTA(q, hop, ghiTiep) {
  hop.textContent = '';
  var bo = [q.boQua ? q.boQua + ' booking huỷ không có đồng nào' : '', q.thieuPhong ? q.thieuPhong + ' booking không rõ phòng' : '',
    q.giuTong ? q.giuTong + ' dòng tổng có khoản tự nhập (giữ lại)' : ''].filter(Boolean);
  hop.appendChild(el('p', q.ghi ? 'trongOk' : 'nhoNhe', (q.ghi ? '✓ Đã ghi: ' : 'Sẽ ') + 'sửa ' + q.capNhat + ' booking đã có, thêm ' + q.moi + ' booking mới' +
    (q.xoaTong ? ', xoá ' + q.xoaTong + ' dòng tổng tháng từ Lark (' + tien(q.xoaTongTien) + ')' : '') + (bo.length ? '. Bỏ qua: ' + bo.join(', ') : '') + '.'));
  hop.appendChild(el('p', 'nhoNhe', 'Doanh thu (giá khách trả) của các booking này: ' + tien(q.grossCu + q.xoaTongTien) + ' → ' + tien(q.grossMoi) +
    '. Tiền ' + q.nguon + ' đã chi: ' + tien(q.nhanCu + q.xoaTongNhan) + ' → ' + tien(q.nhanMoi) +
    (q.chuaChi ? '. Còn chờ sàn chi: ' + q.chuaChi + ' booking (' + tien(q.conPhaiThu) + ')' : '') +
    (q.thuTay ? '. Giữ nguyên ' + q.thuTay + ' khoản bạn tự nhập trên trang' : '') + '.'));
  if (!q.ghi) {
    (q.mau || []).forEach(function (m) {
      hop.appendChild(el('div', 'nhoNhe', ngayVN(m[0]) + ' · ' + m[1] + ' · ' + m[2] + ' · ' + (m[3] == null ? 'mới ' : tien(m[3]) + ' → ') + tien(m[4]) +
        ' · đã chi ' + (m[5] == null ? '' : tien(m[5]) + ' → ') + tien(m[6]) + (m[7] ? ' (lần cuối ' + ngayVN(m[7]) + ')' : ' (chưa chi)')));
    });
    if (q.capNhat || q.moi || q.xoaTong) hop.appendChild(nut('Ghi vào sổ', 'nutLon', ghiTiep));
  } else {
    if (q.saoLuu) hop.appendChild(el('p', 'nhoNhe', 'Bản sao lưu trước khi ghi: tab ẩn "' + q.saoLuu + ' · …" trong Sheet.'));
    SO_DL = null;
    taiSo(true).then(function () { if (CHON === 'tien') ve(); });
  }
}
function nhapLark(nam, ghi, hop) {
  hop.textContent = '';
  hop.appendChild(el('p', 'nhoNhe', ghi ? '⏳ Đang nhập…' : '⏳ Đang đọc Lark…'));
  goiApi({ hanh: 'nhapLark', nam: nam, ghi: ghi }).then(function (q) {
    hop.textContent = '';
    hop.appendChild(el('p', ghi ? 'trongOk' : 'nhoNhe', (ghi ? '✓ Đã nhập ' : 'Sẽ nhập ') + q.moi + ' dòng năm ' + q.nam + ' (' + tien(q.tien) + ')' +
      (q.ghep ? ', gắn ' + q.ghep + ' dòng vào booking đã có trên web' : '') + '. Bỏ qua: ' + q.cuaWeb + ' dòng web tự gửi, ' + q.daCo + ' dòng đã nhập trước' +
      (q.nhap ? ', ' + q.nhap + ' dòng nháp (chú thích bắt đầu bằng "Nháp")' : '') +
      (q.tongAirbnb ? ', ' + q.tongAirbnb + ' dòng tổng Airbnb (sổ đã có từng booking từ file Airbnb)' : '') + (q.loi ? ', ' + q.loi + ' dòng không có ngày' : '') + '.'));
    if (!ghi) {
      (q.mau || []).forEach(function (m) { hop.appendChild(el('div', 'nhoNhe', ngayVN(m[0]) + ' · ' + m[1] + ' · ' + m[2] + ' · ' + tien(m[3]) + (m[4] ? ' · ' + m[4] : ''))); });
      if (q.moi || q.ghep) hop.appendChild(nut('Nhập ' + q.moi + ' dòng vào sổ', 'nutLon', function () { nhapLark(nam, true, hop); }));
    } else {
      SO_DL = null;
      taiSo(true).then(function () { if (CHON === 'tien') ve(); });
    }
  }, function (e) { hop.textContent = ''; hop.appendChild(el('p', 'loiForm', 'Chưa đọc được Lark: ' + e.message)); });
}

/* ---------------------------------------------------------------- Excel (.xlsx tự tạo trên máy, không qua Drive) */
var CRC_BANG = (function () {
  var t = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC_BANG[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function utf8(s) { return new TextEncoder().encode(s); }
/* Zip không nén (đủ cho file Excel vài trăm KB). tep = [{ ten, du: Uint8Array }] */
function taoZip(tep) {
  var phan = [], muc = [], viTri = 0;
  tep.forEach(function (f) {
    var ten = utf8(f.ten), crc = crc32(f.du), n = f.du.length, h = new DataView(new ArrayBuffer(30)), m = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x5B8E, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true);
    h.setUint16(26, ten.length, true); h.setUint16(28, 0, true);
    m.setUint32(0, 0x02014b50, true); m.setUint16(4, 20, true); m.setUint16(6, 20, true); m.setUint16(8, 0x0800, true); m.setUint16(10, 0, true);
    m.setUint16(12, 0, true); m.setUint16(14, 0x5B8E, true); m.setUint32(16, crc, true); m.setUint32(20, n, true); m.setUint32(24, n, true);
    m.setUint16(28, ten.length, true); m.setUint32(42, viTri, true);
    phan.push(h, ten, f.du);
    muc.push(m, ten);
    viTri += 30 + ten.length + n;
  });
  var coMuc = muc.reduce(function (a, x) { return a + x.byteLength; }, 0), het = new DataView(new ArrayBuffer(22));
  het.setUint32(0, 0x06054b50, true); het.setUint16(8, tep.length, true); het.setUint16(10, tep.length, true);
  het.setUint32(12, coMuc, true); het.setUint32(16, viTri, true);
  return new Blob(phan.concat(muc, [het]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xmlE(s) { return String(s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); }
function tenCot(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
/* Kiểu ô: 1 đậm · 2 nghiêng · 3 tiêu đề · 4 giữa · 5 tiêu đề bảng · 6 ô chữ · 7 ô giữa · 8 ô tiền · 9 tổng (chữ) · 10 tổng (tiền)
   · 11 nghiêng phải · 12 nghiêng nhỏ giữa · 13 đậm giữa · 14 nghiêng giữa có viền · 15 nghiêng giữa */
var XLSX_KIEU = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="5">' +
  '<font><sz val="12"/><name val="Times New Roman"/></font><font><b/><sz val="12"/><name val="Times New Roman"/></font>' +
  '<font><i/><sz val="12"/><name val="Times New Roman"/></font><font><b/><sz val="14"/><name val="Times New Roman"/></font>' +
  '<font><i/><sz val="10"/><name val="Times New Roman"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEFEFEF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left>' +
  '<right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="16">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>' +
  '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf>' +
  '</cellXfs></styleSheet>';
/* dong: mảng hàng, mỗi ô là giá trị hoặc { v, s }. tc = { rong: [độ rộng cột], gop: ['A5:C5'], cao: { số hàng: chiều cao }, ngang, luoi } */
function taoXlsx(tenSheet, dong, tc) {
  tc = tc || {};
  var hang = dong.map(function (d, i) {
    var cao = tc.cao && tc.cao[i + 1] ? ' ht="' + tc.cao[i + 1] + '" customHeight="1"' : '';
    return '<row r="' + (i + 1) + '"' + cao + '>' + d.map(function (o, j) {
      if (o == null) return '';
      if (typeof o !== 'object') o = { v: o };
      var ref = tenCot(j) + (i + 1), s = o.s ? ' s="' + o.s + '"' : '';
      if (o.v === '' || o.v == null) return o.s ? '<c r="' + ref + '"' + s + '/>' : '';
      if (typeof o.v === 'number') return '<c r="' + ref + '"' + s + '><v>' + o.v + '</v></c>';
      return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xmlE(o.v) + '</t></is></c>';
    }).join('') + '</row>';
  }).join('');
  var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"' + (tc.luoi === false ? ' showGridLines="0"' : '') + '/></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="16"/>' +
    (tc.rong ? '<cols>' + tc.rong.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' : '') +
    '<sheetData>' + hang + '</sheetData>' +
    (tc.gop && tc.gop.length ? '<mergeCells count="' + tc.gop.length + '">' + tc.gop.map(function (g) { return '<mergeCell ref="' + g + '"/>'; }).join('') + '</mergeCells>' : '') +
    '<pageMargins left="0.7" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="' + (tc.ngang ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/></worksheet>';
  var ten = xmlE(String(tenSheet).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31));
  return taoZip([
    { ten: '[Content_Types].xml', du: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>') },
    { ten: '_rels/.rels', du: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') },
    { ten: 'xl/workbook.xml', du: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + ten + '" sheetId="1" r:id="rId1"/></sheets></workbook>') },
    { ten: 'xl/_rels/workbook.xml.rels', du: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') },
    { ten: 'xl/styles.xml', du: utf8(XLSX_KIEU) },
    { ten: 'xl/worksheets/sheet1.xml', du: utf8(sheet) },
  ]);
}
function taiVe(blob, ten) {
  var a = el('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = ten;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
}
function tenFile(s) { return String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }

function xuatExcelBang(ky, ds) {
  var o = DT.che === 'o', dong = [], s5 = function (v) { return { v: v, s: 6 }; }, s8 = function (v) { return { v: v, s: 8 }; };
  dong.push([{ v: 'Doanh thu Monaca · ' + ky.ten + ' · ' + (o ? 'theo ngày ở' : 'theo ngày nhận tiền'), s: 1 }]);
  dong.push([{ v: 'Xuất lúc ' + ngayVN(isoNay()) + (DT.view ? ' · view ' + ((VIEW_SAN.filter(function (v) { return v.id === DT.view; })[0] || {}).ten || '') : ''), s: 2 }]);
  var dau = o ? ['Ngày ở', 'Ngày ra', 'Phòng', 'Khách', 'SĐT', 'Nguồn', 'Mã đặt', 'Doanh thu (gross)', 'Phí nền tảng', 'Thuế khấu trừ', 'Thực nhận', 'Đã nhận', 'Còn phải thu', 'Ngày đặt (nhận cọc)', 'Tài khoản', 'Trạng thái', 'Chứng từ']
    : ['Ngày tiền', 'Loại', 'Số tiền', 'Hình thức', 'Tài khoản', 'Phòng', 'Khách', 'Nguồn', 'Ngày ở', 'Ghi chú', 'Chứng từ'];
  dong.push(dau.map(function (v) { return { v: v, s: 5 }; }));
  var tong = [0, 0, 0, 0, 0, 0];
  ds.forEach(function (d) {
    var s = d.s || {};
    if (o) {
      var x = d.x;
      tong[0] += x.gross; tong[1] += x.phi; tong[2] += x.thue; tong[3] += x.net; tong[4] += x.daNhan; tong[5] += Math.max(x.phaiThu, 0);
      dong.push([s5(ngayVN(d.ngay)), s5(ngayVN(s.ra)), s5(tenGon(s.phong)), s5(s.khach || s.hoTen), s5(s.sdt), s5(s.nguon), s5(s.maDat),
        s8(x.gross), s8(x.phi), s8(x.thue), s8(x.net), s8(x.daNhan), s8(Math.max(x.phaiThu, 0)), s5(ngayVN(x.ngayDat)), s5(x.tk.join(', ')),
        s5(ttSo(s, x)[1]), s5(x.ds.length ? (x.thieuCT ? 'thiếu' : 'đủ') : '')]);
    } else {
      var t = d.t;
      tong[0] += d.tien;
      dong.push([s5(ngayVN(t.ngay)), s5(nhanLoaiDong(d)), s8(d.tien), s5(t.hinhThuc), s5(tkCuaKhoan(t)), s5(tenGon(s.phong || '')), s5(s.khach || s.hoTen),
        s5(s.nguon), s5(ngayVN(s.vao)), s5(t.ghi), s5(docFile(t.file).map(function (f) { return f.url; }).join(' '))]);
    }
  });
  if (o) dong.push([{ v: 'Tổng cộng', s: 9 }, { s: 9 }, { s: 9 }, { s: 9 }, { s: 9 }, { s: 9 }, { s: 9 }].concat(tong.map(function (v) { return { v: v, s: 10 }; }), [{ s: 9 }, { s: 9 }, { s: 9 }, { s: 9 }]));
  else dong.push([{ v: 'Tổng cộng', s: 9 }, { s: 9 }, { v: tong[0], s: 10 }].concat([1, 2, 3, 4, 5, 6, 7, 8].map(function () { return { s: 9 }; })));
  var rong = o ? [11, 11, 18, 22, 13, 13, 14, 14, 12, 12, 14, 14, 13, 13, 20, 16, 9] : [11, 12, 14, 13, 18, 18, 22, 13, 11, 24, 30];
  taiVe(taoXlsx('Doanh thu', dong, { rong: rong, ngang: true }), tenFile('Doanh thu Monaca ' + ky.ten + (o ? '' : ' (dòng tiền)') + '.xlsx'));
}

/* ---------------------------------------------------------------- Sổ S1a-HKD (Thông tư 152/2025/TT-BTC) */
/* Dòng sổ: [ngày yyyy-mm-dd, diễn giải, số tiền]. Mỗi booking một dòng theo ngày check-in, số tiền = doanh thu gộp (khách trả,
   chưa trừ phí OTA); booking huỷ có giữ tiền: tiền giữ lại, theo ngày huỷ. Không ghi tên khách lên sổ. */
function dongS1a(ky, chiLoc) {
  var luu = DT.che;
  DT.che = 'o';
  var ds = dongDoanhThu(ky, chiLoc ? false : 'o');
  DT.che = luu;
  return ds.map(function (d) {
    var s = d.s || {}, nguon = s.nguon ? ' (' + (s.tu === 'Lark' ? nhomNguon(s.nguon) : s.nguon) + ')' : '';
    var mo = moTaBooking(s, s.tu === 'Lark' && !s.ra);
    if (d.x.huy) return [d.ngay, ('Tiền cọc giữ lại khi khách huỷ' + (mo ? ', ' + mo : '')) + nguon, d.x.gross];
    return [d.ngay, ('Dịch vụ lưu trú ' + mo).trim() + nguon, d.x.gross];
  }).filter(function (d) { return d[2]; });
}
function moS1a(ky) {
  var box = byId('ngang'), ho = caiDat().ho || {};
  box.textContent = '';
  box.style.setProperty('--mp', '#111111');
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('← Quay lại', 'nutNho', dongPhu));
  box.appendChild(dau);
  box.appendChild(el('h3', null, '📒 Sổ S1a-HKD · ' + ky.ten));
  box.appendChild(el('p', 'nhoNhe', 'Sổ doanh thu bán hàng hoá, dịch vụ (mẫu S1a-HKD, Thông tư 152/2025/TT-BTC) cho hộ kinh doanh không phải nộp thuế GTGT, TNCN. ' +
    'Sổ chỉ ghi ngày, diễn giải, số tiền, không ghi tên khách. Nên xuất sau khi hết kỳ để đủ số liệu.'));
  if (!ho.ten || !ho.mst || !ho.diaChi) {
    var cb = el('p', 'canhBao', 'Chưa có đủ tên hộ kinh doanh, mã số thuế, địa chỉ để in đầu sổ. ');
    cb.appendChild(nut('Điền trong Cài đặt', 'nutNho', moCaiDatSo));
    box.appendChild(cb);
  }
  var chiLoc = false, xem = el('div', 'khoiSo');
  function veLai() {
    var ds = dongS1a(ky, chiLoc), tong = ds.reduce(function (a, d) { return a + d[2]; }, 0);
    xem.textContent = '';
    xem.appendChild(el('b', null, ds.length + ' dòng · tổng ' + tien(tong)));
    ds.slice(0, 6).forEach(function (d) { xem.appendChild(el('div', 'nhoNhe', ngayVN(d[0]) + ' · ' + d[1] + ' · ' + tien(d[2]))); });
    if (ds.length > 6) xem.appendChild(el('div', 'nhoNhe', '… và ' + (ds.length - 6) + ' dòng nữa'));
  }
  var f = el('form', 'booking');
  box.appendChild(f);
  f.appendChild(el('p', 'nhoNhe', 'Mỗi booking một dòng theo ngày check-in, số tiền là doanh thu gộp khách trả (OTA: chưa trừ phí, thuế nền tảng). ' +
    'Booking huỷ có giữ tiền cọc: ghi số tiền giữ lại theo ngày huỷ.'));
  var lc = el('label', 'oChon'), ic = el('input');
  ic.type = 'checkbox';
  ic.addEventListener('change', function () { chiLoc = ic.checked; veLai(); });
  lc.appendChild(ic);
  lc.appendChild(document.createTextNode('Chỉ các dòng theo bộ lọc đang chọn (mặc định: tất cả doanh thu trong kỳ)'));
  f.appendChild(lc);
  f.appendChild(xem);
  f.appendChild(nut('⬇ Tải Excel S1a-HKD', 'nutLon', function () { taiS1a(ky, dongS1a(ky, chiLoc)); }));
  f.appendChild(nut('🖨 In / lưu PDF', 'nutLon phu2', function () { inS1a(ky, dongS1a(ky, chiLoc)); }));
  veLai();
  byId('phu').hidden = false;
}
function dauS1a(ky) {
  var ho = caiDat().ho || {}, ch = '……………………';
  return { ten: ho.ten || ch, diaChi: ho.diaChi || ch, mst: ho.mst || ch, diaDiem: ho.diaDiem || ho.diaChi || ch, daiDien: ho.daiDien || '', ky: ky.ten };
}
function taiS1a(ky, ds) {
  var h = dauS1a(ky), tong = ds.reduce(function (a, d) { return a + d[2]; }, 0), n = new Date(homNay() * 60000);
  var dong = [
    [{ v: 'HỘ, CÁ NHÂN KINH DOANH: ' + h.ten, s: 1 }, '', { v: 'Mẫu số S1a-HKD', s: 13 }],
    [{ v: 'Địa chỉ: ' + h.diaChi, s: 1 }, '', { v: '(Kèm theo Thông tư số 152/2025/TT-BTC ngày 31 tháng 12 năm 2025 của Bộ trưởng Bộ Tài chính)', s: 12 }],
    [{ v: 'Mã số thuế: ' + h.mst, s: 1 }],
    [],
    [{ v: 'SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ', s: 3 }],
    [{ v: 'Địa điểm kinh doanh: ' + h.diaDiem, s: 4 }],
    [{ v: 'Kỳ kê khai: ' + h.ky, s: 4 }],
    ['', '', { v: 'Đơn vị tính: VNĐ', s: 11 }],
    [{ v: 'Ngày tháng', s: 5 }, { v: 'Diễn giải', s: 5 }, { v: 'Số tiền', s: 5 }],
    [{ v: 'A', s: 14 }, { v: 'B', s: 14 }, { v: '1', s: 14 }],
  ];
  (ds.length ? ds : [['', 'Không phát sinh doanh thu trong kỳ', 0]]).forEach(function (d) {
    dong.push([{ v: ngayVN(d[0]), s: 7 }, { v: d[1], s: 6 }, { v: d[2], s: 8 }]);
  });
  dong.push([{ s: 9 }, { v: 'Tổng cộng', s: 9 }, { v: tong, s: 10 }]);
  dong.push([]);
  dong.push(['', '', { v: 'Ngày ' + pad(n.getUTCDate()) + ' tháng ' + pad(n.getUTCMonth() + 1) + ' năm ' + n.getUTCFullYear(), s: 15 }]);
  dong.push(['', '', { v: 'NGƯỜI ĐẠI DIỆN HỘ KINH DOANH/CÁ NHÂN KINH DOANH', s: 13 }]);
  dong.push(['', '', { v: '(Ký, họ tên, đóng dấu nếu có)', s: 15 }]);
  dong.push([], [], []);
  dong.push(['', '', { v: h.daiDien, s: 13 }]);
  taiVe(taoXlsx('S1a-HKD', dong, { rong: [14, 62, 22], gop: ['A5:C5', 'A6:C6', 'A7:C7'], cao: { 2: 42, 16: 32 }, luoi: false }),
    tenFile('S1a-HKD ' + ky.ten + '.xlsx'));
}
var CSS_IN = 'body{font:13pt "Times New Roman",serif;color:#000;margin:18mm 14mm}table{border-collapse:collapse;width:100%}' +
  '.dau td{vertical-align:top;padding:1px 0}.bang th,.bang td{border:1px solid #000;padding:4px 6px}.bang th{background:#eee}' +
  '.so{text-align:right;white-space:nowrap}.giua{text-align:center}h2{text-align:center;margin:14px 0 4px;font-size:15pt}' +
  '.ky{text-align:center;margin:2px 0}.ky2{text-align:right;font-style:italic;margin:6px 0 4px}.ky3{width:45%;margin-left:55%;text-align:center;margin-top:18px}' +
  '.nho{font-size:10pt;font-style:italic}@page{size:A4;margin:0}@media print{button{display:none}}';
function inTrang(tieuDe, html) {
  var w = window.open('', '_blank');
  if (!w) { bao('Trình duyệt chặn cửa sổ in. Cho phép mở cửa sổ mới rồi bấm lại.', 6000); return; }
  w.document.write('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(tieuDe) +
    '</title><style>' + CSS_IN + '</style></head><body><button onclick="window.print()" style="font:15px sans-serif;padding:8px 14px;margin-bottom:12px">🖨 In / Lưu PDF</button>' +
    html + '</body></html>');
  w.document.close();
  setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 400);
}
function inS1a(ky, ds) {
  var h = dauS1a(ky), tong = ds.reduce(function (a, d) { return a + d[2]; }, 0), n = new Date(homNay() * 60000);
  var html = '<table class="dau"><tr><td><b>HỘ, CÁ NHÂN KINH DOANH: ' + esc(h.ten) + '</b><br>Địa chỉ: ' + esc(h.diaChi) + '<br>Mã số thuế: ' + esc(h.mst) +
    '</td><td class="giua" style="width:38%"><b>Mẫu số S1a-HKD</b><br><span class="nho">(Kèm theo Thông tư số 152/2025/TT-BTC ngày 31 tháng 12 năm 2025 của Bộ trưởng Bộ Tài chính)</span></td></tr></table>' +
    '<h2>SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ</h2><p class="ky">Địa điểm kinh doanh: ' + esc(h.diaDiem) + '</p><p class="ky">Kỳ kê khai: ' + esc(h.ky) + '</p>' +
    '<p class="ky2">Đơn vị tính: VNĐ</p><table class="bang"><tr><th style="width:16%">Ngày tháng</th><th>Diễn giải</th><th style="width:20%">Số tiền</th></tr>' +
    '<tr><td class="giua"><i>A</i></td><td class="giua"><i>B</i></td><td class="giua"><i>1</i></td></tr>' +
    (ds.length ? ds : [['', 'Không phát sinh doanh thu trong kỳ', 0]]).map(function (d) {
      return '<tr><td class="giua">' + esc(ngayVN(d[0])) + '</td><td>' + esc(d[1]) + '</td><td class="so">' + esc(d[2].toLocaleString('vi-VN')) + '</td></tr>';
    }).join('') +
    '<tr><td></td><td class="giua"><b>Tổng cộng</b></td><td class="so"><b>' + tong.toLocaleString('vi-VN') + '</b></td></tr></table>' +
    '<div class="ky3"><i>Ngày ' + pad(n.getUTCDate()) + ' tháng ' + pad(n.getUTCMonth() + 1) + ' năm ' + n.getUTCFullYear() + '</i><br><b>NGƯỜI ĐẠI DIỆN HỘ KINH DOANH/CÁ NHÂN KINH DOANH</b><br>' +
    '<i>(Ký, họ tên, đóng dấu nếu có)</i><br><br><br><br><b>' + esc(h.daiDien) + '</b></div>';
  inTrang('S1a-HKD ' + ky.ten, html);
}

/* ---------------------------------------------------------------- phiếu thu */
function docBaSo(n, du) {
  var so = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  var tr = Math.floor(n / 100), ch = Math.floor(n % 100 / 10), dv = n % 10, kq = [];
  if (tr || du) kq.push(so[tr] + ' trăm');
  if (ch > 1) {
    kq.push(so[ch] + ' mươi');
    if (dv === 1) kq.push('mốt'); else if (dv === 4) kq.push('tư'); else if (dv === 5) kq.push('lăm'); else if (dv) kq.push(so[dv]);
  } else if (ch === 1) {
    kq.push('mười');
    if (dv === 5) kq.push('lăm'); else if (dv) kq.push(so[dv]);
  } else if (dv) {
    if (tr || du) kq.push('lẻ');
    kq.push(so[dv]);
  }
  return kq.join(' ');
}
function docTienChu(n) {
  n = Math.round(Math.abs(n));
  if (!n) return 'Không đồng';
  var don = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ'], nhom = [], kq = [];
  while (n > 0) { nhom.push(n % 1000); n = Math.floor(n / 1000); }
  for (var i = nhom.length - 1; i >= 0; i--) {
    if (!nhom[i]) continue;
    kq.push(docBaSo(nhom[i], i < nhom.length - 1) + don[i]);
  }
  var s = kq.join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + ' đồng';
}
function inPhieuThu(ma) {
  var s = soCua(ma);
  if (!s) return;
  var x = tinhSo(s), ho = caiDat().ho || {}, nhan = x.ds.filter(function (t) { return soN(t.soTien) > 0; });
  var tong = nhan.reduce(function (a, t) { return a + soN(t.soTien); }, 0);
  if (!tong) { bao('Booking này chưa ghi khoản tiền nào.', 4000); return; }
  var n = new Date(homNay() * 60000);
  var html = '<table class="dau"><tr><td><b>' + esc(ho.ten || 'Monaca Homestay') + '</b><br>' + esc(ho.diaChi || '') + (ho.mst ? '<br>MST: ' + esc(ho.mst) : '') +
    (ho.sdt ? '<br>ĐT: ' + esc(ho.sdt) : '') + '</td><td class="giua" style="width:35%"><b>PHIẾU THU</b><br><span class="nho">Số: ' + esc(ma) + '</span></td></tr></table>' +
    '<p>Ngày ' + pad(n.getUTCDate()) + ' tháng ' + pad(n.getUTCMonth() + 1) + ' năm ' + n.getUTCFullYear() + '</p>' +
    '<p>Họ tên người nộp tiền: <b>' + esc(s.hoTen || s.khach || '') + '</b>' + (s.sdt ? ' · ĐT: ' + esc(s.sdt) : '') + '</p>' +
    (s.hdTen ? '<p>Đơn vị: ' + esc(s.hdTen) + (s.hdMst ? ' · MST: ' + esc(s.hdMst) : '') + (s.hdDiaChi ? '<br>Địa chỉ: ' + esc(s.hdDiaChi) : '') + '</p>' : '') +
    '<p>Lý do nộp: Tiền dịch vụ lưu trú ' + esc(moTaBooking(s)) + '</p>' +
    '<table class="bang"><tr><th>Ngày</th><th>Nội dung</th><th>Hình thức</th><th>Số tiền</th></tr>' +
    nhan.map(function (t) {
      return '<tr><td class="giua">' + esc(ngayVN(t.ngay)) + '</td><td>' + esc(t.loai) + '</td><td>' + esc(t.hinhThuc + (t.taiKhoan && t.hinhThuc !== 'Tiền mặt' ? ' · ' + t.taiKhoan : '')) +
        '</td><td class="so">' + soN(t.soTien).toLocaleString('vi-VN') + '</td></tr>';
    }).join('') +
    '<tr><td></td><td colspan="2"><b>Tổng cộng</b></td><td class="so"><b>' + tong.toLocaleString('vi-VN') + '</b></td></tr></table>' +
    '<p>Số tiền viết bằng chữ: <i>' + esc(docTienChu(tong)) + '</i></p>' +
    (x.daHoan ? '<p>Đã hoàn lại khách: ' + x.daHoan.toLocaleString('vi-VN') + ' đồng.</p>' : '') +
    (ho.nganHang ? '<p class="nho">Tài khoản nhận: ' + esc(ho.nganHang) + '</p>' : '') +
    '<table style="margin-top:20px"><tr><td class="giua"><b>Người nộp tiền</b><br><i>(Ký, họ tên)</i></td><td class="giua"><b>Người thu tiền</b><br><i>(Ký, họ tên)</i>' +
    '<br><br><br><br><b>' + esc(ho.daiDien || '') + '</b></td></tr></table>' +
    '<p class="nho">Phiếu thu này xác nhận đã nhận tiền, không thay cho hoá đơn.</p>';
  inTrang('Phiếu thu ' + ma, html);
}

/* ======================================================================================
   CHI PHÍ (chủ nhà, 28/12/2026) · mục "🧾 Chi phí" trên cùng
   - Khoản chi lưu ở tab "Chi phí" trong Sheet (DoanhThu.gs): ngày chi, tháng tính, nhóm, mô tả, số tiền, phòng hay chung,
     hình thức, tài khoản, nơi mua + mã đơn (vd Shopee), chứng từ (thư mục Drive "Chứng từ chi phí").
   - Khoản cố định hằng tháng (mặc định tiền nhà 15.000.000đ/tháng từ T1/2026, sửa được): tự tính mỗi tháng tới tháng này;
     sửa riêng một tháng = ghi một dòng cho tháng đó (xoá dòng đó thì về số mặc định).
   - Lãi / lỗ = doanh thu (theo ngày ở, như sổ) − phí + thuế OTA − chi phí. Bảng sang Google Sheet: tab 📊 (DoanhThu.gs).
   ====================================================================================== */
var NHOM_CHI = ['Tiền nhà', 'Điện', 'Nước', 'Internet · truyền hình', 'Vật tư tiêu hao', 'Đồ dùng · trang thiết bị', 'Sửa chữa · bảo trì',
  'Giặt ủi', 'Nhân công · dọn phòng', 'Marketing · quảng cáo', 'Phần mềm · dịch vụ', 'Thuế · phí',
  'Đầu tư · nội thất', 'Đầu tư · thiết bị điện', 'Đầu tư · cải tạo', 'Khác'];
/* Nhóm "Đầu tư · …" (nội thất, thiết bị, cải tạo — chủ nhà 28/12/2026): chi phí đầu tư, tách riêng, không trừ vào lãi / lỗ hằng tháng. */
function laDauTu(c) { return !!c && !c.coDinh && /^Đầu tư/.test(String(c.nhom || '')); }
var HT_CHI = ['Tiền mặt', 'Chuyển khoản', 'Thẻ · ví điện tử'];
var NOI_MUA = ['Shopee', 'Lazada', 'TikTok Shop', 'Bách Hoá Xanh', 'Điện lực', 'Cấp nước', 'Chợ / cửa hàng'];
var CO_DINH_MD = [{ id: 'nha', ten: 'Tiền nhà', nhom: 'Tiền nhà', soTien: 15000000, tu: '2026-01', den: '', phong: '' }];
var CP = { nhom: '' };
(function () {
  var css = document.createElement('style');
  css.textContent =
    '.dt small.dangMoi { display: block; color: #1D4ED8; font-size: 12px; margin-bottom: 4px; }' +
    '.tomTatDt b.lai { color: #047857; }' +
    '.hangNutCp { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 6px 0 4px; }' +
    '.hangNutCp .nutCp { width: auto; padding: 10px 16px; margin: 0; }' +
    '.hangNutCp .chip { border: 1px solid var(--vach); background: #fff; border-radius: 999px; padding: 7px 12px; font-size: 13px; }' +
    '.dsChi { background: var(--the); border: 1px solid var(--vach); border-radius: 10px; padding: 2px 12px; }' +
    '.dsChi .dongTien { cursor: pointer; } .dsChi .dongTien:hover { background: #F9FAFB; }' +
    '.dsChi .dongTien.ao { color: var(--phu); } .dsChi .dongTien.ao b { font-weight: 600; }' +
    '.dsChi .trong { color: var(--phu); padding: 10px 0; font-size: 13.5px; }' +
    '.khoiBang { background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 10px; padding: 10px 12px; margin: 14px 0; font-size: 13.5px; line-height: 1.5; }' +
    '.khoiBang small { display: block; color: #065F46; margin: 4px 0 8px; } .khoiBang .nutNho { margin-right: 8px; }' +
    '.formChi .goiY button.on { background: var(--dau); color: #fff; border-color: var(--dau); }';
  document.head.appendChild(css);
})();
function dsChi() { return (SO_DL && SO_DL.chi) || []; }
function dsCoDinh() { return (SO_DL && SO_DL.coDinh) || CO_DINH_MD; }
function nhomChiDs() { return (SO_DL && SO_DL.nhomChi) || NHOM_CHI; }
function datChi(c) { if (SO_DL && c) SO_DL.chi = dsChi().filter(function (x) { return x.id !== c.id; }).concat([c]); }
function tenThang(t) { return 'T' + Number(t.slice(5, 7)) + '/' + t.slice(0, 4); }
/* Các tháng của khoản cố định chưa sửa riêng, tới tháng den: dòng "ảo" (giống chiCoDinhAo_ bên máy chủ). */
function chiAo(den) {
  var daSua = {}, ra = [];
  dsChi().forEach(function (c) { if (c.coDinh) daSua[c.coDinh + '|' + c.ky] = 1; });
  dsCoDinh().forEach(function (d) {
    if (!/^\d{4}-\d{2}$/.test(String(d.tu || ''))) return;
    var het = d.den && d.den < den ? d.den : den;
    for (var t = d.tu, n = 0; t <= het && n < 600; t = thangCong(t, 1), n++) {
      if (daSua[d.id + '|' + t]) continue;
      ra.push({ id: 'cd-' + d.id + '-' + t, ngay: t + '-01', ky: t, nhom: d.nhom, moTa: d.ten, soTien: d.soTien, phong: d.phong || '',
        coDinh: d.id, ao: true, hinhThuc: '', taiKhoan: '', noiMua: '', maDon: '', file: '', ghi: '' });
    }
  });
  return ra;
}
function ngayTinhChi(c) { var n = String(c.ngay || '').slice(0, 10); return c.ky && c.ky !== n.slice(0, 7) ? c.ky + '-01' : n; }
function chiTrongKy(ky) {
  var nay = isoNay().slice(0, 7), cuoi = themNgayIso(ky.den, -1).slice(0, 7);
  return dsChi().concat(chiAo(cuoi < nay ? cuoi : nay)).filter(function (c) { var d = ngayTinhChi(c); return d >= ky.tu && d < ky.den; });
}
function ngayDtSo(s, x) { return String(x.huy ? s.ngayHuy || s.vao : s.vao).slice(0, 10); }
function dtTrongKy(ky) {
  var r = { dt: 0, phi: 0, bk: 0 };
  SO_DL.so.forEach(function (s) {
    var x = tinhSo(s), n = ngayDtSo(s, x);
    if (!(n >= ky.tu && n < ky.den)) return;
    r.dt += x.gross; r.phi += x.phi + x.thue;
    if (!x.huy && x.gross > 0) r.bk++;
  });
  return r;
}
function laiLoThang() {
  var nay = isoNay().slice(0, 7), A = {}, dau = nay;
  function o(t) { if (t < dau) dau = t; return A[t] || (A[t] = { dt: 0, phi: 0, chi: 0, dauTu: 0 }); }
  SO_DL.so.forEach(function (s) {
    var x = tinhSo(s), n = ngayDtSo(s, x);
    if (!/^\d{4}-\d{2}/.test(n) || n.slice(0, 7) > nay) return;
    var a = o(n.slice(0, 7)); a.dt += x.gross; a.phi += x.phi + x.thue;
  });
  dsChi().concat(chiAo(nay)).forEach(function (c) { var n = ngayTinhChi(c); if (/^\d{4}-\d{2}/.test(n) && n.slice(0, 7) <= nay) o(n.slice(0, 7))[laDauTu(c) ? 'dauTu' : 'chi'] += soN(c.soTien); });
  var ds = [];
  for (var t = nay; t >= dau && ds.length < 36; t = thangCong(t, -1)) ds.push({ t: t, a: A[t] || { dt: 0, phi: 0, chi: 0, dauTu: 0 } });
  return ds;
}

function veChiPhi(box) {
  box.textContent = '';
  if (!SO_DL) {
    box.appendChild(el('p', 'dangTai', 'Đang tải sổ…'));
    taiSo(false).then(function () { if (CHON === 'chi') ve(); }, function (e) {
      box.textContent = '';
      box.appendChild(el('p', 'loiForm', 'Chưa tải được sổ: ' + e.message));
      box.appendChild(nut('Thử lại', 'nutNho', function () { ve(); }));
    });
    return;
  }
  var ky = kyHienTai();
  /* ---- kỳ (dùng chung với Doanh thu) */
  var dt = el('div', 'dt'), h1 = el('div', 'hangDt');
  if (SO_DL._cu) dt.appendChild(el('small', 'dangMoi', '⟳ Đang tải số mới nhất… (đang hiện bản lưu trên máy)'));
  if (DT.ky !== 'tuy') {
    h1.appendChild(nut('‹', 'chip', function () { luiKy(-1); }));
    h1.appendChild(el('span', 'ky', ky.ten));
    h1.appendChild(nut('›', 'chip', function () { luiKy(1); }));
  } else {
    var iTu = el('input'), iDen = el('input');
    iTu.type = iDen.type = 'date';
    iTu.value = ky.tu; iDen.value = themNgayIso(ky.den, -1);
    iTu.addEventListener('change', function () { DT.tu = iTu.value; ve(); });
    iDen.addEventListener('change', function () { DT.den = iDen.value; ve(); });
    h1.appendChild(iTu); h1.appendChild(el('span', null, '→')); h1.appendChild(iDen);
  }
  [['thang', 'Tháng'], ['quy', 'Quý'], ['nam', 'Năm'], ['tuy', 'Tuỳ chọn']].forEach(function (c) {
    h1.appendChild(nut(c[1], 'chip' + (DT.ky === c[0] ? ' on' : ''), function () { DT.ky = c[0]; ve(); }));
  });
  dt.appendChild(h1);
  box.appendChild(dt);

  /* ---- lãi / lỗ của kỳ */
  var r = dtTrongKy(ky), ds = chiTrongKy(ky), tong = 0, dauTu = 0, theo = {};
  ds.forEach(function (c) { var v = soN(c.soTien); if (laDauTu(c)) dauTu += v; else tong += v; theo[c.nhom] = (theo[c.nhom] || 0) + v; });
  var thuan = r.dt - r.phi, lai = thuan - tong, tt = el('div', 'tomTatDt');
  function o(nhan, v, cls) { var d = el('div'); d.appendChild(el('small', null, nhan)); d.appendChild(el('b', cls || null, v)); tt.appendChild(d); }
  o('Doanh thu (gross)', tien(r.dt));
  o('Phí + thuế OTA', tien(r.phi));
  o('Thực nhận (sau phí, thuế)', tien(thuan));
  o('Chi phí vận hành', tien(tong), 'am');
  o(lai < 0 ? 'Lỗ' : 'Lợi nhuận', tien(lai), lai < 0 ? 'am' : 'lai');
  o('Biên lợi nhuận', r.dt ? Math.round(lai / r.dt * 100) + '%' : '—');
  o('Chi đầu tư (tính riêng)', tien(dauTu));
  box.appendChild(tt);

  var hn = el('div', 'hangNutCp');
  hn.appendChild(nut('+ Thêm khoản chi', 'nutLon nutCp', function () { moChi(null, {}); }));
  [['Điện', '⚡ Điện'], ['Nước', '💧 Nước'], ['Vật tư tiêu hao', '🧴 Vật tư'], ['Sửa chữa · bảo trì', '🔧 Sửa chữa'], ['Đầu tư · nội thất', '🛋 Đầu tư']].forEach(function (x) {
    hn.appendChild(nut(x[1], 'chip', function () { moChi(null, { nhom: x[0] }); }));
  });
  box.appendChild(hn);

  /* ---- theo nhóm: chi phí vận hành, rồi chi đầu tư (tính riêng) */
  if (CP.nhom && !theo[CP.nhom]) CP.nhom = '';
  [[false, 'Chi phí vận hành theo nhóm', tong], [true, 'Chi đầu tư theo nhóm (không trừ vào lãi)', dauTu]].forEach(function (lo) {
    var nhom = Object.keys(theo).filter(function (n) { return laDauTu({ nhom: n }) === lo[0]; }).sort(function (a, b) { return theo[b] - theo[a]; });
    if (!nhom.length) return;
    var tong = lo[2];
    box.appendChild(el('h3', 'bc', lo[1] + ' · ' + ky.ten));
    var bang = el('div', 'bangDt'), tb = el('table'), th = el('thead'), trh = el('tr'), body = el('tbody');
    [['Nhóm'], ['Số tiền', 1], ['Tỷ trọng', 1]].forEach(function (c) { trh.appendChild(el('th', c[1] ? 'so' : null, c[0])); });
    th.appendChild(trh); tb.appendChild(th);
    nhom.forEach(function (n) {
      var row = el('tr', 'coBam' + (CP.nhom === n ? ' chonBc' : '')), td = el('td', 'so', tien(theo[n])), b = el('span', 'thanhBc');
      b.style.width = Math.max(2, Math.round(theo[n] / tong * 100)) + '%';
      td.appendChild(b);
      row.appendChild(el('td', null, n)); row.appendChild(td); row.appendChild(el('td', 'so', Math.round(theo[n] / tong * 100) + '%'));
      row.addEventListener('click', function () { CP.nhom = CP.nhom === n ? '' : n; ve(); });
      body.appendChild(row);
    });
    var tr2 = el('tr', 'tongBc');
    tr2.appendChild(el('td', null, 'Tổng')); tr2.appendChild(el('td', 'so', tien(tong))); tr2.appendChild(el('td', 'so', '100%'));
    body.appendChild(tr2);
    tb.appendChild(body); bang.appendChild(tb); box.appendChild(bang);
  });

  /* ---- các khoản */
  box.appendChild(el('h3', 'bc', 'Các khoản chi · ' + ky.ten + (CP.nhom ? ' · ' + CP.nhom : '')));
  if (CP.nhom) box.appendChild(nut('× Bỏ lọc nhóm', 'nutNho', function () { CP.nhom = ''; ve(); }));
  var dsHien = ds.filter(function (c) { return !CP.nhom || c.nhom === CP.nhom; })
    .sort(function (a, b) { var x = ngayTinhChi(a), y = ngayTinhChi(b); return x < y ? 1 : x > y ? -1 : String(a.tao) < String(b.tao) ? 1 : -1; });
  var hop = el('div', 'dsChi');
  if (!dsHien.length) hop.appendChild(el('div', 'trong', 'Chưa có khoản chi nào trong kỳ này. Bấm "+ Thêm khoản chi" để ghi.'));
  dsHien.forEach(function (c) {
    var d = el('div', 'dongTien' + (c.ao ? ' ao' : '')), trai = el('div');
    trai.appendChild(el('b', null, c.moTa || c.nhom));
    var phu = [ngayVN(c.ngay), c.nhom, c.phong ? tenGon(c.phong) : '', c.noiMua, c.maDon ? 'đơn ' + c.maDon : '',
      c.ky && c.ky !== String(c.ngay).slice(0, 7) ? 'tính vào ' + tenThang(c.ky) : '',
      c.ao ? 'cố định, số mặc định · bấm để sửa riêng tháng này' : c.coDinh ? 'cố định, đã sửa riêng tháng này' : '',
      docFile(c.file).length ? '📎 ' + docFile(c.file).length : ''].filter(Boolean).join(' · ');
    trai.appendChild(el('small', null, phu));
    d.appendChild(trai);
    d.appendChild(el('b', null, tien(soN(c.soTien))));
    d.addEventListener('click', function () { moChi(c, {}); });
    hop.appendChild(d);
  });
  box.appendChild(hop);

  /* ---- khoản cố định */
  box.appendChild(el('h3', 'bc', 'Chi phí cố định hằng tháng'));
  var hcd = el('div', 'dsChi');
  dsCoDinh().forEach(function (d) {
    var dong = el('div', 'dongTien'), trai = el('div');
    trai.appendChild(el('b', null, d.ten));
    trai.appendChild(el('small', null, [d.nhom, d.phong ? tenGon(d.phong) : 'chung', 'từ ' + tenThang(d.tu) + (d.den ? ' đến ' + tenThang(d.den) : ''), 'bấm để sửa'].join(' · ')));
    dong.appendChild(trai);
    dong.appendChild(el('b', null, tien(soN(d.soTien)) + '/tháng'));
    dong.addEventListener('click', function () { moCoDinh(d); });
    hcd.appendChild(dong);
  });
  box.appendChild(hcd);
  box.appendChild(nut('+ Thêm khoản cố định (vd internet, lương dọn phòng)', 'nutNho', function () { moCoDinh(null); }));

  /* ---- lãi / lỗ theo tháng */
  box.appendChild(el('h3', 'bc', 'Lãi / lỗ theo tháng'));
  var b2 = el('div', 'bangDt'), t2 = el('table'), th2 = el('thead'), trh2 = el('tr'), body2 = el('tbody');
  [['Tháng'], ['Doanh thu', 1], ['Phí + thuế OTA', 1], ['Thực nhận', 1], ['Chi vận hành', 1], ['Lợi nhuận', 1], ['Biên', 1], ['Chi đầu tư', 1]]
    .forEach(function (c) { trh2.appendChild(el('th', c[1] ? 'so' : null, c[0])); });
  th2.appendChild(trh2); t2.appendChild(th2);
  var llt = laiLoThang(), luyKe = 0, vonDT = 0;
  llt.forEach(function (x) { luyKe += x.a.dt - x.a.phi - x.a.chi; vonDT += x.a.dauTu; });
  llt.forEach(function (x) {
    var a = x.a, l = a.dt - a.phi - a.chi, row = el('tr', 'coBam' + (DT.ky === 'thang' && ky.tu.slice(0, 7) === x.t ? ' chonBc' : ''));
    row.appendChild(el('td', null, tenThang(x.t) + (x.t === isoNay().slice(0, 7) ? ' *' : '')));
    row.appendChild(el('td', 'so', gonTr(a.dt)));
    row.appendChild(el('td', 'so', gonTr(a.phi)));
    row.appendChild(el('td', 'so', gonTr(a.dt - a.phi)));
    row.appendChild(el('td', 'so', gonTr(a.chi)));
    row.appendChild(el('td', 'so ' + (l < 0 ? 'giam' : 'tang'), (l < 0 ? '−' : '') + gonTr(Math.abs(l))));
    row.appendChild(el('td', 'so', a.dt ? Math.round(l / a.dt * 100) + '%' : '—'));
    row.appendChild(el('td', 'so', a.dauTu ? gonTr(a.dauTu) : '—'));
    row.addEventListener('click', function () { DT.ky = 'thang'; DT.moc = phut(x.t + '-01'); ve(); window.scrollTo(0, 0); });
    body2.appendChild(row);
  });
  t2.appendChild(body2); b2.appendChild(t2); box.appendChild(b2);
  box.appendChild(el('p', 'ghiBc', 'Doanh thu tính theo ngày nhận phòng, như sổ "Ngày ở". Thực nhận = doanh thu − phí nền tảng − thuế của đơn OTA. ' +
    'Lợi nhuận = thực nhận − chi phí vận hành; chi đầu tư (nhóm "Đầu tư · …": nội thất, thiết bị điện, cải tạo) tính riêng, không trừ vào lãi tháng. ' +
    'Tháng có * đang chạy. Khoản cố định chỉ tính tới tháng này. Bấm một tháng để xem chi tiết tháng đó.'));

  /* ---- vốn đầu tư & hoàn vốn (cộng dồn từ tháng đầu tiên có số) */
  if (vonDT > 0) {
    box.appendChild(el('h3', 'bc', 'Vốn đầu tư & hoàn vốn'));
    var hv = el('div', 'tomTatDt');
    [['Tổng chi đầu tư', tien(vonDT), 'am'], ['Lợi nhuận vận hành cộng dồn', tien(luyKe), luyKe < 0 ? 'am' : 'lai'],
      ['Đã hoàn vốn', Math.max(0, Math.round(luyKe / vonDT * 100)) + '%', luyKe >= vonDT ? 'lai' : null],
      [luyKe >= vonDT ? 'Đã lãi sau hoàn vốn' : 'Còn phải hoàn', tien(Math.abs(vonDT - luyKe)), luyKe >= vonDT ? 'lai' : null]].forEach(function (x) {
      var d = el('div'); d.appendChild(el('small', null, x[0])); d.appendChild(el('b', x[2] || null, x[1])); hv.appendChild(d);
    });
    box.appendChild(hv);
  }
  veKhoiBang(box);
}

/* Khối "Bảng trong Google Sheet": các tab 📊 dạng Table để lọc / sắp xếp. */
function veKhoiBang(box) {
  var b = SO_DL.bang || {}, k = el('div', 'khoiBang');
  k.appendChild(el('b', null, '📊 Bảng dữ liệu trong Google Sheet'));
  var lk = b.lark || {};
  k.appendChild(el('small', null, 'Tab 📊 Theo tháng · 📊 Booking · 📊 Tiền thu · 📊 Chi phí' + (lk.luc ? ' · 📊 Lark' : '') +
    (b.kieu === 'loc' ? ' trong Sheet có nút lọc ở hàng tiêu đề (bấm biểu tượng lọc để lọc, sắp xếp tuỳ ý)' : ' trong Sheet là bảng (Table) để lọc, sắp xếp tuỳ ý') +
    '; web tự chép lại mỗi 3 tiếng (sửa trong các tab 📊 không đổi dữ liệu gốc). ' +
    (b.luc ? 'Lần chép gần nhất: ' + ngayVN(b.luc) + ' ' + b.luc.slice(11, 16) + '. ' : 'Chưa chép lần nào. ') +
    (lk.luc ? 'Bảng Lark gốc: ' + lk.dong + ' dòng, chép lúc ' + ngayVN(lk.luc) + ' ' + lk.luc.slice(11, 16) + '. ' : '') + (lk.loi ? lk.loi : '')));
  var n = nut('📊 Cập nhật bảng Sheet ngay', 'nutNho', function () {
    n.disabled = true; n.textContent = '⏳ Đang chép…';
    goiApi({ hanh: 'xuatBang' }).then(function (kq) {
      if (SO_DL) SO_DL.bang = kq.tom;
      bao('✓ Đã chép ' + (kq.bang || []).map(function (x) { return x.ten + ' (' + x.dong + ')'; }).join(', ') +
        (kq.kieu === 'loc' ? ' · dạng bộ lọc' : ''), 8000);
      if (CHON === 'chi') ve();
    }, function (e) { n.disabled = false; n.textContent = '📊 Cập nhật bảng Sheet ngay'; bao('Lỗi: ' + e.message, 8000); });
  });
  k.appendChild(n);
  if (DL && DL.linkSheet) { var a = el('a', 'nutNho', 'Mở Sheet ↗'); a.href = DL.linkSheet; a.target = '_blank'; a.rel = 'noopener'; k.appendChild(a); }
  box.appendChild(k);
}

/* Form một khoản chi. c = khoản đang có (c.ao: tháng của khoản cố định chưa sửa riêng) | null; mac = { nhom } khi thêm mới. */
function moChi(c, mac) {
  mac = mac || {};
  var box = byId('ngang'), cd = caiDat(), ao = !!(c && c.ao), sua = c && !ao;
  var dinh = c && c.coDinh ? dsCoDinh().filter(function (d) { return d.id === c.coDinh; })[0] || null : null;
  box.textContent = '';
  box.dataset.hoSo = '';
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('Đóng', 'nutNho', dongPhu));
  box.appendChild(dau);
  box.appendChild(el('h3', null, c && c.coDinh ? (c.moTa || 'Khoản cố định') + ' · ' + tenThang(c.ky) : sua ? 'Sửa khoản chi' : 'Thêm khoản chi'));
  if (c && c.coDinh) box.appendChild(el('p', 'phuDe', 'Khoản cố định hằng tháng' + (dinh ? ' (mặc định ' + tien(soN(dinh.soTien)) + '/tháng)' : '') +
    '. Sửa ở đây chỉ đổi riêng ' + tenThang(c.ky) + '; ghi 0đ nếu tháng này không phải trả.'));
  var f = el('form', 'booking formChi');
  f.noValidate = true;
  box.appendChild(f);
  var nhom = c ? c.nhom : mac.nhom || '', phong = c ? c.phong || '' : '', hinhThuc = c ? c.hinhThuc || '' : '';
  var file = docFile(c ? c.file : ''), boTep = [];
  if (!(c && c.coDinh)) {
    f.appendChild(el('div', 'nhomTieuDe', 'Nhóm'));
    var hopN = el('div', 'goiY');
    var veN = function () {
      hopN.textContent = '';
      nhomChiDs().forEach(function (v) {
        var b = nut(v, v === nhom ? 'on' : '', function () { nhom = v; veN(); if (!iMoTa.value.trim()) iMoTa.placeholder = v; });
        b.setAttribute('aria-pressed', v === nhom);
        hopN.appendChild(b);
      });
    };
    f.appendChild(hopN);
  }
  function oNhap(nhan, ten, kieu, giaTri, rongHet) {
    var l = el('label', rongHet ? 'rong' : null, nhan), i = el('input');
    i.name = ten; i.type = kieu || 'text'; i.autocomplete = 'off';
    if (giaTri != null) i.value = giaTri;
    l.appendChild(i);
    return { l: l, i: i };
  }
  var hMoTa = el('div', 'hang'), oMoTa = oNhap('Mô tả', 'moTa', 'text', c ? c.moTa : '', true), iMoTa = oMoTa.i;
  iMoTa.maxLength = 200; iMoTa.placeholder = nhom || 'vd Giấy vệ sinh 2 thùng';
  hMoTa.appendChild(oMoTa.l); f.appendChild(hMoTa);
  if (hopN) veN();
  var h = el('div', 'hang'), oTien = oNhap('Số tiền', 'soTien', 'text', null), iTien = oTien.i, docRa = el('small', 'docRa');
  iTien.placeholder = 'vd 350k, 1tr2';
  datOTien(iTien, c ? soN(c.soTien) : '');
  oTien.l.appendChild(docRa);
  iTien.addEventListener('input', function () { var v = docOTien(iTien); docRa.textContent = v === null ? 'Chưa hiểu số tiền này' : v === '' ? '' : '= ' + tien(v); });
  var oNgay = oNhap('Ngày chi', 'ngay', 'date', c ? String(c.ngay).slice(0, 10) : isoNay()), iNgay = oNgay.i;
  h.appendChild(oTien.l); h.appendChild(oNgay.l); f.appendChild(h);
  var hKy = el('div', 'hang'), oKy = oNhap('Tính vào tháng', 'ky', 'month', c ? c.ky : isoNay().slice(0, 7)), iKy = oKy.i;
  if (c && c.coDinh) iKy.disabled = true;
  var kyTay = !!(c && c.ky && c.ky !== String(c.ngay).slice(0, 7));
  iKy.addEventListener('change', function () { kyTay = true; });
  iNgay.addEventListener('change', function () { if (!kyTay && /^\d{4}-\d{2}/.test(iNgay.value)) iKy.value = iNgay.value.slice(0, 7); });
  hKy.appendChild(oKy.l);
  hKy.appendChild(el('small', 'goiYNho', 'vd hoá đơn điện tháng 11 trả ngày 5/12 → tính vào tháng 11'));
  f.appendChild(hKy);
  f.appendChild(el('div', 'nhomTieuDe', 'Phòng'));
  var hopP = el('div', 'goiY');
  function veP() {
    hopP.textContent = '';
    [['', 'Chung (cả nhà)']].concat(DL.phong.map(function (p) { return [p, tenGon(p)]; })).forEach(function (x) {
      var b = nut(x[1], x[0] === phong ? 'on' : '', function () { phong = x[0]; veP(); });
      b.setAttribute('aria-pressed', x[0] === phong);
      hopP.appendChild(b);
    });
  }
  veP();
  f.appendChild(hopP);
  f.appendChild(el('div', 'nhomTieuDe', 'Hình thức'));
  var hopH = el('div', 'goiY');
  function veH() {
    hopH.textContent = '';
    ((SO_DL && SO_DL.htChi) || HT_CHI).forEach(function (v) {
      var b = nut(v, v === hinhThuc ? 'on' : '', function () { hinhThuc = hinhThuc === v ? '' : v; veH(); });
      b.setAttribute('aria-pressed', v === hinhThuc);
      hopH.appendChild(b);
    });
  }
  veH();
  f.appendChild(hopH);
  var dsTk = el('datalist'), dsNoi = el('datalist');
  dsTk.id = 'dsTkChi'; dsNoi.id = 'dsNoiMua';
  (cd.taiKhoan || []).forEach(function (v) { var x = el('option'); x.value = v; dsTk.appendChild(x); });
  var noiDaCo = NOI_MUA.slice();
  dsChi().forEach(function (x) { if (x.noiMua && noiDaCo.indexOf(x.noiMua) < 0) noiDaCo.push(x.noiMua); });
  noiDaCo.forEach(function (v) { var x = el('option'); x.value = v; dsNoi.appendChild(x); });
  f.appendChild(dsTk); f.appendChild(dsNoi);
  var h2 = el('div', 'hang'), oTk = oNhap('Tài khoản / ví chi', 'taiKhoan', 'text', c ? c.taiKhoan : ''), oNoi = oNhap('Nơi mua', 'noiMua', 'text', c ? c.noiMua : '');
  oTk.i.setAttribute('list', 'dsTkChi'); oTk.i.maxLength = 60;
  oNoi.i.setAttribute('list', 'dsNoiMua'); oNoi.i.maxLength = 80; oNoi.i.placeholder = 'vd Shopee';
  h2.appendChild(oTk.l); h2.appendChild(oNoi.l); f.appendChild(h2);
  var h3 = el('div', 'hang'), oDon = oNhap('Mã đơn / số hoá đơn', 'maDon', 'text', c ? c.maDon : ''), oGhi = oNhap('Ghi chú', 'ghi', 'text', c ? c.ghi : '');
  oDon.i.maxLength = 60; oGhi.i.maxLength = 300;
  h3.appendChild(oDon.l); h3.appendChild(oGhi.l); f.appendChild(h3);
  f.appendChild(el('div', 'nhomTieuDe', 'Chứng từ (hoá đơn, ảnh chuyển khoản, PDF)'));
  var hopF = el('div', 'dsFile');
  function veF() { veDsFile(hopF, file, function (i) { boTep.push(file[i].id); file.splice(i, 1); veF(); }); }
  veF();
  f.appendChild(hopF);
  f.appendChild(nut('📎 Thêm chứng từ', 'nutNho', function () {
    var v = docOTien(iTien);
    chonTaiFile('chiPhi', [iNgay.value || isoNay(), nhom || 'Chi phí', iMoTa.value.trim().slice(0, 40), v ? gonK(v) : ''].filter(Boolean).join(' · '),
      (iKy.value || iNgay.value || isoNay()).slice(0, 7), hopF, file, veF, sua && String(c.id).indexOf('tam') !== 0 ? { chiId: c.id } : null);
  }));
  var loi = el('div', 'loiForm');
  loi.hidden = true;
  f.appendChild(loi);
  var luu = el('button', 'nutLon luuBooking', sua ? 'Lưu thay đổi' : 'Lưu khoản chi');
  luu.type = 'submit';
  f.appendChild(luu);
  if (sua) f.appendChild(nut(c.coDinh ? 'Trả về số mặc định của tháng này' : 'Xoá khoản chi này', 'nutLon phu2', function () {
    var cau = c.coDinh ? 'Bỏ số đã sửa của ' + tenThang(c.ky) + ', tính lại theo số mặc định' + (dinh ? ' ' + tien(soN(dinh.soTien)) : '') + '?'
      : 'Xoá khoản chi "' + (c.moTa || c.nhom) + '" ' + tien(soN(c.soTien)) + ' ngày ' + ngayVN(c.ngay) + '?' +
        (docFile(c.file).length ? '\nFile chứng từ của khoản này chuyển vào Thùng rác Drive (khôi phục được 30 ngày).' : '');
    xacNhan(cau, c.coDinh ? 'Trả về mặc định' : 'Xoá khoản này', function () {
      SO_DL.chi = dsChi().filter(function (x) { return x.id !== c.id; });
      xepHang(function () { return { hanh: 'xoaChi', id: c.id }; }, function () {
        if (!c.coDinh) boTepDrive(docFile(c.file).map(function (x) { return x.id; }));
      }, function () { datChi(c); if (CHON === 'chi') ve(); });
      dongPhu();
      if (CHON === 'chi') ve();
    });
  }));
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = docOTien(iTien);
    var sai = !(c && c.coDinh) && !nhom ? 'Chọn nhóm chi phí.' : v === null || v === '' || !(v > 0) && !(c && c.coDinh) ? 'Ghi số tiền (vd 350k, 1tr2).'
      : !/^\d{4}-\d{2}-\d{2}$/.test(iNgay.value) ? 'Chọn ngày chi.' : !/^\d{4}-\d{2}$/.test(iKy.value) ? 'Chọn tháng tính.' : '';
    if (sai) { loi.textContent = sai; loi.hidden = false; return; }
    var gui = { id: sua ? c.id : '', ngay: iNgay.value, ky: iKy.value, nhom: c && c.coDinh ? c.nhom : nhom, moTa: iMoTa.value.trim(), soTien: v,
      phong: phong, hinhThuc: hinhThuc, taiKhoan: oTk.i.value.trim(), noiMua: oNoi.i.value.trim(), maDon: oDon.i.value.trim(),
      file: ghiFile(file), ghi: oGhi.i.value.trim(), coDinh: c ? c.coDinh || '' : '' };
    var tam = {};
    Object.keys(gui).forEach(function (k) { tam[k] = gui[k]; });
    tam.id = gui.id || 'tam' + Date.now(); tam.moTa = gui.moTa || gui.nhom; tam.tu = 'Web'; tam.tao = sua ? c.tao : '9999';
    if (c && c.coDinh && !sua) SO_DL.chi = dsChi().filter(function (x) { return !(x.coDinh === c.coDinh && x.ky === c.ky); });
    datChi(tam);
    var bo = boTep.slice(), cho = dangTaiTrong([hopF]);
    if (cho) bao('Đang tải nốt chứng từ, xong sẽ tự lưu khoản chi', 3000);
    choTaiXong([hopF]).then(function () {
      gui.file = ghiFile(file);
      xepHang(function () { return { hanh: 'luuChi', chi: gui }; }, function (kq) {
        SO_DL.chi = dsChi().filter(function (x) { return x.id !== tam.id; });
        datChi(kq.chi);
        ganSauTai(hopF, { chiId: kq.chi.id });
        boTepDrive(bo);
        if (CHON === 'chi') ve();
      }, function () {
        SO_DL.chi = dsChi().filter(function (x) { return x.id !== tam.id; });
        if (sua) datChi(c);
        if (CHON === 'chi') ve();
      });
    });
    dongPhu();
    if (CHON === 'chi') ve();
  });
  byId('phu').hidden = false;
}

/* Sửa / thêm khoản cố định hằng tháng (cả danh sách lưu một lần). */
function moCoDinh(d) {
  var box = byId('ngang'), ds = dsCoDinh().map(function (x) { var y = {}; Object.keys(x).forEach(function (k) { y[k] = x[k]; }); return y; });
  var x = d ? ds.filter(function (y) { return y.id === d.id; })[0] : { id: '', ten: '', nhom: 'Khác', soTien: '', tu: isoNay().slice(0, 7), den: '', phong: '' };
  box.textContent = '';
  box.dataset.hoSo = '';
  var dau = el('div', 'dauNgang');
  dau.appendChild(nut('Đóng', 'nutNho', dongPhu));
  box.appendChild(dau);
  box.appendChild(el('h3', null, d ? 'Sửa khoản cố định' : 'Thêm khoản cố định hằng tháng'));
  box.appendChild(el('p', 'phuDe', 'Tự cộng vào chi phí mỗi tháng (tới tháng hiện tại). Đổi số ở đây đổi mọi tháng chưa sửa riêng; muốn đổi riêng một tháng thì bấm khoản đó trong danh sách chi của tháng.'));
  var f = el('form', 'booking formChi');
  f.noValidate = true;
  box.appendChild(f);
  var h = el('div', 'hang'), lT = el('label', null, 'Tên'), iT = el('input'), lS = el('label', null, 'Số tiền mỗi tháng'), iS = el('input'), docRa = el('small', 'docRa');
  iT.value = x.ten; iT.maxLength = 60; iT.placeholder = 'vd Internet';
  datOTien(iS, x.soTien === '' ? '' : soN(x.soTien));
  iS.addEventListener('input', function () { var v = docOTien(iS); docRa.textContent = v === null ? 'Chưa hiểu số tiền này' : v === '' ? '' : '= ' + tien(v); });
  lT.appendChild(iT); lS.appendChild(iS); lS.appendChild(docRa);
  h.appendChild(lT); h.appendChild(lS); f.appendChild(h);
  f.appendChild(el('div', 'nhomTieuDe', 'Nhóm'));
  var hopN = el('div', 'goiY'), nhom = x.nhom;
  function veN() {
    hopN.textContent = '';
    nhomChiDs().forEach(function (v) { var b = nut(v, v === nhom ? 'on' : '', function () { nhom = v; veN(); }); hopN.appendChild(b); });
  }
  veN();
  f.appendChild(hopN);
  var h2 = el('div', 'hang'), lTu = el('label', null, 'Từ tháng'), iTu = el('input'), lDen = el('label', null, 'Đến tháng (trống = còn tiếp)'), iDen = el('input');
  iTu.type = iDen.type = 'month'; iTu.value = x.tu; iDen.value = x.den || '';
  lTu.appendChild(iTu); lDen.appendChild(iDen); h2.appendChild(lTu); h2.appendChild(lDen); f.appendChild(h2);
  f.appendChild(el('div', 'nhomTieuDe', 'Phòng'));
  var hopP = el('div', 'goiY'), phong = x.phong || '';
  function veP() {
    hopP.textContent = '';
    [['', 'Chung (cả nhà)']].concat(DL.phong.map(function (p) { return [p, tenGon(p)]; })).forEach(function (y) {
      hopP.appendChild(nut(y[1], y[0] === phong ? 'on' : '', function () { phong = y[0]; veP(); }));
    });
  }
  veP();
  f.appendChild(hopP);
  var loi = el('div', 'loiForm');
  loi.hidden = true;
  f.appendChild(loi);
  var luu = el('button', 'nutLon luuBooking', 'Lưu');
  luu.type = 'submit';
  f.appendChild(luu);
  function guiDs(moi, thongBao) {
    var cu = SO_DL.coDinh;
    SO_DL.coDinh = moi;
    xepHang(function () { return { hanh: 'coDinh', ds: moi }; }, function (kq) { SO_DL.coDinh = kq.coDinh; if (thongBao) bao(thongBao, 4000); if (CHON === 'chi') ve(); },
      function () { SO_DL.coDinh = cu; if (CHON === 'chi') ve(); });
    dongPhu();
    if (CHON === 'chi') ve();
  }
  if (d) f.appendChild(nut('Bỏ khoản cố định này', 'nutLon phu2', function () {
    xacNhan('Bỏ khoản cố định "' + d.ten + '"? Các tháng không còn tự cộng khoản này (tháng đã sửa riêng vẫn giữ).', 'Bỏ khoản này', function () {
      guiDs(ds.filter(function (y) { return y.id !== d.id; }), '✓ Đã bỏ khoản cố định');
    });
  }));
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = docOTien(iS);
    var sai = !iT.value.trim() ? 'Đặt tên khoản (vd Internet).' : v === null || v === '' || !(v > 0) ? 'Ghi số tiền mỗi tháng.'
      : !/^\d{4}-\d{2}$/.test(iTu.value) ? 'Chọn tháng bắt đầu.' : iDen.value && iDen.value < iTu.value ? 'Tháng kết thúc phải sau tháng bắt đầu.' : '';
    if (sai) { loi.textContent = sai; loi.hidden = false; return; }
    var moi = { id: x.id, ten: iT.value.trim(), nhom: nhom, soTien: v, tu: iTu.value, den: iDen.value || '', phong: phong };
    guiDs(d ? ds.map(function (y) { return y.id === d.id ? moi : y; }) : ds.concat([moi]), '✓ Đã lưu khoản cố định');
  });
  byId('phu').hidden = false;
}
