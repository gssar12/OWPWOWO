// 1. Immediately intercept Vite HMR WebSocket in AI Studio iframe environment where HMR is disabled
(function () {
  try {
    var RealWebSocket = window.WebSocket;
    if (RealWebSocket) {
      function MockHmrWebSocket(url, protocols) {
        var isHmr =
          protocols === 'vite-hmr' ||
          (typeof url === 'string' &&
            (url.indexOf('vite-hmr') !== -1 ||
              url.indexOf('/@vite/') !== -1 ||
              (url.indexOf('token=') !== -1 && (url.indexOf(':3000/') !== -1 || url.indexOf(':24678/') !== -1))));

        if (isHmr) {
          var listeners = {};
          return {
            binaryType: 'blob',
            bufferedAmount: 0,
            extensions: '',
            protocol: 'vite-hmr',
            readyState: 1,
            url: url,
            addEventListener: function (event, fn) {
              listeners[event] = listeners[event] || [];
              listeners[event].push(fn);
            },
            removeEventListener: function (event, fn) {
              if (!listeners[event]) return;
              listeners[event] = listeners[event].filter(function (f) {
                return f !== fn;
              });
            },
            dispatchEvent: function () {
              return true;
            },
            send: function () {},
            close: function () {},
            onopen: null,
            onclose: null,
            onerror: null,
            onmessage: null
          };
        }
        return new RealWebSocket(url, protocols);
      }
      MockHmrWebSocket.CONNECTING = 0;
      MockHmrWebSocket.OPEN = 1;
      MockHmrWebSocket.CLOSING = 2;
      MockHmrWebSocket.CLOSED = 3;
      MockHmrWebSocket.prototype = RealWebSocket.prototype;
      window.WebSocket = MockHmrWebSocket;
    }
  } catch (e) {}

  // 2. Make console.timeStamp a safe no-op in iframe environments
  try {
    if (typeof window !== 'undefined' && window.parent !== window) {
      if (typeof console !== 'undefined') {
        console.timeStamp = function () {};
      }
    }
  } catch (e) {
    try {
      if (typeof console !== 'undefined') console.timeStamp = function () {};
    } catch (err) {}
  }

  // 3. Suppress benign Vite HMR WebSocket connection logs and cross-origin iframe SecurityErrors
  function isBenignHmrOrIframeNoise(text) {
    if (!text) return false;
    var s = String(text);
    var isViteHmr =
      s.indexOf('vite-hmr') !== -1 ||
      s.indexOf('[vite] connecting') !== -1 ||
      s.indexOf('[vite] failed to connect to websocket') !== -1 ||
      s.indexOf('/@vite/client') !== -1 ||
      (s.indexOf('WebSocket') !== -1 && (s.indexOf('token=') !== -1 || s.indexOf('24678') !== -1 || s.indexOf('vite') !== -1));
    var isIframeCrossOrigin = s.indexOf('Blocked a frame with origin') !== -1 || s.indexOf('cross-origin frame') !== -1;
    return isViteHmr || isIframeCrossOrigin;
  }
  var origConsoleError = console.error;
  console.error = function () {
    var args = Array.prototype.slice.call(arguments);
    var combined = args
      .map(function (a) {
        return String(a && a.message ? a.message : a && a.stack ? a.stack : a);
      })
      .join(' ');
    if (isBenignHmrOrIframeNoise(combined)) {
      return;
    }
    origConsoleError.apply(console, args);
  };
  window.addEventListener(
    'unhandledrejection',
    function (e) {
      var msg = String(e && e.reason ? e.reason.message || e.reason : '');
      if (isBenignHmrOrIframeNoise(msg)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );
  window.addEventListener(
    'error',
    function (e) {
      var msg = String(e && e.message ? e.message : '');
      var isOpaqueCrossOriginScriptError =
        msg === 'Script error.' && !e.filename && !e.lineno && !e.colno && !e.error;
      if (isBenignHmrOrIframeNoise(msg) || isOpaqueCrossOriginScriptError) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // 4. CSP-safe automatic recovery & boot watchdog so the app can never stay stuck on a blank screen
  var bootErrors = (window.__ghorzahBootErrors = window.__ghorzahBootErrors || []);
  function recordBootError(msg) {
    if (!msg) return;
    var text = String(msg).slice(0, 320);
    if (bootErrors.length < 8 && bootErrors.indexOf(text) === -1) {
      bootErrors.push(text);
    }
  }

  var recoveryStarted = false;
  function clearCachesAndReload(forceCacheBust, preserveImages) {
    var tasks = [];
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then(function (regs) {
              return Promise.all(
                regs.map(function (r) {
                  return r.unregister().catch(function () {});
                })
              );
            })
            .catch(function () {})
        );
      }
      if ('caches' in window && window.caches.keys) {
        tasks.push(
          window.caches
            .keys()
            .then(function (keys) {
              return Promise.all(
                keys
                  .filter(function (k) {
                    if (!preserveImages) return true;
                    return k !== 'ghorzah-images-cache-v2' && k !== 'ghorzah-images-cache';
                  })
                  .map(function (k) {
                    return window.caches.delete(k).catch(function () {});
                  })
              );
            })
            .catch(function () {})
        );
      }
    } catch (err) {}
    Promise.all(tasks).finally(function () {
      try {
        if (forceCacheBust) {
          var url = new URL(window.location.href);
          url.searchParams.set('_gh_r', String(Date.now()));
          window.location.replace(url.toString());
        } else {
          window.location.reload();
        }
      } catch (err) {
        try {
          window.location.reload();
        } catch (err2) {}
      }
    });
  }

  function trySingleAutoRecovery() {
    if (recoveryStarted) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    var key = 'ghorzah_entry_recover_at';
    var now = Date.now();
    var canPersistGuard = false;
    try {
      var last = Number(sessionStorage.getItem(key) || '0');
      if (last && now - last < 60000) return false;
      sessionStorage.setItem(key, String(now));
      canPersistGuard = true;
    } catch (err) {
      try {
        var nameMarker = String(window.name || '');
        var match = nameMarker.match(/ghorzah_rec_(\d+)/);
        if (match && now - Number(match[1]) < 60000) return false;
        window.name = nameMarker.replace(/ghorzah_rec_\d+/g, '') + ' ghorzah_rec_' + now;
        canPersistGuard = true;
      } catch (err2) {
        canPersistGuard = false;
      }
    }
    if (!canPersistGuard) return false;
    recoveryStarted = true;
    clearCachesAndReload(true, true);
    return true;
  }

  function renderRecoveryUi(reason) {
    if (reason) recordBootError(reason);
    try {
      var root = document.getElementById('root');
      if (!root) return;
      if (window.__ghorzahAppMounted && !document.getElementById('ghorzah-boot-shell')) return;
      root.textContent = '';

      var wrap = document.createElement('div');
      wrap.setAttribute('dir', 'rtl');
      wrap.style.cssText =
        'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:#E6DBC7;color:#171C20;font-family:Cairo,Tajawal,system-ui,-apple-system,sans-serif;';

      var card = document.createElement('div');
      card.style.cssText =
        'max-width:440px;width:100%;background:#F3EBD9;border:1px solid #C9B99B;border-radius:24px;padding:24px;text-align:center;box-shadow:0 16px 40px -16px rgba(10,26,33,0.25);';

      var badge = document.createElement('div');
      badge.textContent = 'غ';
      badge.style.cssText =
        'width:52px;height:52px;margin:0 auto 14px;border-radius:16px;background:#102B33;color:#DFC2A0;border:1px solid rgba(184,117,66,0.5);display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;';

      var title = document.createElement('h1');
      title.textContent = 'تعذر تحميل واجهة غُرزة تلقائياً';
      title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:800;color:#102B33;';

      var desc = document.createElement('p');
      desc.textContent =
        'قد يكون هناك ملف مخزن قديم في المتصفح أو انقطاع مؤقت أثناء تحميل النظام. اضغط الزر أدناه لتنظيف الكاش وإعادة التشغيل.';
      desc.style.cssText = 'margin:0 0 16px;font-size:13px;line-height:1.7;color:#4F565B;';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'تنظيف الكاش وإعادة التشغيل الآن';
      btn.style.cssText =
        'width:100%;padding:12px 16px;border-radius:14px;border:1px solid rgba(184,117,66,0.45);background:#143C42;color:#FFFFFF;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;';
      btn.onclick = function () {
        btn.disabled = true;
        btn.textContent = 'جاري تنظيف الكاش وإعادة التشغيل...';
        clearCachesAndReload(true, true);
      };

      card.appendChild(badge);
      card.appendChild(title);
      card.appendChild(desc);

      if (bootErrors.length > 0) {
        var diag = document.createElement('div');
        diag.setAttribute('dir', 'ltr');
        diag.textContent = bootErrors.join(' | ');
        diag.style.cssText =
          'margin:0 0 16px;padding:10px 12px;border-radius:12px;background:#ECE2CE;border:1px solid #C9B99B;font-size:11px;font-family:monospace;color:#9C2032;word-break:break-word;text-align:left;';
        card.appendChild(diag);
      }

      card.appendChild(btn);
      wrap.appendChild(card);
      root.appendChild(wrap);
    } catch (err) {}
  }

  window.__ghorzahShowRecovery = renderRecoveryUi;

  window.addEventListener(
    'unhandledrejection',
    function (e) {
      var msg = String(e && e.reason ? e.reason.message || e.reason : '');
      if (msg && !isBenignHmrOrIframeNoise(msg)) {
        recordBootError(msg);
      }
    },
    false
  );

  window.addEventListener(
    'error',
    function (e) {
      var target = e && e.target;
      if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
        var assetUrl = String(target.src || target.href || '');
        if (assetUrl) {
          recordBootError('Failed asset: ' + assetUrl);
        }
        if (
          (assetUrl.indexOf('/assets/') !== -1 || assetUrl.indexOf('/src/') !== -1) &&
          (assetUrl.indexOf('.js') !== -1 || assetUrl.indexOf('.tsx') !== -1 || assetUrl.indexOf('.css') !== -1)
        ) {
          trySingleAutoRecovery();
        }
        return;
      }
      var msg = String(e && e.message ? e.message : '');
      if (msg && !isBenignHmrOrIframeNoise(msg)) {
        recordBootError(msg);
      }
      var lower = msg.toLowerCase();
      if (
        lower.indexOf('expected a javascript') !== -1 ||
        lower.indexOf('failed to fetch dynamically imported module') !== -1 ||
        lower.indexOf('importing a module script failed') !== -1
      ) {
        trySingleAutoRecovery();
      }
    },
    true
  );

  // Boot watchdog: if React has not mounted within 20s, attempt one clean recovery (preserving image cache) or show recovery UI
  window.setTimeout(function () {
    if (window.__ghorzahAppMounted) return;
    var root = document.getElementById('root');
    var stillBooting = !root || root.children.length === 0 || Boolean(document.getElementById('ghorzah-boot-shell'));
    if (!stillBooting) return;
    if (!trySingleAutoRecovery()) {
      renderRecoveryUi(bootErrors.length === 0 ? 'Boot timeout: main application bundle did not mount.' : '');
    }
  }, 20000);
})();
