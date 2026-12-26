import React from 'react';

function getWebGLDiagSummary() {
  try {
    const d = typeof window !== 'undefined' ? window.__PR4Y_WEBGL_DIAGNOSTIC__ : null;
    if (!d || d.ok) return null;
    const parts = [];
    parts.push(`WebGL2: ${d.webgl2Supported ? 'OK' : 'Tidak tersedia'}`);
    parts.push(`WebGL1: ${d.webgl1Supported ? 'OK' : 'Tidak tersedia'}`);
    if (d.creationError) parts.push(`Browser: ${d.creationError}`);
    return parts.join(' • ');
  } catch {
    return null;
  }
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorStack: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || String(error),
      errorStack: error?.stack || '',
    };
  }

  componentDidCatch(error, info) {
    console.error('[WebBIM ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isWebGLErr = /webgl/i.test(this.state.errorMessage);
      if (isWebGLErr && typeof this.props.renderWebGLFallback === 'function') {
        return this.props.renderWebGLFallback({
          errorMessage: this.state.errorMessage,
          diagnostic: getWebGLDiagSummary(),
          onRetry: () => {
            this.props.onRetry?.();
            this.setState({ hasError: false, errorMessage: '', errorStack: '' });
          },
          onSwitchTo2D: this.props.onSwitchTo2D
            ? () => {
                this.setState({ hasError: false, errorMessage: '', errorStack: '' });
                this.props.onSwitchTo2D();
              }
            : null,
        });
      }
      const diag = isWebGLErr ? getWebGLDiagSummary() : null;
      return (
        <div className="w-full h-full min-h-[240px] flex items-center justify-center bg-slate-950 text-slate-100 p-6">
          <div className="max-w-lg w-full bg-slate-900 border border-rose-600/70 rounded-2xl p-5 shadow-2xl space-y-3">
            <div className="text-sm font-bold text-rose-400">
              {this.props.title || 'Terjadi Kesalahan Render pada WebBIM'}
            </div>
            <p className="text-xs text-slate-300 font-mono bg-slate-950 border border-slate-800 rounded p-2.5 break-words">
              {this.state.errorMessage}
            </p>
            {diag && (
              <p className="text-[10.5px] font-mono text-sky-300/90 bg-slate-950/70 border border-slate-800 rounded px-2.5 py-1.5 break-words">
                {diag}
              </p>
            )}
            {isWebGLErr && (
              <p className="text-[11px] text-amber-200/90 leading-relaxed">
                Browser Anda menolak membuat konteks WebGL 2.0. Tutup tab 3D/WebGL lain, aktifkan Graphics Acceleration (Hardware Acceleration) di pengaturan browser (chrome://settings/system atau edge://settings/system), lalu restart browser. Anda tetap bisa langsung bekerja memakai mode 2D Plan.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {this.props.onSwitchTo2D && (
                <button
                  onClick={() => {
                    this.setState({ hasError: false, errorMessage: '', errorStack: '' });
                    this.props.onSwitchTo2D();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
                >
                  Gunakan Mode 2D Plan
                </button>
              )}
              <button
                onClick={() => {
                  this.props.onRetry?.();
                  this.setState({ hasError: false, errorMessage: '', errorStack: '' });
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
              >
                Coba Muat Ulang Komponen
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
              >
                Reload Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
