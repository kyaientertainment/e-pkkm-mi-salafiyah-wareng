import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Lock, LogOut, Settings, FileText, ExternalLink,
  Trash2, Edit3, Plus, Search, CheckCircle2, AlertCircle,
  ChevronRight, ChevronDown, Folder, FolderOpen, Link as LinkIcon, Eye, X,
  Save, Shield, Layers, UploadCloud, Menu, Image as ImageIcon,
  FolderPlus, CornerDownRight, UserCheck, Users, MessageSquare,
  Download, Award, ArrowLeft, GraduationCap
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from './supabaseClient';
import AdministrasiGuru from './AdministrasiGuru';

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
    children: [
      { id: '1.1', code: '1.1', name: 'Mengembangkan madrasah sesuai dengan kebutuhan', children: [] },
      { id: '1.2', code: '1.2', name: 'Mengelola perubahan dan pengembangan madrasah', children: [] },
      { id: '1.3', code: '1.3', name: 'Mengelola hubungan antara madrasah dan masyarakat', children: [] },
      { id: '1.4', code: '1.4', name: 'Mengelola pencapaian 8 SNP', children: [] },
      { id: '1.5', code: '1.5', name: 'Mengelola unit layanan khusus madrasah', children: [] },
      { id: '1.6', code: '1.6', name: 'Mengelola sistem informasi madrasah', children: [] },
      { id: '1.7', code: '1.7', name: 'Memanfaatkan kemajuan teknologi informasi', children: [] }
    ]
  },
  {
    id: 2,
    code: 'K2',
    name: 'Pelaksanaan Tugas Manajerial',
    children: [
      { id: '2.1', code: '2.1', name: 'Menyusun perencanaan madrasah', children: [] },
      { id: '2.2', code: '2.2', name: 'Memimpin madrasah dalam pendayagunaan sumber daya', children: [] },
      { id: '2.3', code: '2.3', name: 'Menciptakan budaya dan iklim madrasah yang kondusif', children: [] },
      { id: '2.4', code: '2.4', name: 'Mengelola guru dan staf dalam pendayagunaan SDM', children: [] },
      { id: '2.5', code: '2.5', name: 'Mengelola sarana dan prasarana madrasah', children: [] },
      { id: '2.6', code: '2.6', name: 'Mengelola peserta didik', children: [] },
      { id: '2.7', code: '2.7', name: 'Mengelola pengembangan kurikulum dan pembelajaran', children: [] },
      { id: '2.8', code: '2.8', name: 'Mengelola keuangan madrasah', children: [] },
      { id: '2.9', code: '2.9', name: 'Mengelola ketatausahaan madrasah', children: [] },
      { id: '2.10', code: '2.10', name: 'Melakukan monitoring, evaluasi, dan pelaporan', children: [] }
    ]
  },
  {
    id: 3,
    code: 'K3',
    name: 'Pengembangan Kewirausahaan',
    children: [
      { id: '3.1', code: '3.1', name: 'Menciptakan inovasi yang berguna bagi madrasah', children: [] },
      { id: '3.2', code: '3.2', name: 'Bekerja keras untuk mencapai keberhasilan madrasah', children: [] },
      { id: '3.3', code: '3.3', name: 'Memiliki motivasi yang kuat untuk sukses', children: [] },
      { id: '3.4', code: '3.4', name: 'Pantang menyerah dan selalu mencari solusi terbaik', children: [] },
      { id: '3.5', code: '3.5', name: 'Memiliki naluri kewirausahaan dalam mengelola kegiatan', children: [] }
    ]
  },
  {
    id: 4,
    code: 'K4',
    name: 'Supervisi kepada Guru dan Tenaga Kependidikan',
    children: [
      { id: '4.1', code: '4.1', name: 'Menyusun program supervisi akademik', children: [] },
      { id: '4.2', code: '4.2', name: 'Melaksanakan supervisi akademik terhadap guru', children: [] },
      { id: '4.3', code: '4.3', name: 'Menilai dan menindaklanjuti kegiatan supervisi', children: [] },
      { id: '4.4', code: '4.4', name: 'Melaksanakan supervisi tenaga kependidikan', children: [] }
    ]
  },
  {
    id: 5,
    code: 'K5',
    name: 'Hasil Kinerja Kepala Madrasah',
    children: [
      { id: '5.1', code: '5.1', name: 'Prestasi peserta didik', children: [] },
      { id: '5.2', code: '5.2', name: 'Prestasi pendidik dan tenaga kependidikan', children: [] },
      { id: '5.3', code: '5.3', name: 'Prestasi madrasah', children: [] },
      { id: '5.4', code: '5.4', name: 'Prestasi kepala madrasah', children: [] }
    ]
  }
];

// ==================== HELPER REKURSIF (UNLIMITED NESTING) ====================

const normalizeTree = (nodes) => {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node, idx) => {
    const rawChildren = Array.isArray(node.children)
      ? node.children
      : Array.isArray(node.submenus)
      ? node.submenus
      : Array.isArray(node.items)
      ? node.items
      : [];

    return {
      id: node.id !== undefined ? node.id : `node-${Date.now()}-${idx}`,
      code: node.code || `${idx + 1}`,
      name: node.name || `Menu ${idx + 1}`,
      children: normalizeTree(rawChildren)
    };
  });
};

const normalizeComponents = (rawComponents) => {
  if (!Array.isArray(rawComponents) || rawComponents.length === 0) return DEFAULT_COMPONENTS;
  return normalizeTree(rawComponents);
};

const collectAllCodes = (node) => {
  const codes = [String(node.code).trim()];
  if (Array.isArray(node.children)) {
    node.children.forEach((child) => {
      codes.push(...collectAllCodes(child));
    });
  }
  return codes;
};

const getFlattenedOptions = (nodes, depth = 0) => {
  const result = [];
  if (!Array.isArray(nodes)) return result;
  nodes.forEach((node) => {
    const prefix = depth > 0 ? `${'   '.repeat(depth)}↳ ` : '';
    result.push({
      code: node.code,
      label: `${prefix}${node.code} — ${node.name}`,
      depth
    });
    if (Array.isArray(node.children) && node.children.length > 0) {
      result.push(...getFlattenedOptions(node.children, depth + 1));
    }
  });
  return result;
};

const countLeafNodes = (nodes) => {
  if (!Array.isArray(nodes) || nodes.length === 0) return 0;
  return nodes.reduce((sum, node) => {
    if (!Array.isArray(node.children) || node.children.length === 0) {
      return sum + 1;
    }
    return sum + countLeafNodes(node.children);
  }, 0);
};

const findNodePathByCode = (nodes, targetCode, currentPath = []) => {
  if (!Array.isArray(nodes)) return null;
  for (const node of nodes) {
    const nextPath = [...currentPath, node];
    if (String(node.code).trim() === String(targetCode).trim()) {
      return nextPath;
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      const found = findNodePathByCode(node.children, targetCode, nextPath);
      if (found) return found;
    }
  }
  return null;
};

const addChildInTree = (nodes, targetId, parentIdxFallback = 1) => {
  return nodes.map((node, idx) => {
    if (node.id === targetId) {
      const children = Array.isArray(node.children) ? node.children : [];
      const nextNum = children.length + 1;
      const baseCode = String(node.code || parentIdxFallback).replace(/^K/i, '');
      const newCode = `${baseCode}.${nextNum}`;
      return {
        ...node,
        children: [
          ...children,
          {
            id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            code: newCode,
            name: `Sub-Menu ${newCode}`,
            children: []
          }
        ]
      };
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: addChildInTree(node.children, targetId, idx + 1) };
    }
    return node;
  });
};

const updateNodeInTree = (nodes, targetId, field, value) => {
  return nodes.map((node) => {
    if (node.id === targetId) {
      return { ...node, [field]: value };
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: updateNodeInTree(node.children, targetId, field, value) };
    }
    return node;
  });
};

const removeNodeInTree = (nodes, targetId) => {
  return nodes
    .filter((node) => node.id !== targetId)
    .map((node) => ({
      ...node,
      children: Array.isArray(node.children) ? removeNodeInTree(node.children, targetId) : []
    }));
};

const extractDriveKey = (url) => {
  const clean = String(url || '').trim();
  const m1 = clean.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  const m2 = clean.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  const m3 = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m1?.[1] || m2?.[1] || m3?.[1] || clean.toLowerCase();
};

export default function App() {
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

  const [documents, setDocuments] = useState([]);

  // Navigasi Sidebar & Folder Drill-down
  const [selectedComponent, setSelectedComponent] = useState('ALL');
  const [selectedNodeCode, setSelectedNodeCode] = useState('ALL');
  const [expandedNodes, setExpandedNodes] = useState({ 1: true });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState(() => (session?.role === 'teacher' ? 'guru' : 'pkkm'));
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState('umum');
  const [previewDoc, setPreviewDoc] = useState(null);

  // Modal Evaluasi Pengawas
  const [evalModalDoc, setEvalModalDoc] = useState(null);
  const [evalPredicate, setEvalPredicate] = useState('Baik Sekali');
  const [evalComment, setEvalComment] = useState('');
  const [isSavingEval, setIsSavingEval] = useState(false);

  // Form Tambah Pengawas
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

  // Bulk Link Import States (Anti-Duplikat)
  const [showBulkLinkModal, setShowBulkLinkModal] = useState(false);
  const [bulkLinkCompId, setBulkLinkCompId] = useState(1);
  const [bulkLinkDefaultCode, setBulkLinkDefaultCode] = useState('1.1');
  const [bulkLinkRawText, setBulkLinkRawText] = useState('');
  const [bulkLinkParsed, setBulkLinkParsed] = useState([]);
  const [isSavingBulkLinks, setIsSavingBulkLinks] = useState(false);

  // Settings Form State
  const [settingsForm, setSettingsForm] = useState(null);
  const [logoUploading, setLogoUploading] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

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

  const activeComponents = useMemo(() => {
    const allComps = normalizeComponents(settings.components);
    return settings.mode === 'tahunan' ? allComps.slice(0, 4) : allComps;
  }, [settings.components, settings.mode]);

  const totalTargetIndicators = useMemo(() => {
    return countLeafNodes(activeComponents);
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

  // Tentukan posisi folder saat ini (Breadcrumb & Daftar Sub-Menu yang harus tampil)
  const activeCompObj = useMemo(
    () => activeComponents.find((c) => c.id === Number(selectedComponent)) || null,
    [activeComponents, selectedComponent]
  );

  const activeNodePath = useMemo(() => {
    if (!activeCompObj || selectedNodeCode === 'ALL') return [];
    return findNodePathByCode(activeCompObj.children, selectedNodeCode) || [];
  }, [activeCompObj, selectedNodeCode]);

  const activeLeafNode = activeNodePath.length > 0 ? activeNodePath[activeNodePath.length - 1] : null;

  // Sub-menu yang sedang tampil di area kanan (jika bukan menu paling ujung)
  const currentChildFolders = useMemo(() => {
    if (selectedComponent === 'ALL') {
      return activeComponents.map((comp) => ({ node: comp, compId: comp.id, depth: 0 }));
    }
    if (activeLeafNode) {
      return (activeLeafNode.children || []).map((child) => ({
        node: child,
        compId: activeCompObj.id,
        depth: activeNodePath.length + 1
      }));
    }
    if (activeCompObj) {
      return (activeCompObj.children || []).map((child) => ({
        node: child,
        compId: activeCompObj.id,
        depth: 1
      }));
    }
    return [];
  }, [selectedComponent, activeComponents, activeCompObj, activeLeafNode, activeNodePath.length]);

  const isSearching = searchQuery.trim() !== '';
  const hasSubFolders = currentChildFolders.length > 0;
  // Tampilkan kartu folder bila sedang tidak mencari DAN masih punya sub-menu
  const showFolderView = !isSearching && hasSubFolders;

  // Dokumen yang ditampilkan:
  // - Saat mencari: cari di seluruh dokumen aktif
  // - Saat sudah di menu paling ujung (tidak punya sub-menu): tampilkan dokumen milik kode menu tersebut
  const displayedDocuments = useMemo(() => {
    const activeIds = new Set(activeComponents.map((c) => c.id));
    if (isSearching) {
      const q = searchQuery.toLowerCase();
      return documents.filter(
        (doc) =>
          activeIds.has(doc.component_id) &&
          (doc.title.toLowerCase().includes(q) ||
            doc.indicator_code.toLowerCase().includes(q) ||
            (doc.notes && doc.notes.toLowerCase().includes(q)))
      );
    }

    if (showFolderView) return [];

    if (activeLeafNode && activeCompObj) {
      const targetCode = String(activeLeafNode.code).trim();
      return documents.filter(
        (doc) => doc.component_id === activeCompObj.id && doc.indicator_code.trim() === targetCode
      );
    }

    if (activeCompObj) {
      return documents.filter((doc) => doc.component_id === activeCompObj.id);
    }

    return [];
  }, [documents, activeComponents, isSearching, searchQuery, showFolderView, activeLeafNode, activeCompObj]);

  // ==================== LOGIN & LOGOUT ====================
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

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const enteredPin = pinInput.trim();

    if (enteredPin === settings.admin_pin) {
      saveSession({ role: 'admin', name: 'Admin Madrasah' });
      setPinInput('');
      return;
    }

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

    try {
      const { data: matchedTeacher } = await supabase
        .from('teachers')
        .select('id, name, nip')
        .eq('pin', enteredPin)
        .maybeSingle();

      if (matchedTeacher) {
        saveSession({
          role: 'teacher',
          teacherId: matchedTeacher.id,
          teacherName: matchedTeacher.name,
          teacherNip: matchedTeacher.nip || ''
        });
        setActivePage('guru');
        setPinInput('');
        return;
      }
    } catch (err) {
      console.error('Teacher PIN check error:', err);
    }

    setLoginError('PIN tidak dikenali. Silakan periksa kembali PIN Anda.');
  };

  // ==================== EVALUASI PENGAWAS ====================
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

  // ==================== UNDUH REKAP PDF ====================
  const handleDownloadRecapPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(
      `REKAPITULASI EVALUASI & BUKTI FISIK PKKM (${settings.mode === 'tahunan' ? 'TAHUNAN' : '4 TAHUNAN'})`,
      14,
      16
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`${settings.madrasah_name} — Tahun Penilaian ${settings.assessment_year}`, 14, 22);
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
      styles: { fontSize: 8.5, cellPadding: 2.8, valign: 'top', overflow: 'linebreak' },
      headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 42 },
        2: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 60 },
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

  // ==================== NAVIGASI SIDEBAR & FOLDER ====================
  const toggleNodeExpand = (nodeId, e) => {
    if (e) e.stopPropagation();
    setExpandedNodes((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const handleSelectAllMenu = () => {
    setActivePage('pkkm');
    setSelectedComponent('ALL');
    setSelectedNodeCode('ALL');
    setSearchQuery('');
    setMobileSidebarOpen(false);
  };

  const handleSelectTreeNode = (compId, node, depth) => {
    setActivePage('pkkm');
    setSelectedComponent(compId);
    setSelectedNodeCode(depth === 0 ? 'ALL' : node.code);
    setSearchQuery('');
    // Pastikan induk terbuka di sidebar saat diklik
    if (Array.isArray(node.children) && node.children.length > 0) {
      setExpandedNodes((prev) => ({ ...prev, [node.id]: true }));
    }
    setMobileSidebarOpen(false);
  };

  const handleGoBackOneLevel = () => {
    setSearchQuery('');
    if (activeNodePath.length > 1) {
      const parentNode = activeNodePath[activeNodePath.length - 2];
      setSelectedNodeCode(parentNode.code);
    } else if (activeNodePath.length === 1) {
      setSelectedNodeCode('ALL');
    } else if (selectedComponent !== 'ALL') {
      setSelectedComponent('ALL');
      setSelectedNodeCode('ALL');
    }
  };

  // Komponen Rekursif Sidebar Item
  const renderSidebarTree = (nodes, compId, compDocs, depth = 0) => {
    return nodes.map((node) => {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
      const isExpanded = !!expandedNodes[node.id];
      const allDescendantCodes = new Set(collectAllCodes(node));
      const docsCount = compDocs.filter((d) =>
        depth === 0 ? true : allDescendantCodes.has(d.indicator_code.trim())
      ).length;

      const isActive =
        Number(selectedComponent) === compId &&
        ((depth === 0 && selectedNodeCode === 'ALL') ||
          (depth > 0 && selectedNodeCode.trim() === String(node.code).trim()));

      let containerStyle = '';
      if (depth === 0) {
        containerStyle = isActive
          ? 'bg-emerald-700 text-white shadow-sm text-xs font-semibold py-2.5 px-3 rounded-xl'
          : Number(selectedComponent) === compId
          ? 'bg-emerald-900 text-white text-xs font-semibold py-2.5 px-3 rounded-xl'
          : 'text-emerald-100 hover:bg-emerald-900/60 text-xs font-semibold py-2.5 px-3 rounded-xl';
      } else if (depth === 1) {
        containerStyle = isActive
          ? 'bg-amber-400 text-emerald-950 font-bold shadow-xs text-[11px] py-1.5 px-2.5 rounded-lg'
          : 'text-emerald-200/90 hover:bg-emerald-900/60 hover:text-white text-[11px] py-1.5 px-2.5 rounded-lg';
      } else {
        containerStyle = isActive
          ? 'bg-teal-400 text-emerald-950 font-bold shadow-xs text-[10.5px] py-1 px-2 rounded-md'
          : 'text-emerald-300/90 hover:bg-emerald-900/70 hover:text-white text-[10.5px] py-1 px-2 rounded-md';
      }

      return (
        <div key={node.id} className="space-y-1">
          <div
            onClick={() => handleSelectTreeNode(compId, node, depth)}
            className={`w-full flex items-center justify-between cursor-pointer transition ${containerStyle}`}
          >
            <div className="flex items-start gap-2 min-w-0 pr-1">
              {depth === 0 ? (
                <span className="px-1.5 py-0.5 bg-amber-400/20 text-amber-300 rounded text-[10px] font-bold shrink-0 mt-0.5">
                  {node.code}
                </span>
              ) : (
                <span className="font-bold shrink-0">{node.code}</span>
              )}
              <span className={depth === 0 ? 'leading-snug line-clamp-2' : 'truncate'}>
                {node.name}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {docsCount > 0 && (
                <span
                  className={`px-1.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-emerald-950 text-amber-300'
                      : 'bg-emerald-800/80 text-emerald-200'
                  }`}
                >
                  {docsCount}
                </span>
              )}
              {hasChildren && (
                <button
                  onClick={(e) => toggleNodeExpand(node.id, e)}
                  className={`p-0.5 rounded ${
                    isActive && depth > 0
                      ? 'hover:bg-black/10 text-emerald-950'
                      : 'hover:bg-emerald-800 text-emerald-300'
                  }`}
                >
                  {isExpanded ? (
                    <ChevronDown className={depth === 0 ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
                  ) : (
                    <ChevronRight className={depth === 0 ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
                  )}
                </button>
              )}
            </div>
          </div>

          {hasChildren && isExpanded && (
            <div
              className={`ml-3 pl-2.5 border-l space-y-1 py-0.5 ${
                depth === 0 ? 'border-emerald-800' : 'border-emerald-700/70'
              }`}
            >
              {renderSidebarTree(node.children, compId, compDocs, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  // ==================== MODAL DOKUMEN ====================
  const openAddModal = () => {
    const defaultCompId = selectedComponent !== 'ALL' ? Number(selectedComponent) : (activeComponents[0]?.id || 1);
    const targetComp = activeComponents.find((c) => c.id === defaultCompId) || activeComponents[0];
    const opts = getFlattenedOptions(targetComp?.children || []);
    const defaultCode = selectedNodeCode !== 'ALL' ? selectedNodeCode : (opts[0]?.code || `${defaultCompId}.1`);

    setEditingDoc(null);
    setSelectedFile(null);
    setDocForm({
      component_id: defaultCompId,
      indicator_code: defaultCode,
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

  // ==================== BULK UPLOAD ====================
  const handleBulkFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    const compId = selectedComponent !== 'ALL' ? Number(selectedComponent) : 1;
    setBulkComponentId(compId);

    const parsed = files.map((file, idx) => {
      const rawName = file.name.replace(/\.pdf$/i, '');
      const match = rawName.match(/^(\d+(?:\.\d+)+)\s*[-_.]?\s*(.*)$/);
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

  // ==================== IMPOR LINK MASSAL (ANTI-DUPLIKAT) ====================
  const openBulkLinkModal = () => {
    const defaultCompId = selectedComponent !== 'ALL' ? Number(selectedComponent) : (activeComponents[0]?.id || 1);
    const compObj = activeComponents.find((c) => c.id === defaultCompId) || activeComponents[0];
    const opts = getFlattenedOptions(compObj?.children || []);
    const defaultCode = selectedNodeCode !== 'ALL' ? selectedNodeCode : (opts[0]?.code || `${defaultCompId}.1`);

    setBulkLinkCompId(defaultCompId);
    setBulkLinkDefaultCode(defaultCode);
    setBulkLinkRawText('');
    setBulkLinkParsed([]);
    setShowBulkLinkModal(true);
  };

  const handleParseBulkLinks = () => {
    const existingKeys = new Set(documents.map((d) => extractDriveKey(d.file_url)));
    const batchKeys = new Set();
    const lines = bulkLinkRawText.split(/\r?\n/).filter((l) => l.trim() !== '');
    const parsed = [];

    lines.forEach((line, idx) => {
      const urlMatch = line.match(/https?:\/\/[^\s\t,;]+/i);
      if (!urlMatch) return;

      const url = urlMatch[0].trim();
      const driveKey = extractDriveKey(url);
      const isDuplicate = existingKeys.has(driveKey) || batchKeys.has(driveKey);
      if (!isDuplicate) batchKeys.add(driveKey);

      const rawBefore = line
        .slice(0, urlMatch.index)
        .replace(/[\t|,;-]+$/g, '')
        .trim()
        .replace(/\.pdf$/i, '');

      const codeMatch = rawBefore.match(/^(\d+(?:\.\d+)+)\s*[-_.\t]?\s*(.*)$/);
      const indicatorCode = codeMatch ? codeMatch[1] : bulkLinkDefaultCode;
      const title = (codeMatch && codeMatch[2] ? codeMatch[2] : rawBefore) || `Dokumen Google Drive ${idx + 1}`;

      parsed.push({
        id: `${Date.now()}-${idx}`,
        indicator_code: indicatorCode,
        title: title.replace(/[_]+/g, ' ').trim(),
        file_url: url,
        isDuplicate
      });
    });

    if (parsed.length === 0) {
      alert('Tidak ada tautan (https://...) yang terdeteksi. Pastikan Anda menyalin kolom nama dan link dari Google Sheets.');
      return;
    }
    setBulkLinkParsed(parsed);
  };

  const handleSaveBulkLinks = async () => {
    const newItems = bulkLinkParsed.filter((item) => !item.isDuplicate && item.title.trim() && item.file_url.trim());
    if (newItems.length === 0) {
      alert('Tidak ada link baru untuk disimpan (semua sudah ada / duplikat).');
      return;
    }
    setIsSavingBulkLinks(true);
    try {
      const payload = newItems.map((item) => ({
        component_id: Number(bulkLinkCompId),
        indicator_code: item.indicator_code.trim() || bulkLinkDefaultCode,
        title: item.title.trim(),
        file_type: 'link',
        file_url: item.file_url.trim(),
        file_name: '',
        notes: '',
        evaluations: []
      }));

      const { error } = await supabase.from('pkkm_documents').insert(payload);
      if (error) throw error;

      await fetchInitialData();
      setShowBulkLinkModal(false);
    } catch (err) {
      alert('Gagal menyimpan link massal: ' + err.message);
    } finally {
      setIsSavingBulkLinks(false);
    }
  };

  // ==================== UPLOAD LOGO ====================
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

  // ==================== PENGATURAN MENU REKURSIF ====================
  const handleAddRootComponent = () => {
    const nextNum = settingsForm.components.length + 1;
    setSettingsForm((prev) => ({
      ...prev,
      components: [
        ...prev.components,
        {
          id: `comp-${Date.now()}`,
          code: `K${nextNum}`,
          name: `Komponen Penilaian ${nextNum}`,
          children: []
        }
      ]
    }));
  };

  const handleAddChildNode = (targetId) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: addChildInTree(prev.components, targetId)
    }));
  };

  const handleUpdateTreeNode = (targetId, field, value) => {
    setSettingsForm((prev) => ({
      ...prev,
      components: updateNodeInTree(prev.components, targetId, field, value)
    }));
  };

  const handleRemoveTreeNode = (targetId, depth) => {
    if (depth === 0 && settingsForm.components.length <= 1) {
      alert('Minimal harus ada 1 menu komponen utama.');
      return;
    }
    setSettingsForm((prev) => ({
      ...prev,
      components: removeNodeInTree(prev.components, targetId)
    }));
  };

  const renderSettingsTreeEditor = (nodes, depth = 0) => {
    const borderColors = [
      'border-emerald-300',
      'border-amber-300',
      'border-teal-300',
      'border-sky-300',
      'border-indigo-300'
    ];
    const borderColor = borderColors[depth % borderColors.length];

    return nodes.map((node) => (
      <div
        key={node.id}
        className={`${
          depth === 0
            ? 'p-3.5 bg-slate-50 border border-slate-200 rounded-2xl'
            : 'p-2 bg-white border border-slate-200/80 rounded-xl'
        } space-y-2`}
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          {depth > 0 && <CornerDownRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
          <input
            type="text"
            value={node.code}
            onChange={(e) => handleUpdateTreeNode(node.id, 'code', e.target.value)}
            placeholder="Kode"
            className={`${
              depth === 0
                ? 'w-16 text-xs font-bold text-emerald-900 bg-white'
                : 'w-20 text-[11px] font-bold text-slate-800 bg-slate-50'
            } px-2 py-1.5 border border-slate-300 rounded-lg text-center shrink-0`}
          />
          <input
            type="text"
            value={node.name}
            onChange={(e) => handleUpdateTreeNode(node.id, 'name', e.target.value)}
            placeholder="Nama menu / indikator / butir bukti..."
            className={`${
              depth === 0 ? 'text-xs font-bold bg-white' : 'text-[11px] bg-slate-50'
            } flex-1 min-w-[140px] px-2.5 py-1.5 border border-slate-300 rounded-lg`}
          />
          <button
            type="button"
            onClick={() => handleAddChildNode(node.id)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded-lg text-[10.5px] font-bold shrink-0"
            title="Tambah sub-menu di dalam baris ini (tanpa batas tingkat)"
          >
            <Plus className="w-3 h-3" />
            Sub
          </button>
          <button
            type="button"
            onClick={() => handleRemoveTreeNode(node.id, depth)}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg shrink-0"
            title="Hapus menu ini"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {Array.isArray(node.children) && node.children.length > 0 && (
          <div className={`ml-3 sm:ml-5 pl-3 border-l-2 ${borderColor} space-y-2 pt-1`}>
            {renderSettingsTreeEditor(node.children, depth + 1)}
          </div>
        )}
      </div>
    ));
  };

  // ==================== MANAJEMEN MULTI-PENGAWAS ====================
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

    setSettingsForm((prev) => ({
      ...prev,
      supervisors: [
        ...existingList,
        { id: `sup-${Date.now()}`, name: cleanName, nip: cleanNip, pin: cleanPin, active: true }
      ]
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
                Masukkan PIN Akses (Admin / Pengawas / Guru)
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

  // ==================== TAMPILAN UTAMA ====================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col lg:flex-row">
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-xs"
        />
      )}

      {/* SIDEBAR KIRI REKURSIF */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-80 bg-emerald-950 text-white flex flex-col shrink-0 transition-transform duration-200 ease-in-out no-print ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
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

        <div className="px-4 py-2.5 bg-emerald-900/60 border-b border-emerald-900 flex items-center justify-between text-xs">
          <span className="text-emerald-200">Mode Penilaian:</span>
          <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-400/30 rounded-full font-semibold">
            {settings.mode === 'tahunan' ? 'Tahunan' : '4 Tahunan'}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {role !== 'teacher' && (
            <button
              onClick={handleSelectAllMenu}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                activePage === 'pkkm' && selectedComponent === 'ALL'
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
          )}

          <button
            onClick={() => {
              setActivePage('guru');
              setMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
              activePage === 'guru'
                ? 'bg-amber-400 text-emerald-950 shadow-sm'
                : 'text-emerald-200 hover:bg-emerald-900/70 hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            {role === 'teacher' ? 'Administrasi Saya' : 'Administrasi Guru'}
          </button>

          {role !== 'teacher' && (
            <>
              <div className="pt-2 pb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">
                Struktur Komponen & Bukti
              </div>

              {activeComponents.map((comp) => {
                const compDocs = documents.filter((d) => d.component_id === comp.id);
                return (
                  <div key={comp.id}>
                    {renderSidebarTree([comp], comp.id, compDocs, 0)}
                  </div>
                );
              })}
            </>
          )}
        </nav>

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
                {role === 'admin' ? 'Administrator' : role === 'teacher' ? 'Guru Madrasah' : 'Pengawas Aktif'}
              </span>
              <span className="block text-xs text-white font-bold truncate">
                {role === 'admin' ? 'Admin Madrasah' : role === 'teacher' ? session?.teacherName : session?.supervisorName}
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

      {/* AREA KONTEN UTAMA */}
      <div className="flex-1 flex flex-col min-w-0">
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
                {/* Breadcrumb Interaktif (Klik untuk kembali ke induk) */}
                <div className="flex items-center gap-1 text-xs text-slate-500 overflow-x-auto no-scrollbar">
                  <button
                    onClick={handleSelectAllMenu}
                    className="hover:text-emerald-800 hover:underline shrink-0 font-medium"
                  >
                    E-PKKM
                  </button>
                  {activeCompObj && (
                    <>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      <button
                        onClick={() => {
                          setSelectedNodeCode('ALL');
                          setSearchQuery('');
                        }}
                        className={`shrink-0 hover:underline ${
                          activeNodePath.length === 0 ? 'font-bold text-emerald-800' : 'hover:text-emerald-800'
                        }`}
                      >
                        {activeCompObj.code}
                      </button>
                    </>
                  )}
                  {activeNodePath.map((n, idx) => {
                    const isLast = idx === activeNodePath.length - 1;
                    return (
                      <React.Fragment key={n.id}>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                        <button
                          onClick={() => {
                            setSelectedNodeCode(n.code);
                            setSearchQuery('');
                          }}
                          className={`shrink-0 hover:underline ${
                            isLast ? 'font-bold text-emerald-800' : 'hover:text-emerald-800'
                          }`}
                        >
                          {n.code}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-800 truncate">
                  {activePage === 'guru'
                    ? `Administrasi Pembelajaran Guru — ${settings.madrasah_name}`
                    : activeLeafNode
                    ? `${activeLeafNode.code}: ${activeLeafNode.name}`
                    : activeCompObj
                    ? activeCompObj.name
                    : `Arsip Bukti Fisik ${settings.madrasah_name}`}
                </h2>
              </div>
            </div>

            {activePage === 'pkkm' && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleDownloadRecapPDF}
                className="flex items-center gap-1.5 px-3 py-2 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 rounded-xl text-xs font-semibold transition"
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
                    onClick={openBulkLinkModal}
                    className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-semibold transition"
                  >
                    <LinkIcon className="w-4 h-4" />
                    <span className="hidden sm:inline">Impor Link</span>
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
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {activePage === 'guru' ? (
            <AdministrasiGuru
              role={role}
              session={session}
              madrasahName={settings.madrasah_name}
              assessmentYear={settings.assessment_year}
            />
          ) : (
          <>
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
                Pilih folder sub-menu hingga ke butir terakhir untuk melihat dokumen bukti fisik dan memberikan evaluasi.
              </p>
            </div>
          )}

          {/* Bar Progres & Pencarian */}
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

          {/* Tombol Kembali Satu Tingkat */}
          {!isSearching && selectedComponent !== 'ALL' && (
            <div className="flex items-center justify-between">
              <button
                onClick={handleGoBackOneLevel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold shadow-2xs transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke {activeNodePath.length > 1
                  ? activeNodePath[activeNodePath.length - 2].code
                  : activeNodePath.length === 1
                  ? activeCompObj.code
                  : 'Semua Komponen'}
              </button>

              {showFolderView && (
                <span className="text-xs text-slate-500 font-medium">
                  Menampilkan <b>{currentChildFolders.length}</b> folder sub-menu
                </span>
              )}
            </div>
          )}

          {/* ==================== MODE 1: TAMPILAN KARTU FOLDER SUB-MENU ==================== */}
          {showFolderView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentChildFolders.map(({ node, compId, depth }) => {
                const subCount = Array.isArray(node.children) ? node.children.length : 0;
                const allCodesSet = new Set(collectAllCodes(node));
                const compDocs = documents.filter((d) => d.component_id === compId);
                const docCount = depth === 0
                  ? compDocs.length
                  : compDocs.filter((d) => allCodesSet.has(d.indicator_code.trim())).length;

                return (
                  <button
                    key={node.id}
                    onClick={() => handleSelectTreeNode(compId, node, depth)}
                    className="group text-left bg-white hover:bg-emerald-50/40 rounded-2xl p-5 border border-slate-200 hover:border-emerald-400 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-amber-100/80 border border-amber-200 text-amber-700 group-hover:bg-emerald-800 group-hover:text-amber-300 group-hover:border-emerald-800 flex items-center justify-center shrink-0 transition">
                          <Folder className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold">
                          {node.code}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition shrink-0 mt-1" />
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-800 group-hover:text-emerald-950 text-sm leading-snug line-clamp-2">
                        {node.name}
                      </h3>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-slate-500 w-full">
                      <span>
                        {subCount > 0 ? `${subCount} Sub-Menu` : 'Folder Dokumen'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          docCount > 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {docCount} Dokumen
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : displayedDocuments.length === 0 ? (
            /* ==================== MODE 2: MENU PALING UJUNG TAPI BELUM ADA DOKUMEN ==================== */
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700">
                {isSearching ? 'Dokumen Tidak Ditemukan' : 'Belum Ada Dokumen di Folder Ini'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {isSearching
                  ? `Tidak ada dokumen yang cocok dengan kata kunci "${searchQuery}".`
                  : role === 'admin'
                  ? 'Klik tombol "+ Tambah Bukti" di pojok kanan atas untuk mengunggah dokumen bukti fisik pada folder ini.'
                  : 'Belum ada dokumen bukti fisik yang diunggah oleh operator madrasah pada folder ini.'}
              </p>
            </div>
          ) : (
            /* ==================== MODE 3: DAFTAR DOKUMEN (MENU TERAKHIR / HASIL PENCARIAN) ==================== */
            <div className="space-y-3.5">
              {isSearching && (
                <div className="text-xs text-slate-500 font-medium px-1">
                  Menampilkan <b>{displayedDocuments.length}</b> hasil pencarian untuk <b>"{searchQuery}"</b>
                </div>
              )}

              {displayedDocuments.map((doc) => {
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
                          className={`min-w-12 px-2.5 h-11 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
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
                          {doc.notes && <p className="text-xs text-slate-500 mt-1">{doc.notes}</p>}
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
          </>
          )}
        </main>
      </div>

      {/* ==================== MODAL EVALUASI PENGAWAS ==================== */}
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
                      const opts = getFlattenedOptions(compObj?.children || []);
                      const firstCode = opts[0]?.code || `${newCompId}.1`;
                      setDocForm({ ...docForm, component_id: newCompId, indicator_code: firstCode });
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
                    {getFlattenedOptions(
                      activeComponents.find((c) => c.id === Number(docForm.component_id))?.children || []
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

      {/* ==================== MODAL UNGGAH MASSAL ==================== */}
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
                  Pilih banyak file PDF sekaligus. Gunakan awalan kode (misal: <b>1.1.1.1 RKJM.pdf</b>) agar kode sub-menu terisi otomatis.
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
                        className="w-24 px-2 py-1 border border-slate-300 rounded-lg font-bold text-center"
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

      {/* ==================== MODAL IMPOR LINK MASSAL (ANTI-DUPLIKAT) ==================== */}
      {showBulkLinkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Impor Link Google Drive Massal</h3>
                <p className="text-[11px] text-emerald-200">Otomatis anti-duplikat: link yang sudah tersimpan akan dilewati.</p>
              </div>
              <button onClick={() => setShowBulkLinkModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Komponen Penilaian</label>
                  <select
                    value={bulkLinkCompId}
                    onChange={(e) => {
                      const newId = Number(e.target.value);
                      const compObj = activeComponents.find((c) => c.id === newId);
                      const opts = getFlattenedOptions(compObj?.children || []);
                      setBulkLinkCompId(newId);
                      setBulkLinkDefaultCode(opts[0]?.code || `${newId}.1`);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    {activeComponents.map((c) => (
                      <option key={c.id} value={c.id}>{c.code}. {c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sub-Menu / Kode Default</label>
                  <select
                    value={bulkLinkDefaultCode}
                    onChange={(e) => setBulkLinkDefaultCode(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
                  >
                    {getFlattenedOptions(
                      activeComponents.find((c) => c.id === Number(bulkLinkCompId))?.children || []
                    ).map((opt) => (
                      <option key={opt.code} value={opt.code}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tempel (Ctrl+V) Daftar Nama & Link dari Google Sheets
                </label>
                <textarea
                  rows={5}
                  value={bulkLinkRawText}
                  onChange={(e) => setBulkLinkRawText(e.target.value)}
                  placeholder={'1.1 RKJM Madrasah 2026\thttps://drive.google.com/file/d/xxxx/view\n1.2 SK Tim Pengembang\thttps://drive.google.com/file/d/yyyy/view'}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-500">
                    Tip: Jika nama file diawali kode (misal <span className="font-mono font-semibold">1.2 SK...</span>), kode indikator terisi otomatis.
                  </p>
                  <button
                    type="button"
                    onClick={handleParseBulkLinks}
                    className="px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold rounded-xl shrink-0"
                  >
                    Proses & Cek Duplikat
                  </button>
                </div>
              </div>

              {bulkLinkParsed.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
                    <span>Pratinjau ({bulkLinkParsed.length} Baris)</span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[11px]">
                        Baru: {bulkLinkParsed.filter((i) => !i.isDuplicate).length}
                      </span>
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[11px]">
                        Duplikat (Dilewati): {bulkLinkParsed.filter((i) => i.isDuplicate).length}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {bulkLinkParsed.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs ${
                          item.isDuplicate ? 'bg-amber-50/70 border-amber-200 opacity-75' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <input
                          type="text"
                          disabled={item.isDuplicate}
                          value={item.indicator_code}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkLinkParsed((prev) => prev.map((q, i) => (i === idx ? { ...q, indicator_code: val } : q)));
                          }}
                          className="w-20 px-2 py-1 border border-slate-300 rounded-lg font-bold text-center bg-white"
                        />
                        <input
                          type="text"
                          disabled={item.isDuplicate}
                          value={item.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkLinkParsed((prev) => prev.map((q, i) => (i === idx ? { ...q, title: val } : q)));
                          }}
                          className="flex-1 px-2 py-1 border border-slate-300 rounded-lg bg-white"
                        />
                        {item.isDuplicate ? (
                          <span className="px-2 py-0.5 bg-amber-200 text-amber-900 rounded-md text-[10px] font-bold shrink-0">
                            Sudah Ada
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-bold shrink-0">
                            Baru
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setBulkLinkParsed((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkLinkModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveBulkLinks}
                disabled={isSavingBulkLinks || bulkLinkParsed.filter((i) => !i.isDuplicate).length === 0}
                className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
              >
                {isSavingBulkLinks
                  ? 'Menyimpan...'
                  : `Simpan ${bulkLinkParsed.filter((i) => !i.isDuplicate).length} Link Baru`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL PENGATURAN ==================== */}
      {showSettingsModal && settingsForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Pengaturan Madrasah, Menu Sidebar & Daftar Pengawas</h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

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
                2. Kelola Menu (Tanpa Batas Tingkat)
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

                {settingsTab === 'menu' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200">
                      <p className="text-xs text-emerald-950">
                        Klik tombol <b>+ Sub</b> pada baris menu mana pun untuk menambahkan cabang di bawahnya tanpa batas tingkat (bisa 3, 4, 5 tingkat, dst.).
                      </p>
                      <button
                        type="button"
                        onClick={handleAddRootComponent}
                        className="flex items-center gap-1.5 px-3 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shrink-0"
                      >
                        <FolderPlus className="w-4 h-4" />
                        Tambah Menu Utama
                      </button>
                    </div>

                    <div className="space-y-4">
                      {renderSettingsTreeEditor(settingsForm.components, 0)}
                    </div>
                  </div>
                )}

                {settingsTab === 'pengawas' && (
                  <div className="space-y-5">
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
                          placeholder="PIN Khusus"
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
