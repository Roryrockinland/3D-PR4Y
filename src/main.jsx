import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Safe recovery if a new hosting update is extracted while this tab is still open
// and a lazy-loaded modal chunk fails to fetch. Never auto-reloads (protects unsaved edits).
function showUpdateBanner() {
  if (typeof document === 'undefined' || document.getElementById('pr4y-update-toast')) return;
  const bar = document.createElement('div');
  bar.id = 'pr4y-update-toast';
  bar.setAttribute('role', 'alert');
  bar.style.cssText =
    'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483200;' +
    'display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;' +
    'max-width:min(94vw,620px);padding:10px 14px;border-radius:14px;' +
    'background:rgba(15,23,42,0.96);border:1px solid rgba(192,132,252,0.65);' +
    'box-shadow:0 12px 32px rgba(0,0,0,0.55),0 0 20px rgba(168,85,247,0.3);' +
    'color:#f3e8ff;font:600 12px/1.35 system-ui,-apple-system,sans-serif;';

  const msg = document.createElement('span');
  msg.textContent =
    'Versi baru 3D-PR4Y tersedia. Simpan/download proyek Anda dulu, lalu klik Refresh.';

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.textContent = 'Refresh Sekarang';
  reloadBtn.style.cssText =
    'padding:6px 12px;border-radius:999px;border:none;cursor:pointer;' +
    'background:linear-gradient(135deg,#7928ca,#a855f7);color:#fff;font:700 11.5px system-ui,sans-serif;';
  reloadBtn.addEventListener('click', () => window.location.reload());

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = 'Tutup';
  closeBtn.style.cssText =
    'padding:6px 10px;border-radius:999px;border:1px solid rgba(192,132,252,0.35);cursor:pointer;' +
    'background:transparent;color:#d8b4fe;font:600 11.5px system-ui,sans-serif;';
  closeBtn.addEventListener('click', () => bar.remove());

  bar.appendChild(msg);
  bar.appendChild(reloadBtn);
  bar.appendChild(closeBtn);
  document.body.appendChild(bar);
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    showUpdateBanner();
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary title="3D-PR4Y mengalami kesalahan inisialisasi">
    <App />
  </ErrorBoundary>
);
