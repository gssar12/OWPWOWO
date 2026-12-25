import { Component, type ErrorInfo, type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './styles/stunningButton.css';
import { initTheme } from './utils/themeStorage';
import { initPWAServiceWorker, forceAppUpdate } from './utils/usePWAInstall';
import { preloadAllSystemImages } from './utils/offlineImagePreloader';
import { initDevSyncMonitor, isDynamicImportError, isStaleReactChunkError, trySingleSafeReload } from './utils/lazyWithRetry';

if (typeof window !== 'undefined') {
  initDevSyncMonitor();
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    try {
      const last = Number(sessionStorage.getItem('ghorzah_chunk_reload_at') || '0');
      if (!last || Date.now() - last > 20_000) {
        sessionStorage.setItem('ghorzah_chunk_reload_at', String(Date.now()));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; errorMsg: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'خطأ غير متوقع في الواجهة' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isDynamicImportError(error) || isStaleReactChunkError(error)) {
      const reloaded = trySingleSafeReload();
      if (reloaded) return;
    }
    console.error('[Ghorzah ErrorBoundary]:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen bg-[#F5F0E6] flex items-center justify-center p-4 font-sans">
          <div className="max-w-md w-full bg-[#FFFFFF] rounded-3xl border border-[#E3D9C6] shadow-xl p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#B87542]/15 border border-[#B87542]/35 flex items-center justify-center text-2xl">
              ⚙️
            </div>
            <h1 className="text-lg font-black text-[#171C20]">حدث تعارض مؤقت أثناء تحميل النظام</h1>
            <p className="text-xs text-[#4F565B] leading-relaxed">
              قد يكون السبب ملفاً مخزناً قديماً في المتصفح. اضغط الزر أدناه لتنظيف الكاش وإعادة تشغيل النظام فوراً.
            </p>
            <div className="p-2.5 rounded-xl bg-[#ECE2CE] border border-[#C9B99B] text-[11px] font-mono text-[#C44B5C] break-all" dir="ltr">
              {this.state.errorMsg}
            </div>
            <button
              type="button"
              onClick={() => forceAppUpdate()}
              className="w-full py-3 px-4 rounded-xl bg-[#143C42] hover:bg-[#224A4F] text-white border border-[#B87542]/45 font-black text-xs shadow-md cursor-pointer transition-all"
            >
              تنظيف الكاش وإعادة التشغيل الآن
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Apply saved theme immediately on startup (never block boot on restricted storage)
try {
  initTheme();
} catch {
  // ignore storage/theme initialization failures in restricted environments
}

// Initialize PWA Service Worker for full offline capabilities (production only)
try {
  initPWAServiceWorker();
} catch {
  // ignore service worker registration errors
}

// Preload and cache all built-in system images in the background for offline use
try {
  preloadAllSystemImages();
} catch {
  // ignore preload errors
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    (window as Window & { __ghorzahAppMounted?: boolean }).__ghorzahAppMounted = true;
    createRoot(rootEl).render(
      <StrictMode>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </StrictMode>,
    );
  } catch (err) {
    (window as Window & { __ghorzahAppMounted?: boolean }).__ghorzahAppMounted = false;
    const showRecovery = (window as Window & { __ghorzahShowRecovery?: (reason?: string) => void }).__ghorzahShowRecovery;
    if (typeof showRecovery === 'function') {
      showRecovery(err instanceof Error ? err.message : String(err));
    }
  }
}
