import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from './supabaseClient';
import {
  ShieldCheck,
  FileText,
  Upload,
  FolderPlus,
  Search,
  Eye,
  Download,
  Trash2,
  Edit3,
  Settings,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Printer,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Link as LinkIcon,
  Lock,
  RefreshCw,
  X,
  BookOpen
} from 'lucide-react';

const DEFAULT_COMPONENTS = [
  { id: 1, code: 'K1', name: 'Usaha Pengembangan Madrasah', targetCount: 7 },
  { id: 2, code: 'K2', name: 'Pelaksanaan Tugas Manajerial', targetCount: 10 },
  { id: 3, code: 'K3', name: 'Pengembangan Kewirausahaan', targetCount: 5 },
  { id: 4, code: 'K4', name: 'Supervisi kepada Guru dan Tenaga Kependidikan', targetCount: 4 },
  { id: 5, code: 'K5', name: 'Hasil Kinerja Kepala Madrasah', targetCount: 4 }
];

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '-';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function compareIndicator(a, b) {
  const partsA = String(a.indicator_code || '').split('.').map(Number);
  const partsB = String(b.indicator_code || '').split('.').map(Number);
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const numA = isNaN(partsA[i]) ? 0 : partsA[i];
    const numB = isNaN(partsB[i]) ? 0 : partsB[i];
    if (numA !== numB) return numA - numB;
  }
  return a.title.localeCompare(b.title);
}

export default function App() {
  // State Sesi & Konfigurasi
  const [role, setRole] = useState(() => sessionStorage.getItem('epkkm_role') || null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState('');

  const [settings, setSettings] = useState({
    madrasah_name: 'MI Salafiyah Wareng',
    assessment_year: '2026',
    mode: 'tahunan',
    admin_pin: '123456',
    supervisor_pin: '654321',
    supervisor_active: true,
    components: DEFAULT_COMPONENTS
  });

  const [documents, setDocuments] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [viewerIndex, setViewerIndex] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const viewerRef = useRef(null);

  // Form States
  const [formData, setFormData] = useState({
    component_id: 1,
    indicator_code: '1.1',
    title: '',
    evidence_type: 'pdf',
    external_url: '',
    file: null
  });
  const [submitting, setSubmitting] = useState(false);

  // Bulk Upload States
  const [bulkComponentId, setBulkComponentId] = useState(1);
  const [bulkFiles, setBulkFiles] = useState([]);

  // Settings Form State
  const [settingsDraft, setSettingsDraft] = useState(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  async function fetchInitialData() {
    setLoading(true);
    setDbError('');
    try {
      const { data: cfg, error: cfgErr } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 1)
        .single();

      if (cfgErr) throw cfgErr;
      if (cfg) {
        setSettings(cfg);
      }

      const { data: docs, error: docsErr } = await supabase
        .from('pkkm_documents')
        .select('*')
        .order('created_at', { ascending: true });

      if (docsErr) throw docsErr;
      setDocuments((docs || []).sort(compareIndicator));
    } catch (err) {
      console.error('Supabase fetch error:', err);
      setDbError(
        'Belum terhubung ke database Supabase. Pastikan file .env sudah diisi dan skrip supabase_setup.sql telah dijalankan.'
      );
    } finally {
      setLoading(false);
    }
  }

  // Komponen aktif sesuai mode (4 untuk Tahunan, 5 untuk 4 Tahunan)
  const activeComponents = useMemo(() => {
    const list = settings.components || DEFAULT_COMPONENTS;
    return settings.mode === 'tahunan' ? list.slice(0, 4) : list.slice(0, 5);
  }, [settings]);

  // Filter Dokumen
  const filteredDocuments = useMemo(() => {
    const validCompIds = new Set(activeComponents.map((c) => c.id));
    return documents
      .filter((doc) => validCompIds.has(doc.component_id))
      .filter((doc) => (activeTab === 'all' ? true : doc.component_id === Number(activeTab)))
      .filter((doc) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.indicator_code.toLowerCase().includes(q)
        );
      })
      .sort(compareIndicator);
  }, [documents, activeComponents, activeTab, searchQuery]);

  // Statistik Kelengkapan
  const stats = useMemo(() => {
    const totalTarget = activeComponents.reduce((acc, c) => acc + (Number(c.targetCount) || 0), 0);
    const validIds = new Set(activeComponents.map((c) => c.id));
    const uploadedCount = documents.filter((d) => validIds.has(d.component_id)).length;
    const percentage = totalTarget > 0 ? Math.min(100, Math.round((uploadedCount / totalTarget) * 100)) : 0;
    return { totalTarget, uploadedCount, percentage };
  }, [activeComponents, documents]);

  // Login Handler
  function handleLogin(e) {
    e.preventDefault();
    setPinError('');
    const cleanPin = pinInput.trim();

    if (cleanPin === settings.admin_pin) {
      setRole('admin');
      sessionStorage.setItem('epkkm_role', 'admin');
      setPinInput('');
    } else if (cleanPin === settings.supervisor_pin) {
      if (!settings.supervisor_active) {
        setPinError('Akses PIN Pengawas sedang dinonaktifkan oleh Admin Madrasah.');
        return;
      }
      setRole('pengawas');
      sessionStorage.setItem('epkkm_role', 'pengawas');
      setPinInput('');
    } else {
      setPinError('PIN tidak valid, silakan coba lagi.');
    }
  }

  function handleLogout() {
    setRole(null);
    sessionStorage.removeItem('epkkm_role');
    setActiveTab('all');
    setSearchQuery('');
  }

  // Buka Modal Tambah Dokumen
  function openAddModal(defaultCompId = 1) {
    const compDocs = documents.filter((d) => d.component_id === defaultCompId);
    const nextNum = compDocs.length + 1;
    setEditingDoc(null);
    setFormData({
      component_id: defaultCompId,
      indicator_code: `${defaultCompId}.${nextNum}`,
      title: '',
      evidence_type: 'pdf',
      external_url: '',
      file: null
    });
    setShowAddModal(true);
  }

  // Simpan Dokumen Baru / Edit
  async function handleSaveDocument(e) {
    e.preventDefault();
    if (!formData.title.trim()) return;
    setSubmitting(true);

    try {
      let fileUrl = editingDoc?.file_url || '';
      let filePath = editingDoc?.file_path || null;
      let fileSize = editingDoc?.file_size || '-';

      if (formData.evidence_type === 'pdf') {
        if (formData.file) {
          if (formData.file.type !== 'application/pdf') {
            alert('Hanya file format .PDF yang diperbolehkan.');
            setSubmitting(false);
            return;
          }
          if (formData.file.size > 20 * 1024 * 1024) {
            alert('Ukuran file maksimal adalah 20 MB.');
            setSubmitting(false);
            return;
          }

          // Hapus file lama jika sedang edit dan mengganti file
          if (editingDoc?.file_path) {
            await supabase.storage.from('pkkm-pdfs').remove([editingDoc.file_path]);
          }

          const safeName = formData.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const storagePath = `komponen-${formData.component_id}/${Date.now()}_${safeName}`;

          const { error: uploadErr } = await supabase.storage
            .from('pkkm-pdfs')
            .upload(storagePath, formData.file, { contentType: 'application/pdf' });

          if (uploadErr) throw uploadErr;

          const { data: pubData } = supabase.storage
            .from('pkkm-pdfs')
            .getPublicUrl(storagePath);

          fileUrl = pubData.publicUrl;
          filePath = storagePath;
          fileSize = formatBytes(formData.file.size);
        } else if (!editingDoc) {
          alert('Silakan pilih file PDF terlebih dahulu.');
          setSubmitting(false);
          return;
        }
      } else {
        if (!formData.external_url.trim()) {
          alert('Silakan masukkan tautan Google Drive / Video.');
          setSubmitting(false);
          return;
        }
        fileUrl = formData.external_url.trim();
        filePath = null;
        fileSize = 'Tautan Cloud';
      }

      const payload = {
        component_id: Number(formData.component_id),
        indicator_code: formData.indicator_code.trim(),
        title: formData.title.trim(),
        evidence_type: formData.evidence_type,
        file_path: filePath,
        file_url: fileUrl,
        file_size: fileSize,
        assessment_year: settings.assessment_year
      };

      if (editingDoc) {
        const { error } = await supabase
          .from('pkkm_documents')
          .update(payload)
          .eq('id', editingDoc.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('pkkm_documents').insert([payload]);
        if (error) throw error;
      }

      await fetchInitialData();
      setShowAddModal(false);
    } catch (err) {
      alert('Gagal menyimpan dokumen: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Bulk Upload PDF
  async function handleBulkUpload(e) {
    e.preventDefault();
    if (bulkFiles.length === 0) return;
    setSubmitting(true);

    try {
      const compId = Number(bulkComponentId);
      let currentCount = documents.filter((d) => d.component_id === compId).length;

      for (const file of bulkFiles) {
        if (file.type !== 'application/pdf') continue;
        currentCount += 1;
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `komponen-${compId}/${Date.now()}_${currentCount}_${safeName}`;

        const { error: upErr } = await supabase.storage
          .from('pkkm-pdfs')
          .upload(storagePath, file, { contentType: 'application/pdf' });

        if (upErr) throw upErr;

        const { data: pubData } = supabase.storage
          .from('pkkm-pdfs')
          .getPublicUrl(storagePath);

        const cleanTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');

        await supabase.from('pkkm_documents').insert([
          {
            component_id: compId,
            indicator_code: `${compId}.${currentCount}`,
            title: cleanTitle,
            evidence_type: 'pdf',
            file_path: storagePath,
            file_url: pubData.publicUrl,
            file_size: formatBytes(file.size),
            assessment_year: settings.assessment_year
          }
        ]);
      }

      await fetchInitialData();
      setBulkFiles([]);
      setShowBulkModal(false);
    } catch (err) {
      alert('Terjadi kendala saat unggah massal: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Hapus Dokumen
  async function handleDeleteDocument(doc) {
    if (!window.confirm(`Hapus dokumen "${doc.indicator_code} - ${doc.title}"?`)) return;
    try {
      if (doc.file_path) {
        await supabase.storage.from('pkkm-pdfs').remove([doc.file_path]);
      }
      const { error } = await supabase.from('pkkm_documents').delete().eq('id', doc.id);
      if (error) throw error;
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    } catch (err) {
      alert('Gagal menghapus dokumen: ' + err.message);
    }
  }

  // Simpan Pengaturan
  async function handleSaveSettings(e) {
    e.preventDefault();
    if (settingsDraft.admin_pin === settingsDraft.supervisor_pin) {
      alert('PIN Admin dan PIN Pengawas tidak boleh sama.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('app_settings')
        .update({
          madrasah_name: settingsDraft.madrasah_name,
          assessment_year: settingsDraft.assessment_year,
          mode: settingsDraft.mode,
          admin_pin: settingsDraft.admin_pin,
          supervisor_pin: settingsDraft.supervisor_pin,
          supervisor_active: settingsDraft.supervisor_active,
          components: settingsDraft.components,
          updated_at: new Date().toISOString()
        })
        .eq('id', 1);

      if (error) throw error;
      setSettings(settingsDraft);
      setShowSettingsModal(false);
    } catch (err) {
      alert('Gagal menyimpan pengaturan: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement && viewerRef.current) {
      viewerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }

  // ============================================================================
  // HALAMAN LOGIN PIN
  // ============================================================================
  if (!role) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-emerald-100">
          <div className="bg-emerald-800 px-8 py-8 text-center text-white relative">
            <div className="w-16 h-16 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/25">
              <BookOpen className="w-8 h-8 text-amber-300" />
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-950/60 text-amber-300 text-xs font-semibold tracking-wider uppercase mb-2">
              Tahun Penilaian {settings.assessment_year}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">
              E-PKKM Digital
            </h1>
            <p className="text-emerald-100 text-sm mt-1 font-medium">
              {settings.madrasah_name}
            </p>
          </div>

          <form onSubmit={handleLogin} className="p-8 space-y-5">
            {dbError && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                <strong>Catatan Konfigurasi:</strong> {dbError}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Masukkan PIN Akses (Admin / Pengawas)
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••••"
                  className="w-full pl-11 pr-4 py-3.5 text-center text-xl font-bold tracking-[0.35em] rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 outline-none transition"
                  required
                />
              </div>
            </div>

            {pinError && (
              <div className="flex items-center gap-2 text-rose-600 bg-rose-50 border border-rose-200 px-4 py-3 rounded-xl text-sm font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-lg shadow-emerald-700/25 transition flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>{loading ? 'Memuat Sistem...' : 'Masuk ke Aplikasi'}</span>
            </button>

            <p className="text-center text-xs text-slate-400 pt-2">
              Sistem Arsip Bukti Fisik Penilaian Kinerja Kepala Madrasah
            </p>
          </form>
        </div>
      </div>
    );
  }

  const currentViewedDoc = viewerIndex !== null ? filteredDocuments[viewerIndex] : null;

  // ============================================================================
  // HALAMAN UTAMA (ADMIN & PENGAWAS)
  // ============================================================================
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Navbar */}
      <header className="bg-emerald-900 text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <BookOpen className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base sm:text-lg leading-tight">
                  E-PKKM {settings.madrasah_name}
                </h1>
                <span className="hidden md:inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-800 text-amber-300 border border-emerald-700">
                  {settings.mode === 'tahunan' ? 'PKKM Tahunan (4 Komponen)' : 'PKKM 4 Tahunan (5 Komponen)'}
                </span>
              </div>
              <p className="text-xs text-emerald-200">
                Periode Penilaian {settings.assessment_year}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                role === 'admin'
                  ? 'bg-amber-400 text-emerald-950'
                  : 'bg-sky-100 text-sky-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {role === 'admin' ? 'Mode Admin' : 'Mode Pengawas (Baca)'}
            </span>

            {role === 'admin' && (
              <button
                onClick={() => {
                  setSettingsDraft(JSON.parse(JSON.stringify(settings)));
                  setShowSettingsModal(true);
                }}
                className="p-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white transition"
                title="Pengaturan PIN & Instrumen"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}

            <button
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Progress Bar & Ringkasan Kesiapan */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-slate-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Progres Kelengkapan Bukti Fisik ({stats.uploadedCount} dari {stats.totalTarget} Indikator)
              </span>
              <span className="font-extrabold text-emerald-700">{stats.percentage}%</span>
            </div>
            <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 rounded-full transition-all duration-500"
                style={{ width: `${stats.percentage}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowPrintModal(true)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-2 transition"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Cetak Inventaris</span>
            </button>

            {role === 'admin' && (
              <>
                <button
                  onClick={() => {
                    setBulkComponentId(activeTab === 'all' ? 1 : Number(activeTab));
                    setBulkFiles([]);
                    setShowBulkModal(true);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-sm font-semibold flex items-center gap-2 transition"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Unggah Banyak</span>
                </button>
                <button
                  onClick={() => openAddModal(activeTab === 'all' ? 1 : Number(activeTab))}
                  className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-sm flex items-center gap-2 transition"
                >
                  <Upload className="w-4 h-4" />
                  <span>Tambah Dokumen</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab Komponen & Pencarian */}
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition ${
                  activeTab === 'all'
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Semua Komponen ({stats.uploadedCount})
              </button>

              {activeComponents.map((comp) => {
                const count = documents.filter((d) => d.component_id === comp.id).length;
                const isSelected = String(activeTab) === String(comp.id);
                return (
                  <button
                    key={comp.id}
                    onClick={() => setActiveTab(comp.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition flex items-center gap-2 ${
                      isSelected
                        ? 'bg-emerald-800 text-white shadow-sm'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>
                      {comp.code}. {comp.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        isSelected
                          ? 'bg-emerald-950 text-amber-300'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}/{comp.targetCount}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode (1.1) atau judul..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Daftar Dokumen */}
        {filteredDocuments.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">Belum ada dokumen ditemukan</h3>
            <p className="text-sm text-slate-500 mt-1">
              {role === 'admin'
                ? 'Klik tombol "Tambah Dokumen" atau "Unggah Banyak" untuk mulai mengisi berkas.'
                : 'Belum ada berkas bukti fisik pada kategori atau kata kunci ini.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocuments.map((doc, idx) => {
              const comp = activeComponents.find((c) => c.id === doc.component_id);
              const isLink = doc.evidence_type === 'link';
              return (
                <div
                  key={doc.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-extrabold">
                        Indikator {doc.indicator_code}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        {doc.file_size}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-800 text-base leading-snug line-clamp-2">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-1">
                      {comp ? `${comp.code} — ${comp.name}` : `Komponen ${doc.component_id}`}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    {isLink ? (
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Buka Tautan</span>
                      </a>
                    ) : (
                      <button
                        onClick={() => setViewerIndex(idx)}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat PDF</span>
                      </button>
                    )}

                    {!isLink && (
                      <a
                        href={doc.file_url}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition"
                        title="Unduh PDF"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    )}

                    {role === 'admin' && (
                      <>
                        <button
                          onClick={() => {
                            setEditingDoc(doc);
                            setFormData({
                              component_id: doc.component_id,
                              indicator_code: doc.indicator_code,
                              title: doc.title,
                              evidence_type: doc.evidence_type || 'pdf',
                              external_url: doc.evidence_type === 'link' ? doc.file_url : '',
                              file: null
                            });
                            setShowAddModal(true);
                          }}
                          className="p-2 rounded-xl border border-slate-200 hover:bg-amber-50 hover:text-amber-700 text-slate-600 transition"
                          title="Edit Dokumen"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteDocument(doc)}
                          className="p-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-600 transition"
                          title="Hapus Dokumen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ========================================================================
          MODAL 1: BUILT-IN PDF VIEWER DENGAN NAVIGASI SEBELUMNYA / BERIKUTNYA
         ======================================================================== */}
      {currentViewedDoc && (
        <div
          ref={viewerRef}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex flex-col"
        >
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-xs font-extrabold shrink-0">
                {currentViewedDoc.indicator_code}
              </span>
              <h3 className="font-bold text-sm sm:text-base truncate">
                {currentViewedDoc.title}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                disabled={viewerIndex <= 0}
                onClick={() => setViewerIndex((i) => Math.max(0, i - 1))}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Sebelumnya</span>
              </button>

              <span className="text-xs text-slate-400 px-1">
                {viewerIndex + 1} / {filteredDocuments.length}
              </span>

              <button
                disabled={viewerIndex >= filteredDocuments.length - 1}
                onClick={() =>
                  setViewerIndex((i) => Math.min(filteredDocuments.length - 1, i + 1))
                }
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={toggleFullscreen}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                title="Layar Penuh"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <a
                href={currentViewedDoc.file_url}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Unduh</span>
              </a>

              <button
                onClick={() => {
                  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
                  setIsFullscreen(false);
                  setViewerIndex(null);
                }}
                className="p-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-800 flex items-center justify-center">
            {currentViewedDoc.evidence_type === 'link' ? (
              <div className="bg-white p-8 rounded-2xl text-center max-w-md space-y-4">
                <LinkIcon className="w-12 h-12 text-sky-600 mx-auto" />
                <h4 className="font-bold text-lg text-slate-800">
                  Dokumen Berupa Tautan Eksternal
                </h4>
                <p className="text-sm text-slate-600">{currentViewedDoc.title}</p>
                <a
                  href={currentViewedDoc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 text-white font-bold text-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  Buka di Tab Baru
                </a>
              </div>
            ) : (
              <iframe
                src={currentViewedDoc.file_url}
                title={currentViewedDoc.title}
                className="w-full h-full border-0"
              />
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 2: TAMBAH / EDIT DOKUMEN
         ======================================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingDoc ? 'Edit Dokumen PKKM' : 'Tambah Bukti Fisik PKKM'}
              </h3>
              <button onClick={() => setShowAddModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDocument} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Komponen Penilaian
                  </label>
                  <select
                    value={formData.component_id}
                    onChange={(e) =>
                      setFormData({ ...formData, component_id: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  >
                    {activeComponents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}. {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kode Indikator
                  </label>
                  <input
                    type="text"
                    value={formData.indicator_code}
                    onChange={(e) =>
                      setFormData({ ...formData, indicator_code: e.target.value })
                    }
                    placeholder="1.1"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Dokumen / Bukti Fisik
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Contoh: Dokumen RKJM & RKT Madrasah 2026"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Jenis Bukti Fisik
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, evidence_type: 'pdf' })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                      formData.evidence_type === 'pdf'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Unggah File PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, evidence_type: 'link' })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                      formData.evidence_type === 'link'
                        ? 'bg-sky-50 border-sky-600 text-sky-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Tautan GDrive / Video
                  </button>
                </div>
              </div>

              {formData.evidence_type === 'pdf' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pilih File PDF (Maks. 20 MB)
                  </label>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) =>
                      setFormData({ ...formData, file: e.target.files?.[0] || null })
                    }
                    className="w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    URL Google Drive / YouTube
                  </label>
                  <input
                    type="url"
                    value={formData.external_url}
                    onChange={(e) =>
                      setFormData({ ...formData, external_url: e.target.value })
                    }
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Dokumen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 3: UNGGAH BANYAK PDF SEKALIGUS (BULK UPLOAD)
         ======================================================================== */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Unggah Banyak File PDF Sekaligus</h3>
              <button onClick={() => setShowBulkModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBulkUpload} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tujuan Komponen Penilaian
                </label>
                <select
                  value={bulkComponentId}
                  onChange={(e) => setBulkComponentId(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                >
                  {activeComponents.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}. {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Pilih Beberapa File PDF (Nama file otomatis menjadi judul)
                </label>
                <input
                  type="file"
                  multiple
                  accept="application/pdf"
                  onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
                  className="w-full text-sm file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700"
                  required
                />
                {bulkFiles.length > 0 && (
                  <p className="text-xs text-emerald-700 font-semibold mt-2">
                    {bulkFiles.length} file PDF siap diunggah.
                  </p>
                )}
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || bulkFiles.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold"
                >
                  {submitting ? 'Mengunggah...' : `Unggah ${bulkFiles.length} File`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 4: PENGATURAN PIN, MODE TAHUNAN/4 TAHUNAN, & KOMPONEN
         ======================================================================== */}
      {showSettingsModal && settingsDraft && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Pengaturan Sistem & Keamanan PIN</h3>
              <button onClick={() => setShowSettingsModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nama Madrasah
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.madrasah_name}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, madrasah_name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tahun Penilaian
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.assessment_year}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, assessment_year: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Jenis Instrumen Penilaian
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSettingsDraft({ ...settingsDraft, mode: 'tahunan' })}
                    className={`p-3 rounded-xl border text-left ${
                      settingsDraft.mode === 'tahunan'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="font-bold text-sm">PKKM Tahunan</div>
                    <div className="text-xs text-slate-500">4 Komponen Penilaian Utama</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsDraft({ ...settingsDraft, mode: 'empat_tahunan' })
                    }
                    className={`p-3 rounded-xl border text-left ${
                      settingsDraft.mode === 'empat_tahunan'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="font-bold text-sm">PKKM 4 Tahunan</div>
                    <div className="text-xs text-slate-500">5 Komponen (+ Hasil Kinerja)</div>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600">
                  Pengaturan PIN Akses
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      PIN Admin (Operator)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.admin_pin}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, admin_pin: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      PIN Pengawas Madrasah
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={settingsDraft.supervisor_pin}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            supervisor_pin: e.target.value
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                        required
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsDraft({
                            ...settingsDraft,
                            supervisor_pin: String(Math.floor(100000 + Math.random() * 900000))
                          })
                        }
                        className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold flex items-center gap-1"
                        title="Acak PIN Baru"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.supervisor_active}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        supervisor_active: e.target.checked
                      })
                    }
                    className="w-4 h-4 rounded text-emerald-600"
                  />
                  <span className="text-xs font-semibold text-slate-700">
                    Aktifkan Akses Masuk untuk Pengawas (Matikan setelah penilaian selesai)
                  </span>
                </label>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-600">
                  Kustomisasi Nama Komponen & Target Jumlah Indikator
                </h4>
                {settingsDraft.components.map((comp, idx) => (
                  <div key={comp.id} className="flex items-center gap-2">
                    <span className="text-xs font-bold w-8 text-slate-500">{comp.code}</span>
                    <input
                      type="text"
                      value={comp.name}
                      onChange={(e) => {
                        const updated = [...settingsDraft.components];
                        updated[idx].name = e.target.value;
                        setSettingsDraft({ ...settingsDraft, components: updated });
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={comp.targetCount}
                      onChange={(e) => {
                        const updated = [...settingsDraft.components];
                        updated[idx].targetCount = Number(e.target.value);
                        setSettingsDraft({ ...settingsDraft, components: updated });
                      }}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-center"
                      title="Target Berkas"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================
          MODAL 5: CETAK DAFTAR INVENTARIS BUKTI FISIK
         ======================================================================== */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between no-print">
              <h3 className="font-bold text-base">Pratinjau Cetak Daftar Inventaris PKKM</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  Cetak / Simpan PDF
                </button>
                <button onClick={() => setShowPrintModal(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="printable-inventory" className="p-8 overflow-y-auto text-slate-900 space-y-6">
              <div className="text-center border-b-2 border-slate-900 pb-4">
                <h2 className="text-lg font-extrabold uppercase">
                  Daftar Inventaris Bukti Fisik Digital (E-PKKM)
                </h2>
                <p className="text-base font-bold uppercase">{settings.madrasah_name}</p>
                <p className="text-xs text-slate-600 mt-1">
                  Jenis Penilaian: {settings.mode === 'tahunan' ? 'PKKM Tahunan' : 'PKKM 4 Tahunan'} | Tahun {settings.assessment_year}
                </p>
              </div>

              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-2.5 py-2 text-center w-12">No</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-center w-20">Indikator</th>
                    <th className="border border-slate-400 px-3 py-2 text-left">Nama Dokumen / Bukti Fisik</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-center w-24">Format</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-center w-20">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {documents
                    .filter((d) => activeComponents.some((c) => c.id === d.component_id))
                    .sort(compareIndicator)
                    .map((doc, idx) => (
                      <tr key={doc.id}>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-center font-bold">
                          {doc.indicator_code}
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5">{doc.title}</td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-center uppercase">
                          {doc.evidence_type}
                        </td>
                        <td className="border border-slate-400 px-2.5 py-1.5 text-center font-bold">
                          Ada
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-bold">Pengawas Madrasah</p>
                  <div className="h-16" />
                  <p className="font-bold underline">( ................................................ )</p>
                </div>
                <div>
                  <p>Wareng, ............................ {settings.assessment_year}</p>
                  <p className="font-bold">Kepala {settings.madrasah_name}</p>
                  <div className="h-16" />
                  <p className="font-bold underline">( ................................................ )</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
