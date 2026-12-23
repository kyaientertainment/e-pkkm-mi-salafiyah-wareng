import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, Plus, Search, ArrowLeft, Eye, Edit3, Trash2, X, Save,
  FileText, Link as LinkIcon, ExternalLink, Award, MessageSquare,
  UserCheck, CheckCircle2, Camera, Download, Folder, FolderOpen,
  FolderPlus, ChevronRight, GraduationCap, KeyRound
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from './supabaseClient';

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

// ==================== HELPER FOLDER REKURSIF (UNLIMITED NESTING) ====================
const normalizeFolders = (nodes) => {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((n, idx) => ({
    id: n.id || `fld-${Date.now()}-${idx}`,
    name: n.name || `Folder ${idx + 1}`,
    children: normalizeFolders(n.children || [])
  }));
};

const findFolderPath = (nodes, targetId, currentPath = []) => {
  if (!Array.isArray(nodes) || !targetId) return [];
  for (const node of nodes) {
    const nextPath = [...currentPath, node];
    if (node.id === targetId) return nextPath;
    if (Array.isArray(node.children) && node.children.length > 0) {
      const found = findFolderPath(node.children, targetId, nextPath);
      if (found.length > 0) return found;
    }
  }
  return [];
};

const collectAllFolderIds = (node) => {
  const ids = [node.id];
  if (Array.isArray(node.children)) {
    node.children.forEach((child) => {
      ids.push(...collectAllFolderIds(child));
    });
  }
  return ids;
};

const addSubFolderInTree = (nodes, parentId, newFolder) => {
  if (!parentId) return [...nodes, newFolder];
  return nodes.map((node) => {
    if (node.id === parentId) {
      return { ...node, children: [...(node.children || []), newFolder] };
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: addSubFolderInTree(node.children, parentId, newFolder) };
    }
    return node;
  });
};

const renameFolderInTree = (nodes, targetId, newName) => {
  return nodes.map((node) => {
    if (node.id === targetId) return { ...node, name: newName };
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: renameFolderInTree(node.children, targetId, newName) };
    }
    return node;
  });
};

const removeFolderInTree = (nodes, targetId) => {
  return nodes
    .filter((node) => node.id !== targetId)
    .map((node) => ({
      ...node,
      children: Array.isArray(node.children) ? removeFolderInTree(node.children, targetId) : []
    }));
};

const findFolderNameById = (nodes, targetId) => {
  const path = findFolderPath(nodes, targetId);
  if (path.length === 0) return 'Folder Utama';
  return path.map((p) => p.name).join(' / ');
};

const extractDriveKey = (url) => {
  const clean = String(url || '').trim();
  const m1 = clean.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  const m2 = clean.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  const m3 = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m1?.[1] || m2?.[1] || m3?.[1] || clean.toLowerCase();
};

export default function AdministrasiGuru({ role, session, madrasahName, assessmentYear }) {
  const [teachers, setTeachers] = useState([]);
  const [teacherDocs, setTeacherDocs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Navigasi: selectedTeacher & currentFolderId (null = Root folder milik guru tsb)
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Guru (Tambah / Edit + Foto Profil + PIN Login Guru)
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [teacherForm, setTeacherForm] = useState({
    name: '',
    nip: '',
    subject_or_class: '',
    photo_url: '',
    pin: ''
  });
  const [photoUploading, setPhotoUploading] = useState(false);
  const [isSavingTeacher, setIsSavingTeacher] = useState(false);

  // Modal Folder (Tambah / Rename Folder)
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [isSavingFolder, setIsSavingFolder] = useState(false);

  // Modal Dokumen Guru (Tanpa pilihan kriteria/kategori tetap)
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [docForm, setDocForm] = useState({
    title: '',
    semester: 'Ganjil',
    academic_year: `${assessmentYear}/${Number(assessmentYear) + 1}`,
    file_type: 'pdf',
    file_url: '',
    file_name: '',
    notes: ''
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSavingDoc, setIsSavingDoc] = useState(false);

  // Modal Impor Link Massal (Anti-Duplikat)
  const [showBulkLinkModal, setShowBulkLinkModal] = useState(false);
  const [bulkSemester, setBulkSemester] = useState('Ganjil');
  const [bulkAcademicYear, setBulkAcademicYear] = useState(`${assessmentYear}/${Number(assessmentYear) + 1}`);
  const [bulkLinkRawText, setBulkLinkRawText] = useState('');
  const [bulkLinkParsed, setBulkLinkParsed] = useState([]);
  const [isSavingBulkLinks, setIsSavingBulkLinks] = useState(false);

  // Modal Preview & Evaluasi Pengawas
  const [previewDoc, setPreviewDoc] = useState(null);
  const [evalModalDoc, setEvalModalDoc] = useState(null);
  const [evalPredicate, setEvalPredicate] = useState('Baik Sekali');
  const [evalComment, setEvalComment] = useState('');
  const [isSavingEval, setIsSavingEval] = useState(false);

  // Apakah user saat ini boleh mengelola folder & dokumen guru yang sedang dibuka?
  const canManageCurrentTeacher =
    role === 'admin' || (role === 'teacher' && selectedTeacher?.id === session?.teacherId);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [{ data: tData, error: tErr }, { data: dData, error: dErr }] = await Promise.all([
        supabase.from('teachers').select('*').order('name', { ascending: true }),
        supabase.from('teacher_docs').select('*').order('created_at', { ascending: false })
      ]);

      if (tErr) throw tErr;
      if (dErr) throw dErr;

      const normalizedTeachers = (tData || []).map((t) => ({
        ...t,
        folders: normalizeFolders(t.folders || [])
      }));

      setTeachers(normalizedTeachers);
      setTeacherDocs(
        (dData || []).map((d) => ({
          ...d,
          evaluations: Array.isArray(d.evaluations) ? d.evaluations : []
        }))
      );

      // Jika login sebagai Guru, langsung buka profil guru tersebut
      if (role === 'teacher' && session?.teacherId) {
        const me = normalizedTeachers.find((t) => t.id === session.teacherId);
        setSelectedTeacher(me || null);
      } else if (selectedTeacher) {
        const updated = normalizedTeachers.find((t) => t.id === selectedTeacher.id);
        setSelectedTeacher(updated || null);
      }
    } catch (err) {
      console.error('Gagal memuat administrasi guru:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== HITUNG FOLDER & DOKUMEN SAAT INI ====================
  const teacherFolders = useMemo(() => {
    return selectedTeacher ? normalizeFolders(selectedTeacher.folders || []) : [];
  }, [selectedTeacher]);

  const folderPath = useMemo(() => {
    if (!currentFolderId) return [];
    return findFolderPath(teacherFolders, currentFolderId);
  }, [teacherFolders, currentFolderId]);

  const activeFolder = folderPath.length > 0 ? folderPath[folderPath.length - 1] : null;

  const childFolders = useMemo(() => {
    if (!selectedTeacher) return [];
    return activeFolder ? activeFolder.children || [] : teacherFolders;
  }, [selectedTeacher, activeFolder, teacherFolders]);

  const filteredTeachers = useMemo(() => {
    if (!searchQuery.trim()) return teachers;
    const q = searchQuery.toLowerCase();
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.subject_or_class && t.subject_or_class.toLowerCase().includes(q)) ||
        (t.nip && t.nip.toLowerCase().includes(q))
    );
  }, [teachers, searchQuery]);

  const isSearching = searchQuery.trim() !== '';

  const currentDocs = useMemo(() => {
    if (!selectedTeacher) return [];
    const docsOfTeacher = teacherDocs.filter((d) => d.teacher_id === selectedTeacher.id);

    if (isSearching) {
      const q = searchQuery.toLowerCase();
      return docsOfTeacher.filter(
        (doc) =>
          doc.title.toLowerCase().includes(q) ||
          (doc.notes && doc.notes.toLowerCase().includes(q))
      );
    }

    // Tampilkan dokumen yang berada tepat di folder yang sedang dibuka (null = root)
    return docsOfTeacher.filter((doc) => (doc.folder_id || null) === (currentFolderId || null));
  }, [teacherDocs, selectedTeacher, currentFolderId, isSearching, searchQuery]);

  // ==================== UPLOAD FOTO PROFIL GURU ====================
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `administrasi-guru/foto-profil/${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('pkkm-pdfs')
        .upload(filePath, file, { upsert: true });

      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage.from('pkkm-pdfs').getPublicUrl(filePath);
      setTeacherForm((prev) => ({ ...prev, photo_url: pubData.publicUrl }));
    } catch (err) {
      alert('Gagal mengunggah foto profil: ' + err.message);
    } finally {
      setPhotoUploading(false);
    }
  };

  // ==================== CRUD GURU (ADMIN) ====================
  const openAddTeacher = () => {
    setEditingTeacher(null);
    setTeacherForm({ name: '', nip: '', subject_or_class: '', photo_url: '', pin: '' });
    setShowTeacherModal(true);
  };

  const openEditTeacher = (teacher, e) => {
    if (e) e.stopPropagation();
    setEditingTeacher(teacher);
    setTeacherForm({
      name: teacher.name,
      nip: teacher.nip || '',
      subject_or_class: teacher.subject_or_class || '',
      photo_url: teacher.photo_url || '',
      pin: teacher.pin || ''
    });
    setShowTeacherModal(true);
  };

  const handleSaveTeacher = async (e) => {
    e.preventDefault();
    if (!teacherForm.name.trim()) return;
    setIsSavingTeacher(true);
    try {
      const cleanPin = teacherForm.pin.trim();
      if (cleanPin) {
        const duplicate = teachers.find(
          (t) => t.pin === cleanPin && (!editingTeacher || t.id !== editingTeacher.id)
        );
        if (duplicate) {
          alert(`PIN "${cleanPin}" sudah digunakan oleh ${duplicate.name}. Gunakan PIN berbeda.`);
          setIsSavingTeacher(false);
          return;
        }
      }

      const payload = {
        name: teacherForm.name.trim(),
        nip: teacherForm.nip.trim(),
        subject_or_class: teacherForm.subject_or_class.trim(),
        photo_url: teacherForm.photo_url || '',
        pin: cleanPin
      };

      if (editingTeacher) {
        const { error } = await supabase.from('teachers').update(payload).eq('id', editingTeacher.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('teachers').insert([{ ...payload, folders: [] }]);
        if (error) throw error;
      }

      await fetchData();
      setShowTeacherModal(false);
    } catch (err) {
      alert('Gagal menyimpan data guru: ' + err.message);
    } finally {
      setIsSavingTeacher(false);
    }
  };

  const handleDeleteTeacher = async (teacher, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Hapus profil "${teacher.name}" beserta seluruh folder dan dokumen administrasinya?`)) return;
    try {
      const { error } = await supabase.from('teachers').delete().eq('id', teacher.id);
      if (error) throw error;
      if (selectedTeacher?.id === teacher.id) {
        setSelectedTeacher(null);
        setCurrentFolderId(null);
      }
      await fetchData();
    } catch (err) {
      alert('Gagal menghapus guru: ' + err.message);
    }
  };

  // ==================== CRUD FOLDER & SUB-FOLDER BEBAS ====================
  const openAddFolder = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setShowFolderModal(true);
  };

  const openRenameFolder = (folder, e) => {
    if (e) e.stopPropagation();
    setEditingFolder(folder);
    setFolderNameInput(folder.name);
    setShowFolderModal(true);
  };

  const handleSaveFolder = async (e) => {
    e.preventDefault();
    const cleanName = folderNameInput.trim();
    if (!cleanName || !selectedTeacher) return;
    setIsSavingFolder(true);

    try {
      let updatedFolders;
      if (editingFolder) {
        updatedFolders = renameFolderInTree(teacherFolders, editingFolder.id, cleanName);
      } else {
        const newFolder = {
          id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          children: []
        };
        updatedFolders = addSubFolderInTree(teacherFolders, currentFolderId, newFolder);
      }

      const { error } = await supabase
        .from('teachers')
        .update({ folders: updatedFolders })
        .eq('id', selectedTeacher.id);

      if (error) throw error;

      setSelectedTeacher((prev) => (prev ? { ...prev, folders: updatedFolders } : null));
      setTeachers((prev) =>
        prev.map((t) => (t.id === selectedTeacher.id ? { ...t, folders: updatedFolders } : t))
      );
      setShowFolderModal(false);
    } catch (err) {
      alert('Gagal menyimpan folder: ' + err.message);
    } finally {
      setIsSavingFolder(false);
    }
  };

  const handleDeleteFolder = async (folder, e) => {
    if (e) e.stopPropagation();
    if (
      !window.confirm(
        `Hapus folder "${folder.name}" beserta seluruh sub-folder dan dokumen di dalamnya?`
      )
    ) {
      return;
    }

    try {
      const idsToDelete = collectAllFolderIds(folder);
      const updatedFolders = removeFolderInTree(teacherFolders, folder.id);

      // Hapus dokumen yang ada di folder tersebut atau sub-foldernya
      await supabase
        .from('teacher_docs')
        .delete()
        .eq('teacher_id', selectedTeacher.id)
        .in('folder_id', idsToDelete);

      const { error } = await supabase
        .from('teachers')
        .update({ folders: updatedFolders })
        .eq('id', selectedTeacher.id);

      if (error) throw error;

      if (currentFolderId && idsToDelete.includes(currentFolderId)) {
        setCurrentFolderId(null);
      }
      await fetchData();
    } catch (err) {
      alert('Gagal menghapus folder: ' + err.message);
    }
  };

  // ==================== CRUD DOKUMEN GURU ====================
  const openAddDoc = () => {
    setEditingDoc(null);
    setSelectedFile(null);
    setDocForm({
      title: '',
      semester: 'Ganjil',
      academic_year: `${assessmentYear}/${Number(assessmentYear) + 1}`,
      file_type: 'pdf',
      file_url: '',
      file_name: '',
      notes: ''
    });
    setShowDocModal(true);
  };

  const openEditDoc = (doc) => {
    setEditingDoc(doc);
    setSelectedFile(null);
    setDocForm({
      title: doc.title,
      semester: doc.semester || 'Ganjil',
      academic_year: doc.academic_year || `${assessmentYear}/${Number(assessmentYear) + 1}`,
      file_type: doc.file_type || 'pdf',
      file_url: doc.file_url || '',
      file_name: doc.file_name || '',
      notes: doc.notes || ''
    });
    setShowDocModal(true);
  };

  const handleSaveDoc = async (e) => {
    e.preventDefault();
    if (!selectedTeacher || !docForm.title.trim()) return;
    setIsSavingDoc(true);
    try {
      let finalUrl = docForm.file_url;
      let finalFileName = docForm.file_name;

      if (docForm.file_type === 'pdf') {
        if (selectedFile) {
          const cleanName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const filePath = `administrasi-guru/${selectedTeacher.id}/${Date.now()}_${cleanName}`;
          const { error: upErr } = await supabase.storage
            .from('pkkm-pdfs')
            .upload(filePath, selectedFile);

          if (upErr) throw upErr;

          const { data: pubData } = supabase.storage.from('pkkm-pdfs').getPublicUrl(filePath);
          finalUrl = pubData.publicUrl;
          finalFileName = selectedFile.name;
        } else if (!editingDoc) {
          alert('Silakan pilih file PDF terlebih dahulu.');
          setIsSavingDoc(false);
          return;
        }
      } else if (!finalUrl.trim()) {
        alert('Silakan masukkan tautan dokumen Google Drive.');
        setIsSavingDoc(false);
        return;
      }

      const folderLabel = activeFolder ? activeFolder.name : 'Folder Utama';
      const payload = {
        teacher_id: selectedTeacher.id,
        folder_id: editingDoc ? editingDoc.folder_id : (currentFolderId || null),
        category: folderLabel,
        title: docForm.title.trim(),
        semester: docForm.semester,
        academic_year: docForm.academic_year.trim(),
        file_type: docForm.file_type,
        file_url: finalUrl.trim(),
        file_name: finalFileName,
        notes: docForm.notes.trim()
      };

      if (editingDoc) {
        const { error } = await supabase.from('teacher_docs').update(payload).eq('id', editingDoc.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('teacher_docs').insert([{ ...payload, evaluations: [] }]);
        if (error) throw error;
      }

      await fetchData();
      setShowDocModal(false);
    } catch (err) {
      alert('Gagal menyimpan dokumen: ' + err.message);
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleDeleteDoc = async (doc) => {
    if (!window.confirm(`Hapus dokumen "${doc.title}"?`)) return;
    try {
      const { error } = await supabase.from('teacher_docs').delete().eq('id', doc.id);
      if (error) throw error;
      await fetchData();
    } catch (err) {
      alert('Gagal menghapus dokumen: ' + err.message);
    }
  };

  // ==================== IMPOR LINK MASSAL GURU (ANTI-DUPLIKAT) ====================
  const openBulkLinkModal = () => {
    setBulkSemester('Ganjil');
    setBulkAcademicYear(`${assessmentYear}/${Number(assessmentYear) + 1}`);
    setBulkLinkRawText('');
    setBulkLinkParsed([]);
    setShowBulkLinkModal(true);
  };

  const handleParseBulkLinks = () => {
    if (!selectedTeacher) return;
    const teacherExistingKeys = new Set(
      teacherDocs
        .filter((d) => d.teacher_id === selectedTeacher.id)
        .map((d) => extractDriveKey(d.file_url))
    );
    const batchKeys = new Set();
    const lines = bulkLinkRawText.split(/\r?\n/).filter((l) => l.trim() !== '');
    const parsed = [];

    lines.forEach((line, idx) => {
      const urlMatch = line.match(/https?:\/\/[^\s\t,;]+/i);
      if (!urlMatch) return;

      const url = urlMatch[0].trim();
      const driveKey = extractDriveKey(url);
      const isDuplicate = teacherExistingKeys.has(driveKey) || batchKeys.has(driveKey);
      if (!isDuplicate) batchKeys.add(driveKey);

      const rawTitle = line
        .slice(0, urlMatch.index)
        .replace(/[\t|,;-]+$/g, '')
        .trim()
        .replace(/\.pdf$/i, '');

      parsed.push({
        id: `${Date.now()}-${idx}`,
        title: (rawTitle || `Dokumen Google Drive ${idx + 1}`).replace(/[_]+/g, ' ').trim(),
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
    if (!selectedTeacher) return;
    const newItems = bulkLinkParsed.filter((item) => !item.isDuplicate && item.title.trim() && item.file_url.trim());
    if (newItems.length === 0) {
      alert('Tidak ada link baru untuk disimpan (semua sudah ada / duplikat).');
      return;
    }
    setIsSavingBulkLinks(true);
    try {
      const folderLabel = activeFolder ? activeFolder.name : 'Folder Utama';
      const payload = newItems.map((item) => ({
        teacher_id: selectedTeacher.id,
        folder_id: currentFolderId || null,
        category: folderLabel,
        title: item.title.trim(),
        semester: bulkSemester,
        academic_year: bulkAcademicYear.trim(),
        file_type: 'link',
        file_url: item.file_url.trim(),
        file_name: '',
        notes: '',
        evaluations: []
      }));

      const { error } = await supabase.from('teacher_docs').insert(payload);
      if (error) throw error;

      await fetchData();
      setShowBulkLinkModal(false);
    } catch (err) {
      alert('Gagal menyimpan link massal: ' + err.message);
    } finally {
      setIsSavingBulkLinks(false);
    }
  };

  // ==================== EVALUASI PENGAWAS ====================
  const openEvalModal = (doc) => {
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

      const newEntry = {
        supervisor_id: session.supervisorId,
        supervisor_name: session.supervisorName,
        supervisor_nip: session.supervisorNip || '',
        predicate: evalPredicate,
        comment: evalComment.trim(),
        updated_at: new Date().toISOString()
      };

      const updatedEvals = [...otherEvals, newEntry];
      const { error } = await supabase
        .from('teacher_docs')
        .update({ evaluations: updatedEvals })
        .eq('id', evalModalDoc.id);

      if (error) throw error;

      setTeacherDocs((prev) =>
        prev.map((d) => (d.id === evalModalDoc.id ? { ...d, evaluations: updatedEvals } : d))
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
    doc.text('REKAPITULASI ADMINISTRASI PEMBELAJARAN GURU', 14, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`${madrasahName} — Tahun Penilaian ${assessmentYear}`, 14, 22);

    const targetDocs = selectedTeacher
      ? teacherDocs.filter((d) => d.teacher_id === selectedTeacher.id)
      : teacherDocs;

    const rows = [];
    let no = 1;

    targetDocs.forEach((item) => {
      const teacher = teachers.find((t) => t.id === item.teacher_id);
      const tName = teacher ? teacher.name : 'Guru';
      const folderLoc = teacher
        ? findFolderNameById(teacher.folders || [], item.folder_id)
        : item.category || 'Folder Utama';
      const evals = Array.isArray(item.evaluations) ? item.evaluations : [];

      if (evals.length === 0) {
        rows.push([
          no++,
          tName,
          folderLoc,
          item.title,
          `${item.semester} ${item.academic_year}`,
          '-',
          'Belum Dinilai',
          '-'
        ]);
      } else {
        evals.forEach((ev, idx) => {
          rows.push([
            idx === 0 ? no++ : '',
            idx === 0 ? tName : '',
            idx === 0 ? folderLoc : '',
            idx === 0 ? item.title : '',
            idx === 0 ? `${item.semester} ${item.academic_year}` : '',
            ev.supervisor_name || 'Pengawas',
            ev.predicate || '-',
            ev.comment || '-'
          ]);
        });
      }
    });

    if (rows.length === 0) {
      rows.push(['-', '-', '-', 'Belum ada dokumen administrasi guru.', '-', '-', '-', '-']);
    }

    autoTable(doc, {
      startY: 28,
      head: [['No', 'Nama Guru', 'Folder', 'Judul Dokumen', 'Semester/TA', 'Pengawas', 'Predikat', 'Catatan Evaluasi']],
      body: rows,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2.5, valign: 'top' },
      headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255], halign: 'center' }
    });

    const suffix = selectedTeacher ? selectedTeacher.name.replace(/[^a-zA-Z0-9]/g, '_') : 'Semua_Guru';
    doc.save(`Rekap_Administrasi_Guru_${suffix}_${assessmentYear}.pdf`);
  };

  // ==================== NAVIGASI KEMBALI SATU TINGKAT ====================
  const handleGoBack = () => {
    setSearchQuery('');
    if (folderPath.length > 1) {
      setCurrentFolderId(folderPath[folderPath.length - 2].id);
    } else if (folderPath.length === 1) {
      setCurrentFolderId(null);
    } else if (role !== 'teacher') {
      setSelectedTeacher(null);
      setCurrentFolderId(null);
    }
  };

  // ==================== KOMPONEN AVATAR GURU ====================
  const TeacherAvatar = ({ teacher, size = 'md' }) => {
    const dim = size === 'lg' ? 'w-14 h-14' : 'w-14 h-14';
    const initials = (teacher.name || 'G')
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

    if (teacher.photo_url) {
      return (
        <img
          src={teacher.photo_url}
          alt={teacher.name}
          className={`${dim} rounded-2xl object-cover border-2 border-emerald-100 shadow-xs shrink-0`}
        />
      );
    }
    return (
      <div className={`${dim} rounded-2xl bg-gradient-to-br from-emerald-800 to-teal-700 text-amber-300 font-bold text-base flex items-center justify-center shadow-xs shrink-0`}>
        {initials}
      </div>
    );
  };

  // ==================== RENDER UTAMA ====================
  return (
    <div className="space-y-5">
      {/* Header Aksi Halaman Administrasi Guru */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {selectedTeacher && (role !== 'teacher' || currentFolderId) && (
            <button
              onClick={handleGoBack}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition shrink-0"
              title="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          {selectedTeacher && <TeacherAvatar teacher={selectedTeacher} size="lg" />}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Administrasi Pembelajaran Guru</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-800 truncate">
              {selectedTeacher ? selectedTeacher.name : `Daftar Guru (${teachers.length} Orang)`}
            </h2>
            {selectedTeacher && (
              <p className="text-xs text-slate-500 truncate">
                {selectedTeacher.subject_or_class || 'Guru Madrasah'}
                {selectedTeacher.nip ? ` • NIP: ${selectedTeacher.nip}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleDownloadRecapPDF}
            className="flex items-center gap-1.5 px-3 py-2 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 rounded-xl text-xs font-semibold transition"
          >
            <Download className="w-4 h-4 text-teal-700" />
            Unduh Rekap PDF
          </button>

          {role === 'admin' && !selectedTeacher && (
            <button
              onClick={openAddTeacher}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Guru
            </button>
          )}

          {canManageCurrentTeacher && selectedTeacher && (
            <>
              <button
                onClick={openAddFolder}
                className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-semibold transition"
              >
                <FolderPlus className="w-4 h-4 text-amber-700" />
                {currentFolderId ? 'Buat Sub-Folder' : 'Buat Folder'}
              </button>
              <button
                onClick={openBulkLinkModal}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-semibold transition"
              >
                <LinkIcon className="w-4 h-4" />
                Impor Link
              </button>
              <button
                onClick={openAddDoc}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                Tambah Dokumen
              </button>
            </>
          )}
        </div>
      </div>

      {/* Breadcrumb Folder saat berada di dalam Profil Guru */}
      {selectedTeacher && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200/80 text-xs">
          <div className="flex items-center gap-1 text-slate-500 overflow-x-auto">
            {role !== 'teacher' && (
              <>
                <button
                  onClick={() => {
                    setSelectedTeacher(null);
                    setCurrentFolderId(null);
                    setSearchQuery('');
                  }}
                  className="hover:text-emerald-800 hover:underline font-medium shrink-0"
                >
                  Daftar Guru
                </button>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </>
            )}
            <button
              onClick={() => {
                setCurrentFolderId(null);
                setSearchQuery('');
              }}
              className={`hover:underline shrink-0 ${
                !currentFolderId ? 'font-bold text-emerald-800' : 'hover:text-emerald-800'
              }`}
            >
              {selectedTeacher.name}
            </button>
            {folderPath.map((fld, idx) => {
              const isLast = idx === folderPath.length - 1;
              return (
                <React.Fragment key={fld.id}>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  <button
                    onClick={() => {
                      setCurrentFolderId(fld.id);
                      setSearchQuery('');
                    }}
                    className={`hover:underline shrink-0 ${
                      isLast ? 'font-bold text-emerald-800' : 'hover:text-emerald-800'
                    }`}
                  >
                    {fld.name}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Bar Pencarian */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            selectedTeacher
              ? `Cari dokumen milik ${selectedTeacher.name}...`
              : 'Cari nama guru, NIP, atau mapel/kelas...'
          }
          className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-xs text-slate-500">Memuat data administrasi guru...</div>
      ) : !selectedTeacher ? (
        /* ==================== TAMPILAN 1: KARTU PROFIL GURU ==================== */
        filteredTeachers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">Belum Ada Data Guru</h3>
            <p className="text-xs text-slate-500 mt-1">
              {role === 'admin'
                ? 'Klik tombol "+ Tambah Guru" untuk menambahkan profil guru beserta foto dan PIN login masing-masing.'
                : 'Belum ada data guru yang ditambahkan oleh Admin Madrasah.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTeachers.map((teacher) => {
              const docCount = teacherDocs.filter((d) => d.teacher_id === teacher.id).length;
              const folderCount = (teacher.folders || []).length;
              return (
                <div
                  key={teacher.id}
                  onClick={() => {
                    setSelectedTeacher(teacher);
                    setCurrentFolderId(null);
                    setSearchQuery('');
                  }}
                  className="group bg-white hover:bg-emerald-50/40 rounded-2xl p-4 border border-slate-200 hover:border-emerald-400 shadow-xs hover:shadow-md cursor-pointer transition flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <TeacherAvatar teacher={teacher} />
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-800 group-hover:text-emerald-950 text-sm truncate">
                          {teacher.name}
                        </h3>
                        <p className="text-xs text-emerald-700 font-medium truncate mt-0.5">
                          {teacher.subject_or_class || 'Guru Madrasah'}
                        </p>
                        {teacher.nip && (
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            NIP: {teacher.nip}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded-full text-[11px] font-bold">
                        {folderCount} Folder
                      </span>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 rounded-full text-[11px] font-bold">
                        {docCount} Dokumen
                      </span>
                    </div>

                    {role === 'admin' && (
                      <div className="flex items-center gap-1">
                        {teacher.pin && (
                          <span
                            className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[10px] font-mono font-bold flex items-center gap-1"
                            title="PIN Login Guru"
                          >
                            <KeyRound className="w-3 h-3" /> {teacher.pin}
                          </span>
                        )}
                        <button
                          onClick={(e) => openEditTeacher(teacher, e)}
                          className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg"
                          title="Edit Profil, Foto & PIN Guru"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteTeacher(teacher, e)}
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                          title="Hapus Guru"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ==================== TAMPILAN 2: FOLDER & DOKUMEN DI DALAM PROFIL GURU ==================== */
        <div className="space-y-5">
          {/* Daftar Sub-Folder Bebas (Jika tidak sedang mencari) */}
          {!isSearching && childFolders.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Folder ({childFolders.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {childFolders.map((folder) => {
                  const subCount = (folder.children || []).length;
                  const allIds = new Set(collectAllFolderIds(folder));
                  const docCount = teacherDocs.filter(
                    (d) => d.teacher_id === selectedTeacher.id && allIds.has(d.folder_id)
                  ).length;

                  return (
                    <div
                      key={folder.id}
                      onClick={() => {
                        setCurrentFolderId(folder.id);
                        setSearchQuery('');
                      }}
                      className="group bg-white hover:bg-emerald-50/40 rounded-2xl p-4 border border-slate-200 hover:border-emerald-400 shadow-xs hover:shadow-md cursor-pointer transition flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-amber-100/80 border border-amber-200 text-amber-700 group-hover:bg-emerald-800 group-hover:text-amber-300 group-hover:border-emerald-800 flex items-center justify-center shrink-0 transition">
                            <Folder className="w-5 h-5" />
                          </div>
                          <h3 className="font-bold text-slate-800 group-hover:text-emerald-950 text-sm leading-snug line-clamp-2">
                            {folder.name}
                          </h3>
                        </div>

                        {canManageCurrentTeacher && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={(e) => openRenameFolder(folder, e)}
                              className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg"
                              title="Ubah Nama Folder"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => handleDeleteFolder(folder, e)}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                              title="Hapus Folder"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-slate-500">
                        <span>{subCount > 0 ? `${subCount} Sub-Folder` : 'Folder Dokumen'}</span>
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
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Daftar Dokumen di Folder Saat Ini / Hasil Pencarian */}
          {currentDocs.length > 0 ? (
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {isSearching
                  ? `Hasil Pencarian (${currentDocs.length} Dokumen)`
                  : `Dokumen di Folder Ini (${currentDocs.length})`}
              </div>
              {currentDocs.map((doc) => {
                const docEvals = Array.isArray(doc.evaluations) ? doc.evaluations : [];
                const myEval =
                  role === 'supervisor'
                    ? docEvals.find((ev) => ev.supervisor_id === session?.supervisorId)
                    : null;

                return (
                  <div
                    key={doc.id}
                    className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs hover:border-emerald-300 transition space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                            doc.file_type === 'pdf'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {doc.file_type === 'pdf' ? (
                            <FileText className="w-5 h-5" />
                          ) : (
                            <LinkIcon className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            {isSearching && (
                              <span className="px-2 py-0.5 bg-amber-50 text-amber-800 text-[11px] font-semibold rounded-md">
                                {findFolderNameById(teacherFolders, doc.folder_id)}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400 font-medium">
                              Semester {doc.semester} ({doc.academic_year}) •{' '}
                              {doc.file_type === 'pdf' ? 'PDF' : 'Tautan GDrive'}
                            </span>
                          </div>
                          <h3 className="font-bold text-slate-800 text-sm sm:text-base">{doc.title}</h3>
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
                            onClick={() => openEvalModal(doc)}
                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                              myEval
                                ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                                : 'bg-emerald-800 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            <Award className="w-4 h-4" />
                            {myEval ? 'Edit Evaluasi' : 'Beri Evaluasi'}
                          </button>
                        )}

                        {canManageCurrentTeacher && (
                          <>
                            <button
                              onClick={() => openEditDoc(doc)}
                              className="p-2 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-xl"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteDoc(doc)}
                              className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-xl"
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
                            <span className="text-slate-600">{myEval.comment || 'Tanpa catatan.'}</span>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${getPredicateBadgeStyle(myEval.predicate)}`}>
                          {myEval.predicate}
                        </span>
                      </div>
                    )}

                    {(role === 'admin' || role === 'teacher') && docEvals.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                          Hasil Evaluasi Pengawas ({docEvals.length})
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {docEvals.map((ev, i) => (
                            <div key={ev.supervisor_id || i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800">{ev.supervisor_name}</span>
                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${getPredicateBadgeStyle(ev.predicate)}`}>
                                  {ev.predicate}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600">
                                {ev.comment || <span className="italic text-slate-400">Tanpa catatan</span>}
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
          ) : (
            childFolders.length === 0 && (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
                <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-700">
                  {isSearching ? 'Dokumen Tidak Ditemukan' : 'Folder Ini Masih Kosong'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {canManageCurrentTeacher
                    ? 'Klik "Buat Folder" untuk membuat pengelompokan baru atau klik "+ Tambah Dokumen" untuk langsung mengunggah file.'
                    : 'Belum ada folder maupun dokumen di lokasi ini.'}
                </p>
              </div>
            )
          )}
        </div>
      )}

      {/* ==================== MODAL TAMBAH/EDIT GURU, FOTO PROFIL & PIN ==================== */}
      {showTeacherModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">{editingTeacher ? 'Edit Profil Guru' : 'Tambah Data Guru'}</h3>
              <button onClick={() => setShowTeacherModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="p-6 space-y-4">
              <div className="flex flex-col items-center gap-2 pb-1">
                {teacherForm.photo_url ? (
                  <img
                    src={teacherForm.photo_url}
                    alt="Foto Profil"
                    className="w-24 h-24 rounded-2xl object-cover border-2 border-emerald-200 shadow-sm"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                    <Camera className="w-8 h-8" />
                  </div>
                )}
                <label className="px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold cursor-pointer">
                  {photoUploading ? 'Mengunggah Foto...' : 'Pilih Foto Profil Guru'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap & Gelar</label>
                <input
                  type="text"
                  required
                  value={teacherForm.name}
                  onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                  placeholder="Contoh: Ahmad Fauzi, S.Pd.I"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mata Pelajaran / Kelas Ampu</label>
                <input
                  type="text"
                  value={teacherForm.subject_or_class}
                  onChange={(e) => setTeacherForm({ ...teacherForm, subject_or_class: e.target.value })}
                  placeholder="Contoh: Wali Kelas 4 / Guru PAI"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / NUPTK</label>
                  <input
                    type="text"
                    value={teacherForm.nip}
                    onChange={(e) => setTeacherForm({ ...teacherForm, nip: e.target.value })}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">PIN Login Guru</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={teacherForm.pin}
                    onChange={(e) => setTeacherForm({ ...teacherForm, pin: e.target.value })}
                    placeholder="Misal: 112233"
                    className="w-full px-3 py-2 bg-amber-50 border border-amber-300 rounded-xl text-xs font-mono font-bold text-amber-950"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 -mt-2">
                Berikan PIN unik agar guru ini dapat login sendiri untuk membuat folder & mengunggah dokumennya.
              </p>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowTeacherModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">
                  Batal
                </button>
                <button type="submit" disabled={isSavingTeacher || photoUploading} className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl">
                  {isSavingTeacher ? 'Menyimpan...' : 'Simpan Profil Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL BUAT / RENAME FOLDER ==================== */}
      {showFolderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingFolder ? 'Ubah Nama Folder' : currentFolderId ? 'Buat Sub-Folder Baru' : 'Buat Folder Baru'}
              </h3>
              <button onClick={() => setShowFolderModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveFolder} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Folder</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  placeholder="Contoh: Perangkat Ajar Semester Ganjil"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowFolderModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl">
                  Batal
                </button>
                <button type="submit" disabled={isSavingFolder} className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl">
                  {isSavingFolder ? 'Menyimpan...' : 'Simpan Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL TAMBAH/EDIT DOKUMEN GURU (TANPA KRITERIA TETAP) ==================== */}
      {showDocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">{editingDoc ? 'Edit Dokumen' : 'Tambah Dokumen'}</h3>
              <button onClick={() => setShowDocModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDoc} className="p-6 space-y-4">
              <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
                Lokasi Folder: <strong>{activeFolder ? activeFolder.name : 'Folder Utama'}</strong>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Dokumen</label>
                <input
                  type="text"
                  required
                  value={docForm.title}
                  onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                  placeholder="Contoh: Modul Ajar Matematika Bab 1"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={docForm.semester}
                    onChange={(e) => setDocForm({ ...docForm, semester: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                    <option value="Tahunan">1 Tahun Penuh</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
                  <input
                    type="text"
                    value={docForm.academic_year}
                    onChange={(e) => setDocForm({ ...docForm, academic_year: e.target.value })}
                    placeholder="2026/2027"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDocForm({ ...docForm, file_type: 'pdf' })}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 ${
                    docForm.file_type === 'pdf' ? 'bg-emerald-50 border-emerald-600 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <FileText className="w-4 h-4" /> Unggah PDF
                </button>
                <button
                  type="button"
                  onClick={() => setDocForm({ ...docForm, file_type: 'link' })}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 ${
                    docForm.file_type === 'link' ? 'bg-emerald-50 border-emerald-600 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <LinkIcon className="w-4 h-4" /> Tautan GDrive
                </button>
              </div>

              {docForm.file_type === 'pdf' ? (
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-800 file:text-white"
                />
              ) : (
                <input
                  type="url"
                  value={docForm.file_url}
                  onChange={(e) => setDocForm({ ...docForm, file_url: e.target.value })}
                  placeholder="https://drive.google.com/file/d/.../view"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              )}

              <input
                type="text"
                value={docForm.notes}
                onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
                placeholder="Catatan tambahan (opsional)"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowDocModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">
                  Batal
                </button>
                <button type="submit" disabled={isSavingDoc} className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl">
                  {isSavingDoc ? 'Menyimpan...' : 'Simpan Dokumen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL IMPOR LINK MASSAL GURU (ANTI-DUPLIKAT) ==================== */}
      {showBulkLinkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Impor Link Google Drive Massal</h3>
                <p className="text-[11px] text-emerald-200">
                  Folder Tujuan: {activeFolder ? activeFolder.name : 'Folder Utama'} • Otomatis Anti-Duplikat
                </p>
              </div>
              <button onClick={() => setShowBulkLinkModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    value={bulkSemester}
                    onChange={(e) => setBulkSemester(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                    <option value="Tahunan">1 Tahun Penuh</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
                  <input
                    type="text"
                    value={bulkAcademicYear}
                    onChange={(e) => setBulkAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  />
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
                  placeholder={'Modul Ajar Bab 1\thttps://drive.google.com/file/d/xxxx/view\nJurnal Mengajar\thttps://drive.google.com/file/d/yyyy/view'}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleParseBulkLinks}
                    className="px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold rounded-xl"
                  >
                    Proses & Cek Duplikat
                  </button>
                </div>
              </div>

              {bulkLinkParsed.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Pratinjau ({bulkLinkParsed.length} Baris)</span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[11px]">
                        Baru: {bulkLinkParsed.filter((i) => !i.isDuplicate).length}
                      </span>
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[11px]">
                        Duplikat: {bulkLinkParsed.filter((i) => i.isDuplicate).length}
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

      {/* ==================== MODAL EVALUASI PENGAWAS ==================== */}
      {evalModalDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <span className="text-[11px] text-amber-300 font-semibold uppercase">Evaluasi Administrasi Guru</span>
                <h3 className="font-bold text-sm truncate max-w-sm">{evalModalDoc.title}</h3>
              </div>
              <button onClick={() => setEvalModalDoc(null)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEvaluation} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PREDICATE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEvalPredicate(opt.value)}
                    className={`py-2.5 px-3.5 rounded-xl text-xs font-bold border text-left flex items-center justify-between ${
                      evalPredicate === opt.value ? `${opt.color} ring-2 ring-emerald-700` : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{opt.value}</span>
                    {evalPredicate === opt.value && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={evalComment}
                onChange={(e) => setEvalComment(e.target.value)}
                placeholder="Tuliskan catatan atau masukan untuk guru..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEvalModalDoc(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl">
                  Batal
                </button>
                <button type="submit" disabled={isSavingEval} className="px-5 py-2 bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5">
                  <Save className="w-4 h-4" /> {isSavingEval ? 'Menyimpan...' : 'Simpan Evaluasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL PREVIEW DOKUMEN ==================== */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
          <div className="bg-white rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-emerald-950 text-white flex items-center justify-between gap-4">
              <h3 className="font-bold text-sm sm:text-base truncate">{previewDoc.title}</h3>
              <div className="flex items-center gap-2 shrink-0">
                <a href={previewDoc.file_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800 rounded-lg text-xs">
                  <ExternalLink className="w-3.5 h-3.5" /> Tab Baru
                </a>
                <button onClick={() => setPreviewDoc(null)} className="p-1.5 bg-white/10 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100">
              {(() => {
                const rawUrl = previewDoc.file_url || '';
                const gdriveMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
                const gdriveOpenMatch = rawUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
                const fileId = gdriveMatch?.[1] || gdriveOpenMatch?.[1];
                if (previewDoc.file_type === 'pdf') {
                  return <iframe src={`${rawUrl}#toolbar=1`} title={previewDoc.title} className="w-full h-full border-0" />;
                }
                if (fileId) {
                  return <iframe src={`https://drive.google.com/file/d/${fileId}/preview`} title={previewDoc.title} className="w-full h-full border-0" allow="autoplay" />;
                }
                return (
                  <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                    <LinkIcon className="w-14 h-14 text-emerald-700 mb-4" />
                    <a href={rawUrl} target="_blank" rel="noopener noreferrer" className="px-6 py-3 bg-emerald-800 text-white font-semibold rounded-xl">
                      Buka Tautan Dokumen
                    </a>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
