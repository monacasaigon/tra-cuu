/* Service worker của app Lịch Monaca (trang quản lý cài lên điện thoại, 27/12/2026).
   Chỉ để trình duyệt cho cài như app và mở được khi mất mạng (hiện bản trang đã lưu, dữ liệu lần tải gần nhất).
   Luôn lấy bản mới từ mạng trước; chỉ đụng tới file của chính trang này (/tra-cuu/quan-ly/), không đụng tới
   gọi API (script.google.com), Google Drive hay trang tra cứu công khai. */
var KHO = 'lich-monaca-1';
var PHAM_VI = new URL('./', self.location).pathname;

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== KHO; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.indexOf(PHAM_VI) !== 0) return;
  if (url.pathname === PHAM_VI + 'sw.js') return;
  var khoa = url.origin + url.pathname;   // bỏ ?v=… : mỗi file giữ một bản mới nhất
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok && res.type === 'basic') {
      var ban = res.clone();
      caches.open(KHO).then(function (c) { return c.put(khoa, ban); }).catch(function () {});
    }
    return res;
  }, function (loi) {
    return caches.match(khoa).then(function (r) {
      if (r) return r;
      if (req.mode === 'navigate') return caches.match(url.origin + PHAM_VI).then(function (t) { if (t) return t; throw loi; });
      throw loi;
    });
  }));
});
