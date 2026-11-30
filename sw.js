/* ===== 카드박스 서비스워커 =====
   고칠 때마다 아래 버전 숫자를 올려야 새 내용이 반영돼요 */
const CACHE = 'cardbox-v4';
const SHELL = ['./', './index.html', './view.html', './manifest.json', './icon-192.png', './icon-512.png'];

// 설치: 앱 기본 파일 저장
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// 활성화: 옛 버전 저장분 지우기
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 요청 처리
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 화면(index·view): 인터넷 먼저 → 안 되면 저장본 (항상 최신 유지)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.ok && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(url.pathname, copy)).catch(() => {});
        }
        return res;
      }).catch(() =>
        caches.match(url.pathname).then(hit => hit || caches.match('./index.html'))
      )
    );
    return;
  }

  // 카드북 내용(파이어베이스)은 저장하지 않음
  if (url.hostname.endsWith('firebasedatabase.app')) return;

  // 글꼴·아이콘 등: 저장본 먼저 → 없으면 받아서 저장
  const fontHost = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname);
  if (url.origin === location.origin || fontHost) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }))
    );
  }
});
