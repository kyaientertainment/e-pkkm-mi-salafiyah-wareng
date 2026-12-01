import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Lock, LogOut, Settings, FileText, ExternalLink,
  Trash2, Edit3, Plus, Search, CheckCircle2, AlertCircle, Printer,
  ChevronRight, ChevronDown, FolderOpen, Link as LinkIcon, Eye, X,
  Save, Shield, Layers, UploadCloud, Menu, Image as ImageIcon,
  FolderPlus, ListPlus, CornerDownRight, UserCheck, Users, MessageSquare,
  Download, Award
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from './supabaseClient';

const STORAGE_SESSION_KEY = 'epkkm_msw_session_v1';

const PREDICATE_OPTIONS = [
  { value: 'Baik Sekali', color: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  { value: 'Baik', color: 'bg-teal-100 text-teal-900 border-teal-300' },
  { value: 'Sedang', color: 'bg-amber-100 text-amber-900 border-amber-300' },
  { value: 'Buruk', color: 'bg-orange-100 text-orange-900 border-orange-300' },
  { value: 'Buruk Sekali', color: 'bg-red-100 text-red-900 border-red-300' }
];

const getPredicateBadgeStyle = (predicate) => {
  const found = PREDICATE_OPTIONS.find((p) => p.value === predicate);
  return found ? found.color : 'bg-slate-100 text-slate-800 border-slate-300';
};

const DEFAULT_COMPONENTS = [
  {
    id: 1,
    code: 'K1',
    name: 'Usaha Pengembangan Madrasah',
    submenus: [
      { id: '1.1', code: '1.1', name: 'Mengembangkan madrasah sesuai dengan kebutuhan', items: [] },
      { id: '1.2', code: '1.2', name: 'Mengelola perubahan dan pengembangan madrasah', items: [] },
      { id: '1.3', code: '1.3', name: 'Mengelola hubungan antara madrasah dan masyarakat', items: [] },
      { id: '1.4', code: '1.4', name: 'Mengelola pencapaian 8 SNP', items: [] },
      { id: '1.5', code: '1.5', name: 'Mengelola unit layanan khusus madrasah', items: [] },
      { id: '1.6', code: '1.6', name: 'Mengelola sistem informasi madrasah', items: [] },
      { id: '1.7', code: '1.7', name: 'Memanfaatkan kemajuan teknologi informasi', items: [] }
    ]
  },
  {
    id: 2,
    code: 'K2',
    name: 'Pelaksanaan Tugas Manajerial',
    submenus: [
      { id: '2.1', code: '2.1', name: 'Menyusun perencanaan madrasah', items: [] },
      { id: '2.2', code: '2.2', name: 'Memimpin madrasah dalam pendayagunaan sumber daya', items: [] },
      { id: '2.3', code: '2.3', name: 'Menciptakan budaya dan iklim madrasah yang kondusif', items: [] },
      { id: '2.4', code: '2.4', name: 'Mengelola guru dan staf dalam pendayagunaan SDM', items: [] },
      { id: '2.5', code: '2.5', name: 'Mengelola sarana dan prasarana madrasah', items: [] },
      { id: '2.6', code: '2.6', name: 'Mengelola peserta didik', items: [] },
      { id: '2.7', code: '2.7', name: 'Mengelola pengembangan kurikulum dan pembelajaran', items: [] },
      { id: '2.8', code: '2.8', name: 'Mengelola keuangan madrasah', items: [] },
      { id: '2.9', code: '2.9', name: 'Mengelola ketatausahaan madrasah', items: [] },
      { id: '2.10', code: '2.10', name: 'Melakukan monitoring, evaluasi, dan pelaporan', items: [] }
    ]
  },
  {
    id: 3,
    code: 'K3',
    name: 'Pengembangan Kewirausahaan',
    submenus: [
      { id: '3.1', code: '3.1', name: 'Menciptakan inovasi yang berguna bagi madrasah', items: [] },
      { id: '3.2', code: '3.2', name: 'Bekerja keras untuk mencapai keberhasilan madrasah', items: [] },
      { id: '3.3', code: '3.3', name: 'Memiliki motivasi yang kuat untuk sukses', items: [] },
      { id: '3.4', code: '3.4', name: 'Pantang menyerah dan selalu mencari solusi terbaik', items: [] },
      { id: '3.5', code: '3.5', name: 'Memiliki naluri kewirausahaan dalam mengelola kegiatan', items: [] }
    ]
  },
  {
    id: 4,
    code: 'K4',
    name: 'Supervisi kepada Guru dan Tenaga Kependidikan',
    submenus: [
      { id: '4.1', code: '4.1', name: 'Menyusun program supervisi akademik', items: [] },
      { id: '4.2', code: '4.2', name: 'Melaksanakan supervisi akademik terhadap guru', items: [] },
      { id: '4.3', code: '4.3', name: 'Menilai dan menindaklanjuti kegiatan supervisi', items: [] },
      { id: '4.4', code: '4.4', name: 'Melaksanakan supervisi tenaga kependidikan', items: [] }
    ]
  },
  {
    id: 5,
    code: 'K5',
    name: 'Hasil Kinerja Kepala Madrasah',
    submenus: [
      { id: '5.1', code: '5.1', name: 'Prestasi peserta didik', items: [] },
      { id: '5.2', code: '5.2', name: 'Prestasi pendidik dan tenaga kependidikan', items: [] },
      { id: '5.3', code: '5.3', name: 'Prestasi madrasah', items: [] },
      { id: '5.4', code: '5.4', name: 'Prestasi kepala madrasah', items: [] }
    ]
  }
];

const normalizeComponents = (rawComponents) => {
  if (!Array.isArray(rawComponents) || rawComponents.length === 0) return DEFAULT_COMPONENTS;
  return rawComponents.map((comp, idx) => {
    if (Array.isArray(comp.submenus)) {
      return {
        ...comp,
        submenus: comp.submenus.map((sub) => ({
          ...sub,
          items: Array.isArray(sub.items) ? sub.items : []
        }))
      };
    }
    const count = comp.targetCount || 4;
    const generatedSubmenus = Array.from({ length: count }, (_, i) => ({
      id: `${idx + 1}.${i + 1}`,
      code: `${idx + 1}.${i + 1}`,
      name: `Indikator ${idx + 1}.${i + 1}`,
      items: []
    }));
    return {
      id: comp.id || idx + 1,
      code: comp.code || `K${idx + 1}`,
      name: comp.name || `Komponen ${idx + 1}`,
      submenus: generatedSubmenus
    };
  });
};

const getFlattenedCodeOptions = (comp) => {
  if (!comp || !Array.isArray(comp.submenus)) return [];
  const options = [];
  comp.submenus.forEach((sub) => {
    options.push({ code: sub.code, label: `${sub.code} — ${sub.name}` });
    if (Array.isArray(sub.items)) {
      sub.items.forEach((item) => {
        options.push({ code: item.code, label: `   ↳ ${item.code} — ${item.name}` });
      });
    }
  });
  return options;
};

export default function App() {
  // Sesi Login Tersimpan: { role: 'admin' | 'supervisor', supervisorId?: string, supervisorName?: string } | null
  const [session, setSession] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const role = session?.role || null;
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [dbError, setDbError] = useState(false);

  // Pengaturan Aplikasi
  const [settings, setSettings] = useState({
    madrasah_name: 'MI Salafiyah Wareng',
    assessment_year: '2026',
    mode: 'tahunan',
    admin_pin: '123456',
    supervisor_pin: '654321',
    supervisor_active: true,
    supervisors: [],
    logo_url: '',
    components: DEFAULT_COMPONENTS
  });

  // Dokumen PKKM
  const [documents, setDocuments] = useState([]);

  // Navigasi Sidebar & Filter (3 Tingkat)
  const [selectedComponent, setSelectedComponent] = useState('ALL');
  const [selectedSubmenu, setSelectedSubmenu] = useState('ALL');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [expandedMenus, setExpandedMenus] = useState({ 1: true, 2: false, 3: false, 4: false, 5: false });
  const [expandedSubmenus, setExpandedSubmenus] = useState({});
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState('umum'); // 'umum' | 'menu' | 'pengawas'
  const [previewDoc, setPreviewDoc] = useState(null);

  // Modal Evaluasi Pengawas
  const [evalModalDoc, setEvalModalDoc] = useState(null);
  const [evalPredicate, setEvalPredicate] = useState('Baik Sekali');
  const [evalComment, setEvalComment] = useState('');
  const [isSavingEval, setIsSavingEval] = useState(false);

  // Form Tambah Pengawas Baru di Pengaturan
  const [newSupName, setNewSupName] = useState('');
  const [newSupNip, setNewSupNip] = useState('');
  const [newSupPin, setNewSupPin] = useState('');

  // Form Single Upload / Edit
  const [docForm, setDocForm] = useState({
    component_id: 1,
    indicator_code: '1.1',
    title: '',
    file_type: 'pdf',
    file_url: '',
    file_name: '',
    notes: ''
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Bulk Upload States
  const [bulkComponentId, setBulkComponentId] = useState(1);
  const [bulkQueue, setBulkQueue] = useState([]);
  const [isBulkUploading, setIsBulkUploading] = useState(false);

  // Settings Form State
  const [settingsForm, setSettingsForm] = useState(null);
  const [logoUploading, setLogoUploading] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  // Sinkronisasi & Validasi Sesi Tersimpan terhadap database terbaru
  useEffect(() => {
    if (isLoading || dbError || !session) return;

    if (session.role === 'supervisor') {
      if (!settings.supervisor_active) {
        handleLogout();
        setLoginError('Sesi berakhir: Akses Pengawas sedang dinonaktifkan oleh Admin.');
        return;
      }
      const supList = Array.isArray(settings.supervisors) ? settings.supervisors : [];
      if (supList.length > 0) {
        const activeAccount = supList.find(
          (s) => s.id === session.supervisorId && s.active !== false
        );
        if (!activeAccount) {
          handleLogout();
          setLoginError('Sesi berakhir: Akun atau PIN Pengawas Anda telah dinonaktifkan/dihapus oleh Admin.');
        } else if (activeAccount.name !== session.supervisorName) {
          const updated = { ...session, supervisorName: activeAccount.name };
          setSession(updated);
          localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(updated));
        }
      }
    }
  }, [settings, isLoading, dbError]);

  const fetchInitialData = async () => {
    setIsLoading(true);
    try {
      const { data: settingsData, error: settingsErr } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 1)
        .single();

      if (settingsErr) throw settingsErr;

      if (settingsData) {
        setSettings({
          ...settingsData,
          logo_url: settingsData.logo_url || '',
          supervisors: Array.isArray(settingsData.supervisors) ? settingsData.supervisors : [],
          components: normalizeComponents(settingsData.components)
        });
      }

      const { data: docsData, error: docsErr } = await supabase
        .from('pkkm_documents')
        .select('*')
        .order('indicator_code', { ascending: true });

      if (docsErr) throw docsErr;
      setDocuments(
        (docsData || []).map((d) => ({
          ...d,
          evaluations: Array.isArray(d.evaluations) ? d.evaluations : []
        }))
      );
      setDbError(false);
    } catch (err) {
      console.error('Supabase fetch error:', err);
      setDbError(true);
    } finally {
      setIsLoading(false);
    }
  };

  // Komponen aktif sesuai mode
  const activeComponents = useMemo(() => {
    const allComps = normalizeComponents(settings.components);
    return settings.mode === 'tahunan' ? allComps.slice(0, 4) : allComps;
  }, [settings.components, settings.mode]);

  const totalTargetIndicators = useMemo(() => {
    return activeComponents.reduce((sum, c) => {
      const subs = c.submenus || [];
      const subTotal = subs.reduce((sSum, sub) => {
        const subItems = sub.items || [];
        return sSum + (subItems.length > 0 ? subItems.length : 1);
      }, 0);
      return sum + subTotal;
    }, 0);
  }, [activeComponents]);

  const completedIndicatorsCount = useMemo(() => {
    const activeIds = new Set(activeComponents.map((c) => c.id));
    const uniqueIndicators = new Set(
      documents
        .filter((d) => activeIds.has(d.component_id))
        .map((d) => `${d.component_id}-${d.indicator_code.trim()}`)
    );
    return uniqueIndicators.size;
  }, [documents, activeComponents]);

  const progressPercentage = totalTargetIndicators > 0
    ? Math.min(100, Math.round((completedIndicatorsCount / totalTargetIndicators) * 100))
    : 0;

  // Filter Dokumen
  const filteredDocuments = useMemo(() => {
    const activeIds = new Set(activeComponents.map((c) => c.id));
    return documents.filter((doc) => {
      if (!activeIds.has(doc.component_id)) return false;
      if (selectedComponent !== 'ALL' && doc.component_id !== Number(selectedComponent)) {
        return false;
      }
      if (selectedSubmenu !== 'ALL') {
        const docCode = doc.indicator_code.trim();
        const selCode = selectedSubmenu.trim();
        if (selectedLevel === 'SUB') {
          const isMatch = docCode === selCode || docCode.startsWith(`${selCode}.`);
          if (!isMatch) return false;
        } else {
          if (docCode !== selCode) return false;
        }
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.indicator_code.toLowerCase().includes(q) ||
          (doc.notes && doc.notes.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [documents, activeComponents, selectedComponent, selectedSubmenu, selectedLevel, searchQuery]);

  // ==================== LOGIN & LOGOUT DENGAN LOCALSTORAGE ====================
  const saveSession = (newSession) => {
    setSession(newSession);
    try {
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(newSession));
    } catch (e) {
      console.error('Gagal menyimpan sesi:', e);
    }
  };

  const handleLogout = () => {
    setSession(null);
    try {
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch (e) {
      console.error('Gagal menghapus sesi:', e);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    const enteredPin = pinInput.trim();

    if (enteredPin === settings.admin_pin) {
      saveSession({ role: 'admin', name: 'Admin Madrasah' });
      setPinInput('');
      return;
    }

    // Cek daftar multi-pengawas terlebih dahulu
    const supList = Array.isArray(settings.supervisors) ? settings.supervisors : [];
    const matchedSup = supList.find((s) => s.pin === enteredPin);

    if (matchedSup) {
      if (!settings.supervisor_active || matchedSup.active === false) {
        setLoginError('Akses Pengawas untuk akun ini sedang dinonaktifkan oleh Admin Madrasah.');
        return;
      }
      saveSession({
        role: 'supervisor',
        supervisorId: matchedSup.id,
        supervisorName: matchedSup.name,
        supervisorNip: matchedSup.nip || ''
      });
      setPinInput('');
      return;
    }

    // Fallback jika daftar multi-pengawas masih kosong dan memakai PIN pengawas cadangan
    if (supList.length === 0 && enteredPin === settings.supervisor_pin) {
      if (!settings.supervisor_active) {
        setLoginError('Akses Pengawas sedang dinonaktifkan oleh Admin Madrasah.');
        return;
      }
      saveSession({
        role: 'supervisor',
        supervisorId: 'default-supervisor',
        supervisorName: 'Pengawas Madrasah',
        supervisorNip: ''
      });
      setPinInput('');
      return;
    }

    setLoginError('PIN tidak dikenali. Silakan periksa kembali PIN Anda.');
  };

  // ==================== EVALUASI PENGAWAS (TANPA ANGKA, PER PENGAWAS) ====================
  const openEvaluationModal = (doc) => {
    const existingList = Array.isArray(doc.evaluations) ? doc.evaluations : [];
    const myEval = existingList.find((ev) => ev.supervisor_id === session?.supervisorId);

    setEvalModalDoc(doc);
    setEvalPredicate(myEval ? myEval.predicate : 'Baik Sekali');
    setEvalComment(myEval ? myEval.comment : '');
  };

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    if (!evalModalDoc || role !== 'supervisor') return;
    setIsSavingEval(true);

    try {
      const existingList = Array.isArray(evalModalDoc.evaluations) ? evalModalDoc.evaluations : [];
      const otherEvals = existingList.filter((ev) => ev.supervisor_id !== session.supervisorId);

      const newEvalEntry = {
        supervisor_id: session.supervisorId,
        supervisor_name: session.supervisorName,
        supervisor_nip: session.supervisorNip || '',
        predicate: evalPredicate,
        comment: evalComment.trim(),
        updated_at: new Date().toISOString()
      };

      const updatedEvaluations = [...otherEvals, newEvalEntry];

      const { error } = await supabase
        .from('pkkm_documents')
        .update({ evaluations: updatedEvaluations })
        .eq('id', evalModalDoc.id);

      if (error) throw error;

      setDocuments((prev) =>
        prev.map((d) => (d.id === evalModalDoc.id ? { ...d, evaluations: updatedEvaluations } : d))
      );
      setEvalModalDoc(null);
    } catch (err) {
      alert('Gagal menyimpan evaluasi: ' + err.message);
    } finally {
      setIsSavingEval(false);
    }
  };

  // ==================== UNDUH REKAP PENILAIAN (FORMAT PDF) ====================
  const handleDownloadRecapPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    // Header Rekap
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(
      `REKAPITULASI EVALUASI & BUKTI FISIK PKKM (${settings.mode === 'tahunan' ? 'TAHUNAN' : '4 TAHUNAN'})`,
      14,
      16
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `${settings.madrasah_name} — Tahun Penilaian ${settings.assessment_year}`,
      14,
      22
    );
    doc.setFontSize(8.5);
    doc.setTextColor(100);
    doc.text(
      `Dicetak pada: ${new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })} • Kelengkapan: ${completedIndicatorsCount}/${totalTargetIndicators} Butir (${progressPercentage}%)`,
      14,
      27
    );
    doc.setTextColor(0);

    // Siapkan baris tabel
    const activeIds = new Set(activeComponents.map((c) => c.id));
    const sortedDocs = [...documents]
      .filter((d) => activeIds.has(d.component_id))
      .sort((a, b) => {
        if (a.component_id !== b.component_id) return a.component_id - b.component_id;
        return a.indicator_code.localeCompare(b.indicator_code, undefined, { numeric: true });
      });

    const tableRows = [];
    let rowNumber = 1;

    sortedDocs.forEach((item) => {
      const comp = activeComponents.find((c) => c.id === item.component_id);
      const compLabel = comp ? `${comp.code}. ${comp.name}` : `Komponen ${item.component_id}`;
      const evals = Array.isArray(item.evaluations) ? item.evaluations : [];

      if (evals.length === 0) {
        tableRows.push([
          rowNumber++,
          compLabel,
          item.indicator_code,
          item.title,
          '-',
          'Belum Dinilai',
          'Belum ada catatan evaluasi dari pengawas.'
        ]);
      } else {
        evals.forEach((ev, idx) => {
          tableRows.push([
            idx === 0 ? rowNumber++ : '',
            idx === 0 ? compLabel : '',
            idx === 0 ? item.indicator_code : '',
            idx === 0 ? item.title : '',
            ev.supervisor_name || 'Pengawas',
            ev.predicate || '-',
            ev.comment || '-'
          ]);
        });
      }
    });

    if (tableRows.length === 0) {
      tableRows.push(['-', '-', '-', 'Belum ada dokumen bukti fisik yang diunggah.', '-', '-', '-']);
    }

    autoTable(doc, {
      startY: 32,
      head: [[
        'No',
        'Komponen',
        'Kode',
        'Nama Dokumen / Bukti Fisik',
        'Nama Pengawas',
        'Predikat',
        'Catatan / Masukan Evaluasi'
      ]],
      body: tableRows,
      theme: 'grid',
      styles: {
        fontSize: 8.5,
        cellPadding: 2.8,
        valign: 'top',
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: [6, 78, 59], // emerald-900
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 42 },
        2: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 62 },
        4: { cellWidth: 38 },
        5: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 75 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = data.cell.raw;
          if (val === 'Baik Sekali') data.cell.styles.textColor = [6, 95, 70];
          else if (val === 'Baik') data.cell.styles.textColor = [15, 118, 110];
          else if (val === 'Sedang') data.cell.styles.textColor = [180, 83, 9];
          else if (val === 'Buruk' || val === 'Buruk Sekali') data.cell.styles.textColor = [185, 28, 28];
          else data.cell.styles.textColor = [120, 120, 120];
        }
      }
    });

    const safeMadrasahName = settings.madrasah_name.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Rekap_Penilaian_PKKM_${safeMadrasahName}_${settings.assessment_year}.pdf`);
  };

  // Toggle Expand Menu & Submenu di Sidebar
  const toggleMenuExpand = (compId, e) => {
    if (e) e.stopPropagation();
    setExpandedMenus((prev) => ({ ...prev, [compId]: !prev[compId] }));
  };

  const toggleSubmenuExpand = (subKey, e) => {
    if (e) e.stopPropagation();
    setExpandedSubmenus((prev) => ({ ...prev, [subKey]: !prev[subKey] }));
  };

  const handleSelectAllMenu = () => {
    setSelectedComponent('ALL');
    setSelectedSubmenu('ALL');
    setSelectedLevel('ALL');
    setMobileSidebarOpen(false);
  };

  const handleSelectComponentMenu = (compId) => {
    setSelectedComponent(compId);
    setSelectedSubmenu('ALL');
    setSelectedLevel('COMP');
    setExpandedMenus((prev) => ({ ...prev, [compId]: true }));
    setMobileSidebarOpen(false);
  };

  const handleSelectSubmenu = (compId, subCode, subKey) => {
    setSelectedComponent(compId);
    setSelectedSubmenu(subCode);
    setSelectedLevel('SUB');
    if (subKey) {
      setExpandedSubmenus((prev) => ({ ...prev, [subKey]: true }));
    }
    setMobileSidebarOpen(false);
  };

  const handleSelectSubSubmenu = (compId, itemCode) => {
    setSelectedComponent(compId);
    setSelectedSubmenu(itemCode);
    setSelectedLevel('ITEM');
    setMobileSidebarOpen(false);
  };

  // Buka Modal Tambah / Edit Dokumen
  const openAddModal = () => {
    const defaultCompId = selectedComponent !== 'ALL' ? Number(selectedComponent) : (activeComponents[0]?.id || 1);
    const targetComp = activeComponents.find((c) => c.id === defaultCompId) || activeComponents[0];
    const firstSub = targetComp?.submenus?.[0];
    const defaultSubCode = selectedSubmenu !== 'ALL'
      ? selectedSubmenu
      : (firstSub?.items?.[0]?.code || firstSub?.code || `${defaultCompId}.1`);

    setEditingDoc(null);
    setSelectedFile(null);
    setDocForm({
      component_id: defaultCompId,
      indicator_code: defaultSubCode,
      title: '',
      file_type: 'pdf',
      file_url: '',
      file_name: '',
      notes: ''
    });
    setShowDocModal(true);
  };

  const openEditModal = (doc) => {
    setEditingDoc(doc);
    setSelectedFile(null);
    setDocForm({
      component_id: doc.component_id,
      indicator_code: doc.indicator_code,
      title: doc.title,
      file_type: doc.file_type,
      file_url: doc.file_url,
      file_name: doc.file_name || '',
      notes: doc.notes || ''
    });
    setShowDocModal(true);
  };

  // Simpan Dokumen Tunggal
  const handleSaveDocument = async (e) => {
    e.preventDefault();
    if (!docForm.title.trim() || !docForm.indicator_code.trim()) return;
    setIsSaving(true);

    try {
      let finalUrl = docForm.file_url;
      let finalFileName = docForm.file_name;

      if (docForm.file_type === 'pdf') {
        if (selectedFile) {
          const cleanName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const filePath = `komponen-${docForm.component_id}/${Date.now()}_${cleanName}`;
          const { error: uploadError } = await supabase.storage
            .from('pkkm-pdfs')
            .upload(filePath, selectedFile);

          if (uploadError) throw uploadError;

          const { data: publicUrlData } = supabase.storage
            .from('pkkm-pdfs')
            .getPublicUrl(filePath);

          finalUrl = publicUrlData.publicUrl;
          finalFileName = selectedFile.name;
        } else if (!editingDoc) {
          alert('Silakan pilih file PDF terlebih dahulu.');
          setIsSaving(false);
          return;
        }
      } else if (!finalUrl.trim()) {
        alert('Silakan masukkan tautan dokumen (Google Drive / Video / Web).');
        setIsSaving(false);
        return;
      }

      const payload = {
        component_id: Number(docForm.component_id),
        indicator_code: docForm.indicator_code.trim(),
        title: docForm.title.trim(),
        file_type: docForm.file_type,
        file_url: finalUrl.trim(),
        file_name: finalFileName,
        notes: docForm.notes.trim()
      };

      if (editingDoc) {
        const { error } = await supabase
          .from('pkkm_documents')
          .update(payload)
          .eq('id', editingDoc.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('pkkm_documents')
          .insert([{ ...payload, evaluations: [] }]);
        if (error) throw error;
      }

      await fetchInitialData();
      setShowDocModal(false);
    } catch (err) {
      alert('Gagal menyimpan dokumen: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Hapus Dokumen
  const handleDeleteDocument = async (doc) => {
    if (!window.confirm(`Hapus dokumen "${doc.title}"?`)) return;
    try {
      const { error } = await supabase
        .from('pkkm_documents')
        .delete()
        .eq('id', doc.id);
      if (error) throw error;
      await fetchInitialData();
    } catch (err) {
      alert('Gagal menghapus dokumen: ' + err.message);
    }
  };

  // Bulk Upload Handlers
  const handleBulkFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    const compId = selectedComponent !== 'ALL' ? Number(selectedComponent) : 1;
    setBulkComponentId(compId);

    const parsed = files.map((file, idx) => {
      const rawName = file.name.replace(/\.pdf$/i, '');
      const match = rawName.match(/^(\d+\.\d+(?:\.\d+)?)\s*[-_.]?\s*(.*)$/);
      return {
        id: `${Date.now()}-${idx}`,
        file,
        indicator_code: match ? match[1] : `${compId}.${idx + 1}`,
        title: match && match[2] ? match[2].replace(/[_-]/g, ' ') : rawName.replace(/[_-]/g, ' '),
        status: 'pending'
      };
    });

    setBulkQueue((prev) => [...prev, ...parsed]);
  };

  const handleBulkUploadSubmit = async () => {
    if (bulkQueue.length === 0) return;
    setIsBulkUploading(true);

    for (let i = 0; i < bulkQueue.length; i++) {
      const item = bulkQueue[i];
      if (item.status === 'done') continue;

      setBulkQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading' } : q))
      );

      try {
        const cleanName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `komponen-${bulkComponentId}/${Date.now()}_${cleanName}`;
        const { error: upErr } = await supabase.storage
          .from('pkkm-pdfs')
          .upload(filePath, item.file);

        if (upErr) throw upErr;

        const { data: pubData } = supabase.storage
          .from('pkkm-pdfs')
          .getPublicUrl(filePath);

        const { error: dbErr } = await supabase.from('pkkm_documents').insert([
          {
            component_id: Number(bulkComponentId),
            indicator_code: item.indicator_code.trim(),
            title: item.title.trim(),
            file_type: 'pdf',
            file_url: pubData.publicUrl,
            file_name: item.file.name,
            notes: '',
            evaluations: []
          }
        ]);

        if (dbErr) throw dbErr;

        setBulkQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'done' } : q))
        );
      } catch (err) {
        console.error(err);
        setBulkQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'error' } : q))
        );
      }
    }

    await fetchInitialData();
    setIsBulkUploading(false);
  };

  // Upload Logo Madrasah
  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `branding/logo-madrasah-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('pkkm-pdfs')
        .upload(filePath, file, { upsert: true });

      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage
        .from('pkkm-pdfs')
        .getPublicUrl(filePath);

      setSettingsForm((prev) => ({ ...prev, logo_url: pubData.publicUrl }));
    } catch (err) {
      alert('Gagal mengunggah logo: ' + err.message);
    } finally {
      setLogoUploading(false);
    }
  };

  // ==================== MANAJEMEN MENU 3 TINGKAT ====================
  const handleAddMainMenu = () => {
    const nextNum = settingsForm.components.length + 1;
    const newId = Date.now();
    setSettingsForm((prev) => ({
      ...prev,
      components: [
        ...prev.components,
        {
          id: newId,
          code: `K${nextNum}`,
          name: `Komponen Penilaian ${nextNum}`,
          submenus: [
            { id: `${nextNum}.1`, code: `${nextNum}.1`, name: `Indikator ${nextNum}.1`, items: [] }
          ]
        }
      ]
    }));
  };

  const handleRemoveMainMenu = (compId) => {
    if (settingsForm.components.length <= 1) {
      alert('Minimal harus ada 1 menu komponen utama.');
      return;
    }
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.filter((c) => c.id !== compId)
    }));
  };

  const handleUpdateMainMenu = (compId, field, value) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => (c.id === compId ? { ...c, [field]: value } : c))
    }));
  };

  const handleAddSubmenu = (compId, compIdx) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        const nextSubNum = (c.submenus?.length || 0) + 1;
        const code = `${compIdx + 1}.${nextSubNum}`;
        return {
          ...c,
          submenus: [
            ...(c.submenus || []),
            { id: `${Date.now()}`, code, name: `Indikator ${code}`, items: [] }
          ]
        };
      })
    }));
  };

  const handleRemoveSubmenu = (compId, subId) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        return {
          ...c,
          submenus: c.submenus.filter((s) => s.id !== subId)
        };
      })
    }));
  };

  const handleUpdateSubmenu = (compId, subId, field, value) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        return {
          ...c,
          submenus: c.submenus.map((s) => (s.id === subId ? { ...s, [field]: value } : s))
        };
      })
    }));
  };

  const handleAddSubSubmenu = (compId, subId) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        return {
          ...c,
          submenus: c.submenus.map((s) => {
            if (s.id !== subId) return s;
            const existingItems = s.items || [];
            const nextItemNum = existingItems.length + 1;
            const newCode = `${s.code}.${nextItemNum}`;
            return {
              ...s,
              items: [
                ...existingItems,
                { id: `${Date.now()}-${nextItemNum}`, code: newCode, name: `Bukti Fisik ${newCode}` }
              ]
            };
          })
        };
      })
    }));
  };

  const handleRemoveSubSubmenu = (compId, subId, itemId) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        return {
          ...c,
          submenus: c.submenus.map((s) => {
            if (s.id !== subId) return s;
            return {
              ...s,
              items: (s.items || []).filter((it) => it.id !== itemId)
            };
          })
        };
      })
    }));
  };

  const handleUpdateSubSubmenu = (compId, subId, itemId, field, value) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: prev.components.map((c) => {
        if (c.id !== compId) return c;
        return {
          ...c,
          submenus: c.submenus.map((s) => {
            if (s.id !== subId) return s;
            return {
              ...s,
              items: (s.items || []).map((it) => (it.id === itemId ? { ...it, [field]: value } : it))
            };
          })
        };
      })
    }));
  };

  // ==================== MANAJEMEN MULTI-PENGAWAS DI PENGATURAN ====================
  const handleAddSupervisor = () => {
    const cleanName = newSupName.trim();
    const cleanPin = newSupPin.trim();
    const cleanNip = newSupNip.trim();

    if (!cleanName || !cleanPin) {
      alert('Nama Pengawas dan PIN wajib diisi.');
      return;
    }
    if (cleanPin === settingsForm.admin_pin) {
      alert('PIN Pengawas tidak boleh sama dengan PIN Admin.');
      return;
    }
    const existingList = settingsForm.supervisors || [];
    if (existingList.some((s) => s.pin === cleanPin)) {
      alert('PIN tersebut sudah dipakai oleh pengawas lain. Gunakan PIN berbeda.');
      return;
    }

    const newEntry = {
      id: `sup-${Date.now()}`,
      name: cleanName,
      nip: cleanNip,
      pin: cleanPin,
      active: true
    };

    setSettingsForm((prev) => ({
      ...prev,
      supervisors: [...existingList, newEntry]
    }));
    setNewSupName('');
    setNewSupNip('');
    setNewSupPin('');
  };

  const handleRemoveSupervisor = (supId) => {
    if (!window.confirm('Hapus akun pengawas ini?')) return;
    setSettingsForm((prev) => ({
      ...prev,
      supervisors: (prev.supervisors || []).filter((s) => s.id !== supId)
    }));
  };

  const handleToggleSupervisorItemActive = (supId) => {
    setSettingsForm((prev) => ({
      ...prev,
      supervisors: (prev.supervisors || []).map((s) =>
        s.id === supId ? { ...s, active: s.active === false ? true : false } : s
      )
    }));
  };

  // Simpan Pengaturan
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        madrasah_name: settingsForm.madrasah_name,
        assessment_year: settingsForm.assessment_year,
        mode: settingsForm.mode,
        admin_pin: settingsForm.admin_pin,
        supervisor_pin: settingsForm.supervisor_pin,
        supervisor_active: settingsForm.supervisor_active,
        supervisors: settingsForm.supervisors || [],
        logo_url: settingsForm.logo_url || '',
        components: settingsForm.components
      };

      const { error } = await supabase
        .from('app_settings')
        .update(payload)
        .eq('id', 1);

      if (error) throw error;
      setSettings((prev) => ({ ...prev, ...payload }));
      setShowSettingsModal(false);
    } catch (err) {
      alert('Gagal menyimpan pengaturan: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Komponen Render Logo Madrasah
  const MadrasahLogo = ({ size = 'md' }) => {
    const dim = size === 'lg' ? 'w-20 h-20' : size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
    if (settings.logo_url) {
      return (
        <img
          src={settings.logo_url}
          alt={`Logo ${settings.madrasah_name}`}
          className={`${dim} object-contain rounded-xl bg-white p-1 shadow-sm border border-emerald-100`}
        />
      );
    }
    return (
      <div className={`${dim} bg-emerald-800 rounded-xl flex items-center justify-center text-amber-300 shadow-sm shrink-0`}>
        <BookOpen className={size === 'lg' ? 'w-10 h-10' : 'w-5 h-5'} />
      </div>
    );
  };

  // ==================== TAMPILAN LOGIN ====================
  if (!role) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-emerald-100">
          <div className="bg-emerald-900 px-6 py-8 text-center text-white relative">
            <div className="flex justify-center mb-4">
              <MadrasahLogo size="lg" />
            </div>
            <span className="inline-block px-3 py-1 bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold rounded-full mb-2 tracking-wide">
              TAHUN PENILAIAN {settings.assessment_year}
            </span>
            <h1 className="text-2xl font-bold tracking-tight">E-PKKM Digital</h1>
            <p className="text-emerald-200 text-sm mt-1 font-medium">{settings.madrasah_name}</p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-5">
            {dbError && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Catatan Konfigurasi:</span> Belum terhubung ke database Supabase.
                </div>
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
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-center text-xl tracking-[0.4em] font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                  required
                />
              </div>
              {loginError && (
                <p className="text-red-600 text-xs mt-2 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {loginError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-emerald-800 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition flex items-center justify-center gap-2"
            >
              <Shield className="w-4 h-4" />
              {isLoading ? 'Memuat Sistem...' : 'Masuk ke Aplikasi'}
            </button>

            <div className="pt-2 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-400">
                Sistem Arsip Bukti Fisik & Evaluasi Penilaian Kinerja Kepala Madrasah
              </p>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Label Breadcrumb Aktif (3 Tingkat)
  const activeCompObj = activeComponents.find((c) => c.id === Number(selectedComponent));
  let activeSubObj = null;
  let activeItemObj = null;

  if (activeCompObj && selectedSubmenu !== 'ALL') {
    for (const sub of activeCompObj.submenus || []) {
      if (sub.code === selectedSubmenu) {
        activeSubObj = sub;
        break;
      }
      const foundItem = (sub.items || []).find((it) => it.code === selectedSubmenu);
      if (foundItem) {
        activeSubObj = sub;
        activeItemObj = foundItem;
        break;
      }
    }
  }

  // ==================== TAMPILAN UTAMA ====================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col lg:flex-row">
      {/* Overlay Mobile Sidebar */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-xs"
        />
      )}

      {/* SIDEBAR NAVIGASI KIRI */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-80 bg-emerald-950 text-white flex flex-col shrink-0 transition-transform duration-200 ease-in-out no-print ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Header Logo Madrasah di Sidebar */}
        <div className="p-4 border-b border-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <MadrasahLogo size="md" />
            <div className="min-w-0">
              <h1 className="font-bold text-sm text-white truncate leading-tight">
                {settings.madrasah_name}
              </h1>
              <p className="text-[11px] text-emerald-300 mt-0.5 truncate">
                E-PKKM • Tahun {settings.assessment_year}
              </p>
            </div>
          </div>
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 text-emerald-300 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Badge Mode Penilaian */}
        <div className="px-4 py-2.5 bg-emerald-900/60 border-b border-emerald-900 flex items-center justify-between text-xs">
          <span className="text-emerald-200">Mode Penilaian:</span>
          <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-400/30 rounded-full font-semibold">
            {settings.mode === 'tahunan' ? 'Tahunan' : '4 Tahunan'}
          </span>
        </div>

        {/* Daftar Menu, Sub-menu, & Sub-Sub-Menu */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          <button
            onClick={handleSelectAllMenu}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
              selectedComponent === 'ALL'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-emerald-200 hover:bg-emerald-900/70 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-amber-300 shrink-0" />
              Semua Komponen
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-950/60 text-emerald-200">
              {documents.length}
            </span>
          </button>

          <div className="pt-2 pb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">
            Struktur Komponen & Bukti
          </div>

          {activeComponents.map((comp) => {
            const compDocs = documents.filter((d) => d.component_id === comp.id);
            const isCompSelected = Number(selectedComponent) === comp.id;
            const isExpanded = !!expandedMenus[comp.id];
            const submenus = comp.submenus || [];

            return (
              <div key={comp.id} className="space-y-1">
                {/* TINGKAT 1 */}
                <div
                  onClick={() => handleSelectComponentMenu(comp.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                    isCompSelected && selectedSubmenu === 'ALL'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : isCompSelected
                      ? 'bg-emerald-900 text-white'
                      : 'text-emerald-100 hover:bg-emerald-900/60'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0 pr-1">
                    <span className="px-1.5 py-0.5 bg-amber-400/20 text-amber-300 rounded text-[10px] font-bold shrink-0 mt-0.5">
                      {comp.code}
                    </span>
                    <span className="leading-snug line-clamp-2">{comp.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-emerald-300 font-medium">
                      {compDocs.length}
                    </span>
                    {submenus.length > 0 && (
                      <button
                        onClick={(e) => toggleMenuExpand(comp.id, e)}
                        className="p-1 hover:bg-emerald-800 rounded text-emerald-300"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* TINGKAT 2 */}
                {isExpanded && submenus.length > 0 && (
                  <div className="ml-3 pl-2.5 border-l border-emerald-800 space-y-1 py-0.5">
                    {submenus.map((sub) => {
                      const subKey = `${comp.id}-${sub.id || sub.code}`;
                      const subItems = sub.items || [];
                      const isSubExpanded = !!expandedSubmenus[subKey];
                      const subDocsCount = compDocs.filter((d) => {
                        const dc = d.indicator_code.trim();
                        return dc === sub.code.trim() || dc.startsWith(`${sub.code.trim()}.`);
                      }).length;
                      const isSubActive =
                        isCompSelected && selectedLevel === 'SUB' && selectedSubmenu.trim() === sub.code.trim();

                      return (
                        <div key={subKey} className="space-y-1">
                          <div
                            onClick={() => handleSelectSubmenu(comp.id, sub.code, subKey)}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer transition ${
                              isSubActive
                                ? 'bg-amber-400 text-emerald-950 font-bold shadow-xs'
                                : 'text-emerald-200/90 hover:bg-emerald-900/60 hover:text-white'
                            }`}
                          >
                            <span className="truncate pr-1">
                              <span className="font-bold mr-1">{sub.code}</span>
                              {sub.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {subDocsCount > 0 && (
                                <span
                                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                                    isSubActive
                                      ? 'bg-emerald-950 text-amber-300'
                                      : 'bg-emerald-800 text-emerald-200'
                                  }`}
                                >
                                  {subDocsCount}
                                </span>
                              )}
                              {subItems.length > 0 && (
                                <button
                                  onClick={(e) => toggleSubmenuExpand(subKey, e)}
                                  className={`p-0.5 rounded ${
                                    isSubActive ? 'hover:bg-amber-500 text-emerald-950' : 'hover:bg-emerald-800 text-emerald-300'
                                  }`}
                                >
                                  {isSubExpanded ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* TINGKAT 3 */}
                          {isSubExpanded && subItems.length > 0 && (
                            <div className="ml-3 pl-2 border-l border-emerald-800/80 space-y-1 py-0.5">
                              {subItems.map((item) => {
                                const itemDocsCount = compDocs.filter(
                                  (d) => d.indicator_code.trim() === item.code.trim()
                                ).length;
                                const isItemActive =
                                  isCompSelected && selectedLevel === 'ITEM' && selectedSubmenu.trim() === item.code.trim();

                                return (
                                  <button
                                    key={item.id || item.code}
                                    onClick={() => handleSelectSubSubmenu(comp.id, item.code)}
                                    className={`w-full flex items-center justify-between px-2 py-1 rounded-md text-[10.5px] text-left transition ${
                                      isItemActive
                                        ? 'bg-teal-400 text-emerald-950 font-bold shadow-xs'
                                        : 'text-emerald-300/90 hover:bg-emerald-900/70 hover:text-white'
                                    }`}
                                  >
                                    <span className="truncate pr-1 flex items-center gap-1">
                                      <span className="font-bold">{item.code}</span>
                                      <span className="truncate">{item.name}</span>
                                    </span>
                                    {itemDocsCount > 0 && (
                                      <span
                                        className={`px-1.5 rounded-full text-[9.5px] font-bold shrink-0 ${
                                          isItemActive
                                            ? 'bg-emerald-950 text-teal-300'
                                            : 'bg-emerald-800 text-emerald-200'
                                        }`}
                                      >
                                        {itemDocsCount}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer Sidebar (Identitas Akun, Pengaturan & Keluar) */}
        <div className="p-3 border-t border-emerald-900 space-y-2 bg-emerald-950">
          {role === 'admin' && (
            <button
              onClick={() => {
                setSettingsForm({
                  ...settings,
                  supervisors: Array.isArray(settings.supervisors) ? settings.supervisors : [],
                  components: normalizeComponents(settings.components)
                });
                setSettingsTab('umum');
                setShowSettingsModal(true);
                setMobileSidebarOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-emerald-900 hover:bg-emerald-800 text-emerald-100 rounded-xl text-xs font-semibold transition"
            >
              <Settings className="w-4 h-4 text-amber-300" />
              Pengaturan & Akun Pengawas
            </button>
          )}

          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <div className="min-w-0">
              <span className="block text-[10px] text-emerald-400 uppercase tracking-wider font-semibold">
                {role === 'admin' ? 'Administrator' : 'Pengawas Aktif'}
              </span>
              <span className="block text-xs text-white font-bold truncate">
                {role === 'admin' ? 'Admin Madrasah' : session?.supervisorName}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-red-600/90 hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA (KANAN) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Mobile & Breadcrumb */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                  <span>E-PKKM</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-semibold text-emerald-800 truncate">
                    {activeCompObj ? `${activeCompObj.code}. ${activeCompObj.name}` : 'Semua Komponen'}
                  </span>
                  {activeSubObj && activeItemObj && (
                    <>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{activeSubObj.code}</span>
                    </>
                  )}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-800 truncate">
                  {activeItemObj
                    ? `${activeItemObj.code}: ${activeItemObj.name}`
                    : activeSubObj
                    ? `Indikator ${activeSubObj.code}: ${activeSubObj.name}`
                    : activeCompObj
                    ? activeCompObj.name
                    : `Arsip Bukti Fisik ${settings.madrasah_name}`}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleDownloadRecapPDF}
                className="flex items-center gap-1.5 px-3 py-2 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 rounded-xl text-xs font-semibold transition"
                title="Unduh Rekap Penilaian & Catatan Pengawas dalam Format PDF"
              >
                <Download className="w-4 h-4 text-teal-700" />
                <span className="hidden sm:inline">Unduh Rekap Penilaian</span>
              </button>

              {role === 'admin' && (
                <>
                  <button
                    onClick={() => {
                      setBulkQueue([]);
                      setShowBulkModal(true);
                    }}
                    className="hidden md:flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-semibold transition"
                  >
                    <UploadCloud className="w-4 h-4" />
                    Unggah Massal
                  </button>
                  <button
                    onClick={openAddModal}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Bukti
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {/* Banner Info Sesi Pengawas */}
          {role === 'supervisor' && (
            <div className="bg-emerald-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-emerald-200">Selamat Datang, Evaluator PKKM</p>
                  <h3 className="text-sm font-bold">
                    {session?.supervisorName}
                    {session?.supervisorNip ? ` (NIP. ${session.supervisorNip})` : ''}
                  </h3>
                </div>
              </div>
              <p className="text-[11px] text-emerald-200 max-w-md">
                Klik <b>Lihat Bukti</b> untuk memeriksa dokumen, lalu klik <b>Beri Evaluasi</b> untuk memilih predikat dan catatan masukan Anda.
              </p>
            </div>
          )}

          {/* Ringkasan Progres & Pencarian */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-slate-200/80">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Kelengkapan Butir Bukti ({completedIndicatorsCount} dari {totalTargetIndicators} Butir)
                  </span>
                  <span className="text-emerald-800 font-bold">{progressPercentage}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-700 to-teal-500 rounded-full transition-all duration-500"
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode (1.1.1) atau judul..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Daftar Dokumen Bukti Fisik */}
          {filteredDocuments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">Belum Ada Dokumen Bukti Fisik</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {role === 'admin'
                  ? 'Klik tombol "+ Tambah Bukti" atau "Unggah Massal" di pojok kanan atas untuk mulai mengarsipkan dokumen pada menu ini.'
                  : 'Belum ada dokumen yang diunggah oleh operator madrasah pada bagian ini.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredDocuments.map((doc) => {
                const comp = activeComponents.find((c) => c.id === doc.component_id);
                const docEvals = Array.isArray(doc.evaluations) ? doc.evaluations : [];
                const myEval = role === 'supervisor'
                  ? docEvals.find((ev) => ev.supervisor_id === session?.supervisorId)
                  : null;

                return (
                  <div
                    key={doc.id}
                    className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-slate-200/80 hover:border-emerald-300 transition space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`min-w-12 px-2 h-11 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                            doc.file_type === 'pdf'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {doc.indicator_code}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[11px] font-semibold rounded-md">
                              {comp ? `${comp.code} - ${comp.name}` : `Komponen ${doc.component_id}`}
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">
                              {doc.file_type === 'pdf' ? '• Dokumen PDF' : '• Google Drive / Tautan'}
                            </span>
                          </div>
                          <h3 className="font-bold text-slate-800 text-sm sm:text-base leading-snug">
                            {doc.title}
                          </h3>
                          {doc.notes && (
                            <p className="text-xs text-slate-500 mt-1">{doc.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          onClick={() => setPreviewDoc(doc)}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-semibold transition"
                        >
                          <Eye className="w-4 h-4" />
                          Lihat Bukti
                        </button>

                        {role === 'supervisor' && (
                          <button
                            onClick={() => openEvaluationModal(doc)}
                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition ${
                              myEval
                                ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                                : 'bg-emerald-800 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            <Award className="w-4 h-4" />
                            {myEval ? 'Edit Evaluasi Saya' : 'Beri Evaluasi'}
                          </button>
                        )}

                        {role === 'admin' && (
                          <>
                            <button
                              onClick={() => openEditModal(doc)}
                              className="p-2 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-xl transition"
                              title="Edit Dokumen"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteDocument(doc)}
                              className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-xl transition"
                              title="Hapus Dokumen"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Tampilan Hasil Evaluasi Pengawas */}
                    {role === 'supervisor' && myEval && (
                      <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/50 p-3 rounded-xl">
                        <div className="flex items-start gap-2 text-xs">
                          <MessageSquare className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-slate-700">Evaluasi Anda: </span>
                            <span className="text-slate-600">
                              {myEval.comment ? `"${myEval.comment}"` : 'Tidak ada catatan tambahan.'}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border self-start sm:self-center shrink-0 ${getPredicateBadgeStyle(
                            myEval.predicate
                          )}`}
                        >
                          {myEval.predicate}
                        </span>
                      </div>
                    )}

                    {/* Di Tampilan Admin: Tampilkan Seluruh Evaluasi dari Semua Pengawas */}
                    {role === 'admin' && docEvals.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                          Hasil Evaluasi Pengawas ({docEvals.length})
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {docEvals.map((ev, i) => (
                            <div
                              key={ev.supervisor_id || i}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between gap-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800 truncate">
                                  {ev.supervisor_name}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border shrink-0 ${getPredicateBadgeStyle(
                                    ev.predicate
                                  )}`}
                                >
                                  {ev.predicate}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {ev.comment ? ev.comment : <span className="italic text-slate-400">Tanpa catatan tambahan</span>}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* ==================== MODAL EVALUASI PENGAWAS (TANPA SKOR ANGKA) ==================== */}
      {evalModalDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <span className="text-[11px] text-amber-300 font-semibold uppercase tracking-wider">
                  Lembar Evaluasi Pengawas
                </span>
                <h3 className="font-bold text-sm sm:text-base truncate max-w-sm">
                  {evalModalDoc.indicator_code} — {evalModalDoc.title}
                </h3>
              </div>
              <button onClick={() => setEvalModalDoc(null)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvaluation} className="p-6 space-y-5">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-center justify-between">
                <span>Evaluator:</span>
                <strong>{session?.supervisorName}</strong>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Pilih Predikat / Keterangan Penilaian
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PREDICATE_OPTIONS.map((opt) => {
                    const isSelected = evalPredicate === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setEvalPredicate(opt.value)}
                        className={`py-2.5 px-3.5 rounded-xl text-xs font-bold border text-left flex items-center justify-between transition ${
                          isSelected
                            ? `${opt.color} ring-2 ring-emerald-700`
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt.value}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Catatan Evaluasi / Masukan untuk Madrasah
                </label>
                <textarea
                  rows={4}
                  value={evalComment}
                  onChange={(e) => setEvalComment(e.target.value)}
                  placeholder="Tuliskan catatan kelengkapan, temuan, atau saran perbaikan untuk dokumen ini..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEvalModalDoc(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEval}
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  {isSavingEval ? 'Menyimpan...' : 'Simpan Evaluasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL PDF / GOOGLE DRIVE VIEWER ==================== */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
          <div className="bg-white rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-emerald-950 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="px-2.5 py-1 bg-amber-400 text-emerald-950 font-bold text-xs rounded-lg shrink-0">
                  {previewDoc.indicator_code}
                </span>
                <h3 className="font-bold text-sm sm:text-base truncate">{previewDoc.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {role === 'supervisor' && (
                  <button
                    onClick={() => {
                      const target = previewDoc;
                      setPreviewDoc(null);
                      openEvaluationModal(target);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 rounded-lg text-xs font-bold"
                  >
                    <Award className="w-3.5 h-3.5" />
                    Beri Evaluasi
                  </button>
                )}
                <a
                  href={previewDoc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 rounded-lg text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Tab Baru
                </a>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 relative">
              {(() => {
                const rawUrl = previewDoc.file_url || '';
                const gdriveMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
                const gdriveOpenMatch = rawUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
                const fileId = gdriveMatch?.[1] || gdriveOpenMatch?.[1];

                if (previewDoc.file_type === 'pdf') {
                  return (
                    <iframe
                      src={`${rawUrl}#toolbar=1`}
                      title={previewDoc.title}
                      className="w-full h-full border-0"
                    />
                  );
                }

                if (fileId) {
                  return (
                    <iframe
                      src={`https://drive.google.com/file/d/${fileId}/preview`}
                      title={previewDoc.title}
                      className="w-full h-full border-0"
                      allow="autoplay"
                    />
                  );
                }

                return (
                  <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                    <LinkIcon className="w-14 h-14 text-emerald-700 mb-4" />
                    <h4 className="text-lg font-bold text-slate-800 mb-2">{previewDoc.title}</h4>
                    <p className="text-sm text-slate-500 max-w-md mb-6">
                      Tautan eksternal ini tidak mendukung tampilan langsung di dalam layar.
                    </p>
                    <a
                      href={rawUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-3 bg-emerald-800 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md flex items-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Buka Tautan Dokumen Sekarang
                    </a>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL TAMBAH / EDIT DOKUMEN ==================== */}
      {showDocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingDoc ? 'Edit Bukti Fisik PKKM' : 'Tambah Bukti Fisik PKKM'}
              </h3>
              <button onClick={() => setShowDocModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDocument} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Komponen Penilaian</label>
                  <select
                    value={docForm.component_id}
                    onChange={(e) => {
                      const newCompId = Number(e.target.value);
                      const compObj = activeComponents.find((c) => c.id === newCompId);
                      const opts = getFlattenedCodeOptions(compObj);
                      const firstSub = opts[0]?.code || `${newCompId}.1`;
                      setDocForm({ ...docForm, component_id: newCompId, indicator_code: firstSub });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    {activeComponents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}. {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sub-Menu / Butir Bukti</label>
                  <select
                    value={docForm.indicator_code}
                    onChange={(e) => setDocForm({ ...docForm, indicator_code: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    {getFlattenedCodeOptions(
                      activeComponents.find((c) => c.id === Number(docForm.component_id))
                    ).map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Dokumen / Bukti Fisik</label>
                <input
                  type="text"
                  required
                  value={docForm.title}
                  onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                  placeholder="Contoh: Dokumen RKJM dan RKT MI Salafiyah Wareng"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Bukti Fisik</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDocForm({ ...docForm, file_type: 'pdf' })}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 ${
                      docForm.file_type === 'pdf'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <FileText className="w-4 h-4" /> Unggah File PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocForm({ ...docForm, file_type: 'link' })}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 ${
                      docForm.file_type === 'link'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <LinkIcon className="w-4 h-4" /> Tautan GDrive / Video
                  </button>
                </div>
              </div>

              {docForm.file_type === 'pdf' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pilih File PDF (Maks. 20 MB)
                  </label>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-800 file:text-white hover:file:bg-emerald-700"
                  />
                  {editingDoc && !selectedFile && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      File saat ini: <span className="font-medium">{editingDoc.file_name || 'Dokumen PDF tersimpan'}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL / Tautan Google Drive</label>
                  <input
                    type="url"
                    value={docForm.file_url}
                    onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
                    placeholder="https://drive.google.com/file/d/.../view"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Pastikan izin Google Drive diatur ke <b>Siapa saja yang memiliki link</b> agar tampil langsung di layar.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan Tambahan (Opsional)</label>
                <input
                  type="text"
                  value={docForm.notes}
                  onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
                  placeholder="Contoh: SK Kepala Madrasah Tahun 2026"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDocModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Dokumen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL UNGGAH MASSAL (BULK UPLOAD) ==================== */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Unggah Massal File PDF</h3>
              <button onClick={() => setShowBulkModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Komponen Penilaian</label>
                <select
                  value={bulkComponentId}
                  onChange={(e) => setBulkComponentId(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                >
                  {activeComponents.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}. {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-2 border-dashed border-emerald-300 bg-emerald-50/50 rounded-2xl p-6 text-center">
                <UploadCloud className="w-10 h-10 text-emerald-700 mx-auto mb-2" />
                <p className="text-xs text-slate-600 mb-3">
                  Pilih banyak file PDF sekaligus. Gunakan awalan kode (misal: <b>1.1.1 RKJM.pdf</b>) agar kode sub-menu terisi otomatis.
                </p>
                <input
                  type="file"
                  multiple
                  accept="application/pdf"
                  onChange={handleBulkFileSelect}
                  className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-800 file:text-white"
                />
              </div>

              {bulkQueue.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-700">Daftar Antrean ({bulkQueue.length} File):</p>
                  {bulkQueue.map((item, index) => (
                    <div key={item.id} className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                      <input
                        type="text"
                        value={item.indicator_code}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBulkQueue((prev) =>
                            prev.map((q, idx) => (idx === index ? { ...q, indicator_code: val } : q))
                          );
                        }}
                        className="w-20 px-2 py-1 border border-slate-300 rounded-lg font-bold text-center"
                      />
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBulkQueue((prev) =>
                            prev.map((q, idx) => (idx === index ? { ...q, title: val } : q))
                          );
                        }}
                        className="flex-1 px-2 py-1 border border-slate-300 rounded-lg"
                      />
                      <span className="px-2 py-1 rounded-md font-semibold text-[11px]">
                        {item.status === 'pending' && 'Siap'}
                        {item.status === 'uploading' && 'Mengunggah...'}
                        {item.status === 'done' && <span className="text-emerald-700">Selesai</span>}
                        {item.status === 'error' && <span className="text-red-600">Gagal</span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl"
              >
                Tutup
              </button>
              <button
                onClick={handleBulkUploadSubmit}
                disabled={isBulkUploading || bulkQueue.length === 0}
                className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
              >
                {isBulkUploading ? 'Sedang Mengunggah...' : 'Mulai Unggah Semua'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL PENGATURAN, LOGO, MENU 3 TINGKAT & MULTI-PENGAWAS ==================== */}
      {showSettingsModal && settingsForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Pengaturan Madrasah, Menu Sidebar & Daftar Pengawas</h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Navigasi Pengaturan */}
            <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-6 gap-4">
              <button
                type="button"
                onClick={() => setSettingsTab('umum')}
                className={`py-3 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                  settingsTab === 'umum'
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                1. Identitas, Logo & Mode
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('menu')}
                className={`py-3 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                  settingsTab === 'menu'
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                2. Kelola Menu (3 Tingkat)
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('pengawas')}
                className={`py-3 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                  settingsTab === 'pengawas'
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                3. Akun Pengawas & PIN ({(settingsForm.supervisors || []).length})
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-6 overflow-y-auto space-y-5 flex-1">
                {/* TAB 1: IDENTITAS, LOGO & MODE */}
                {settingsTab === 'umum' && (
                  <div className="space-y-5">
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-center gap-4">
                      <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                        {settingsForm.logo_url ? (
                          <img
                            src={settingsForm.logo_url}
                            alt="Preview Logo"
                            className="w-full h-full object-contain p-1.5"
                          />
                        ) : (
                          <ImageIcon className="w-8 h-8 text-slate-300" />
                        )}
                      </div>
                      <div className="flex-1 text-center sm:text-left space-y-2">
                        <h4 className="text-xs font-bold text-slate-800">Logo Resmi Madrasah</h4>
                        <p className="text-[11px] text-slate-500">
                          Format PNG (transparan) atau JPG. Logo tampil di Halaman Login dan Sidebar Kiri.
                        </p>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <label className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold cursor-pointer">
                            {logoUploading ? 'Mengunggah Logo...' : 'Pilih Gambar Logo'}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                          </label>
                          {settingsForm.logo_url && (
                            <button
                              type="button"
                              onClick={() => setSettingsForm({ ...settingsForm, logo_url: '' })}
                              className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-xs font-semibold"
                            >
                              Hapus Logo
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Madrasah</label>
                        <input
                          type="text"
                          value={settingsForm.madrasah_name}
                          onChange={(e) => setSettingsForm({ ...settingsForm, madrasah_name: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Penilaian</label>
                        <input
                          type="text"
                          value={settingsForm.assessment_year}
                          onChange={(e) => setSettingsForm({ ...settingsForm, assessment_year: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Mode Penilaian PKKM</label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setSettingsForm({ ...settingsForm, mode: 'tahunan' })}
                          className={`p-3 rounded-xl border text-left transition ${
                            settingsForm.mode === 'tahunan'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <div className="font-bold text-xs">PKKM Tahunan</div>
                          <div className="text-[11px] opacity-80 mt-0.5">Menampilkan 4 menu komponen pertama</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsForm({ ...settingsForm, mode: 'empat_tahunan' })}
                          className={`p-3 rounded-xl border text-left transition ${
                            settingsForm.mode === 'empat_tahunan'
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <div className="font-bold text-xs">PKKM 4 Tahunan</div>
                          <div className="text-[11px] opacity-80 mt-0.5">Menampilkan seluruh menu komponen</div>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: KELOLA MENU 3 TINGKAT */}
                {settingsTab === 'menu' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
                      <p className="text-xs text-emerald-950">
                        Klik <b>+ Sub-Menu</b> pada Komponen untuk menambah Indikator (1.1), lalu klik <b>+ Sub-Sub</b> untuk merinci butir bukti fisik (1.1.1).
                      </p>
                      <button
                        type="button"
                        onClick={handleAddMainMenu}
                        className="flex items-center gap-1.5 px-3 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shrink-0"
                      >
                        <FolderPlus className="w-4 h-4" />
                        Tambah Menu Utama
                      </button>
                    </div>

                    <div className="space-y-4">
                      {settingsForm.components.map((comp, compIdx) => (
                        <div key={comp.id} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={comp.code}
                              onChange={(e) => handleUpdateMainMenu(comp.id, 'code', e.target.value)}
                              className="w-16 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-center text-emerald-800"
                            />
                            <input
                              type="text"
                              value={comp.name}
                              onChange={(e) => handleUpdateMainMenu(comp.id, 'name', e.target.value)}
                              className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddSubmenu(comp.id, compIdx)}
                              className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded-lg text-[11px] font-semibold shrink-0"
                            >
                              <ListPlus className="w-3.5 h-3.5" />
                              + Sub-Menu
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMainMenu(comp.id)}
                              className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="pl-4 border-l-2 border-emerald-300 space-y-2.5">
                            {(comp.submenus || []).map((sub) => (
                              <div key={sub.id || sub.code} className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-2">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={sub.code}
                                    onChange={(e) => handleUpdateSubmenu(comp.id, sub.id, 'code', e.target.value)}
                                    className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-bold text-center text-emerald-900"
                                  />
                                  <input
                                    type="text"
                                    value={sub.name}
                                    onChange={(e) => handleUpdateSubmenu(comp.id, sub.id, 'name', e.target.value)}
                                    className="flex-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-semibold"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleAddSubSubmenu(comp.id, sub.id)}
                                    className="flex items-center gap-1 px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg text-[10.5px] font-bold shrink-0"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Sub-Sub
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSubmenu(comp.id, sub.id)}
                                    className="p-1 text-slate-400 hover:text-red-600 rounded shrink-0"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {Array.isArray(sub.items) && sub.items.length > 0 && (
                                  <div className="pl-5 border-l-2 border-amber-300 space-y-1.5 pt-1">
                                    {sub.items.map((item) => (
                                      <div key={item.id || item.code} className="flex items-center gap-2">
                                        <CornerDownRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                        <input
                                          type="text"
                                          value={item.code}
                                          onChange={(e) =>
                                            handleUpdateSubSubmenu(comp.id, sub.id, item.id, 'code', e.target.value)
                                          }
                                          className="w-16 px-2 py-1 bg-amber-50/60 border border-amber-200 rounded-md text-[10.5px] font-bold text-center text-amber-950"
                                        />
                                        <input
                                          type="text"
                                          value={item.name}
                                          onChange={(e) =>
                                            handleUpdateSubSubmenu(comp.id, sub.id, item.id, 'name', e.target.value)
                                          }
                                          className="flex-1 px-2.5 py-1 bg-amber-50/40 border border-amber-200 rounded-md text-[10.5px]"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveSubSubmenu(comp.id, sub.id, item.id)}
                                          className="p-1 text-slate-400 hover:text-red-600 rounded shrink-0"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 3: MULTI-PENGAWAS & PIN AKSES */}
                {settingsTab === 'pengawas' && (
                  <div className="space-y-5">
                    {/* PIN Admin & Saklar Global Pengawas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">PIN Login Admin Madrasah</label>
                        <input
                          type="text"
                          value={settingsForm.admin_pin}
                          onChange={(e) => setSettingsForm({ ...settingsForm, admin_pin: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200">
                        <div>
                          <div className="text-xs font-bold text-slate-800">Buka Akses Semua Pengawas</div>
                          <div className="text-[11px] text-slate-500">Matikan jika masa penilaian selesai</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={settingsForm.supervisor_active}
                          onChange={(e) => setSettingsForm({ ...settingsForm, supervisor_active: e.target.checked })}
                          className="w-4 h-4 accent-emerald-700"
                        />
                      </div>
                    </div>

                    {/* Form Tambah Pengawas Baru */}
                    <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-3">
                      <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-emerald-700" />
                        Tambah Akun Pengawas Baru
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={newSupName}
                          onChange={(e) => setNewSupName(e.target.value)}
                          placeholder="Nama Lengkap & Gelar Pengawas"
                          className="sm:col-span-5 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                        />
                        <input
                          type="text"
                          value={newSupNip}
                          onChange={(e) => setNewSupNip(e.target.value)}
                          placeholder="NIP (Opsional)"
                          className="sm:col-span-3 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={newSupPin}
                          onChange={(e) => setNewSupPin(e.target.value)}
                          placeholder="PIN Khusus (mis. 112233)"
                          className="sm:col-span-2 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
                        />
                        <button
                          type="button"
                          onClick={handleAddSupervisor}
                          className="sm:col-span-2 py-2 px-3 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Tambah
                        </button>
                      </div>
                    </div>

                    {/* Tabel Daftar Pengawas */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-700">
                        Daftar Pengawas Terdaftar ({(settingsForm.supervisors || []).length})
                      </h4>

                      {(settingsForm.supervisors || []).length === 0 ? (
                        <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-xs text-slate-500">
                          Belum ada pengawas khusus yang ditambahkan. Tambahkan nama dan PIN tiap pengawas di atas agar evaluasi tercatat atas nama masing-masing pengawas.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(settingsForm.supervisors || []).map((sup) => (
                            <div
                              key={sup.id}
                              className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div>
                                <div className="text-xs font-bold text-slate-800">{sup.name}</div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-3 mt-0.5">
                                  {sup.nip && <span>NIP: {sup.nip}</span>}
                                  <span>
                                    PIN Akses: <strong className="font-mono text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">{sup.pin}</strong>
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSupervisorItemActive(sup.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                    sup.active !== false
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-slate-100 text-slate-500 border-slate-200'
                                  }`}
                                >
                                  {sup.active !== false ? 'Aktif' : 'Nonaktif'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSupervisor(sup.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                                  title="Hapus Pengawas"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  {isSaving ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
