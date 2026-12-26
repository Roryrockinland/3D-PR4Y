import React, { useEffect, useState } from 'react';
import { X, Database, Save, FolderOpen, Copy, Trash2, Clock } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  listProjectsFromDb,
  saveProjectToDb,
  loadProjectFromDb,
  duplicateProjectInDb,
  deleteProjectFromDb,
} from '../utils/indexedDbStorage';

export default function ProjectDbModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.projectDb));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const applyLoadedDbProject = useBimStore((s) => s.applyLoadedDbProject);

  const [projects, setProjects] = useState([]);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const refreshList = async () => {
    try {
      const rows = await listProjectsFromDb();
      setProjects(rows);
    } catch (err) {
      setNotice('Gagal membaca PR4Y_BIM_DB: ' + (err?.message || 'Error'));
    }
  };

  useEffect(() => {
    if (isOpen) {
      setNewName(budgetConfig?.projectName || 'Proyek 3D-PR4Y Baru');
      setNotice('');
      refreshList();
    }
  }, [isOpen, budgetConfig?.projectName]);

  if (!isOpen) return null;

  const handleSaveCurrent = async () => {
    setBusy(true);
    try {
      const st = useBimStore.getState();
      const saved = await saveProjectToDb({ name: newName.trim() || 'Proyek 3D-PR4Y', state: st });
      setNotice('Tersimpan ke IndexedDB: "' + saved.name + '"');
      setStatusMessage('Proyek "' + saved.name + '" tersimpan di PR4Y_BIM_DB.');
      await refreshList();
    } catch (err) {
      setNotice('Gagal menyimpan: ' + (err?.message || 'Error'));
    } finally {
      setBusy(false);
    }
  };

  const handleLoad = async (id) => {
    setBusy(true);
    try {
      const rec = await loadProjectFromDb(id);
      if (rec && rec.data) {
        applyLoadedDbProject(rec);
        setCommercialModal('projectDb', false);
      }
    } catch (err) {
      setNotice('Gagal memuat: ' + (err?.message || 'Error'));
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (id) => {
    setBusy(true);
    try {
      await duplicateProjectInDb(id);
      await refreshList();
      setNotice('Proyek berhasil diduplikasi.');
    } catch (err) {
      setNotice('Gagal duplikasi: ' + (err?.message || 'Error'));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setBusy(true);
    try {
      await deleteProjectFromDb(id);
      await refreshList();
      setNotice('Proyek dihapus dari PR4Y_BIM_DB.');
    } catch (err) {
      setNotice('Gagal menghapus: ' + (err?.message || 'Error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Database size={16} className="text-sky-400" /> Manajer Proyek Lokal (IndexedDB: PR4Y_BIM_DB)
            </h2>
            <p className="text-[11px] text-slate-400">
              Auto-save aktif setiap 30 detik. Simpan, muat, duplikasi, atau hapus proyek lengkap secara lokal.
            </p>
          </div>
          <button onClick={() => setCommercialModal('projectDb', false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white">
            <X size={16} />
          </button>
        </div>

        <div className="p-4 border-b border-slate-800 bg-slate-900/70 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama proyek baru..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <button
            disabled={busy}
            onClick={handleSaveCurrent}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save size={14} /> Simpan Proyek Aktif
          </button>
        </div>

        {notice && (
          <div className="px-4 py-2 bg-emerald-950/60 border-b border-emerald-500/30 text-[11px] text-emerald-200 font-medium">
            {notice}
          </div>
        )}

        <div className="p-4 overflow-y-auto flex-1 space-y-2">
          {projects.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 rounded-xl bg-slate-950/60 border border-slate-800">
              Belum ada proyek tersimpan di PR4Y_BIM_DB. Klik "Simpan Proyek Aktif" di atas.
            </div>
          ) : (
            projects.map((proj) => (
              <div
                key={proj.id}
                className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-sky-500/50 transition flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-2 truncate">
                    <span>{proj.name}</span>
                    {proj.isAutoSave && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">AUTO-SAVE</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-1">
                    <span>{proj.elementCount || 0} Elemen</span>
                    <span>•</span>
                    <span>{proj.levelCount || 1} Lantai</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock size={10} /> {new Date(proj.updatedAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    disabled={busy}
                    onClick={() => handleLoad(proj.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <FolderOpen size={12} /> Muat
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDuplicate(proj.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300"
                    title="Duplikasi"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDelete(proj.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900 text-rose-300"
                    title="Hapus"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
