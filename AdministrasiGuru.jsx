import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, Plus, Search, ArrowLeft, Eye, Edit3, Trash2, X, Save,
  FileText, Link as LinkIcon, ExternalLink, Award, MessageSquare,
  UserCheck, CheckCircle2, Camera, Download, FolderOpen, GraduationCap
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

const DOC_CATEGORIES = [
  'Modul Ajar / RPP',
  'Program Tahunan (Prota)',
  'Program Semester (Promes)',
  'Alur Tujuan Pembelajaran (ATP) / Silabus',
  'Kriteria Ketercapaian (KKTP) / KKM',
  'Kalender Pendidikan & Jadwal Mengajar',
  'Daftar Nilai & Asesmen',
  'Jurnal Mengajar / Agenda Kelas',
  'Daftar Hadir Siswa',
  'Administrasi Wali Kelas / Lainnya'
];

export default function AdministrasiGuru({ role, session, madrasahName, assessmentYear }) {
  const [teachers, setTeachers] = useState([]);
  const [teacherDocs, setTeacherDocs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Navigasi: null = Daftar Kartu Guru, object = Detail Dokumen Guru tsb
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');

  // Modal Guru (Tambah / Edit + Upload Foto Profil)
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [teacherForm, setTeacherForm] = useState({
    name: '',
    nip: '',
    subject_or_class: '',
    photo_url: ''
  });
  const [photoUploading, setPhotoUploading] = useState(false);
  const [isSavingTeacher, setIsSavingTeacher] = useState(false);

  // Modal Dokumen Guru
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [docForm, setDocForm] = useState({
    category: DOC_CATEGORIES[0],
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

  // Modal Preview & Evaluasi Pengawas
  const [previewDoc, setPreviewDoc] = useState(null);
  const [evalModalDoc, setEvalModalDoc] = useState(null);
  const [evalPredicate, setEvalPredicate] = useState('Baik Sekali');
  const [evalComment, setEvalComment] = useState('');
  const [isSavingEval, setIsSavingEval] = useState(false);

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

      setTeachers(tData || []);
      setTeacherDocs(
        (dData || []).map((d) => ({
          ...d,
          evaluations: Array.isArray(d.evaluations) ? d.evaluations : []
        }))
      );

      // Sinkronkan guru yang sedang dibuka jika ada perubahan profil
      if (selectedTeacher) {
        const updated = (tData || []).find((t) => t.id === selectedTeacher.id);
        setSelectedTeacher(updated || null);
      }
    } catch (err) {
      console.error('Gagal memuat administrasi guru:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== FILTER GURU & DOKUMEN ====================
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

  const currentTeacherDocs = useMemo(() => {
    if (!selectedTeacher) return [];
    return teacherDocs.filter((doc) => {
      if (doc.teacher_id !== selectedTeacher.id) return false;
      if (filterCategory !== 'ALL' && doc.category !== filterCategory) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.category.toLowerCase().includes(q) ||
          (doc.notes && doc.notes.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [teacherDocs, selectedTeacher, filterCategory, searchQuery]);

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

      const { data: pubData } = supabase.storage
        .from('pkkm-pdfs')
        .getPublicUrl(filePath);

      setTeacherForm((prev) => ({ ...prev, photo_url: pubData.publicUrl }));
    } catch (err) {
      alert('Gagal mengunggah foto profil: ' + err.message);
    } finally {
      setPhotoUploading(false);
    }
  };

  // ==================== CRUD GURU ====================
  const openAddTeacher = () => {
    setEditingTeacher(null);
    setTeacherForm({ name: '', nip: '', subject_or_class: '', photo_url: '' });
    setShowTeacherModal(true);
  };

  const openEditTeacher = (teacher, e) => {
    if (e) e.stopPropagation();
    setEditingTeacher(teacher);
    setTeacherForm({
      name: teacher.name,
      nip: teacher.nip || '',
      subject_or_class: teacher.subject_or_class || '',
      photo_url: teacher.photo_url || ''
    });
    setShowTeacherModal(true);
  };

  const handleSaveTeacher = async (e) => {
    e.preventDefault();
    if (!teacherForm.name.trim()) return;
    setIsSavingTeacher(true);
    try {
      const payload = {
        name: teacherForm.name.trim(),
        nip: teacherForm.nip.trim(),
        subject_or_class: teacherForm.subject_or_class.trim(),
        photo_url: teacherForm.photo_url || ''
      };

      if (editingTeacher) {
        const { error } = await supabase
          .from('teachers')
          .update(payload)
          .eq('id', editingTeacher.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('teachers').insert([payload]);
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
    if (!window.confirm(`Hapus profil "${teacher.name}" beserta seluruh dokumen administrasinya?`)) return;
    try {
      const { error } = await supabase.from('teachers').delete().eq('id', teacher.id);
      if (error) throw error;
      if (selectedTeacher?.id === teacher.id) setSelectedTeacher(null);
      await fetchData();
    } catch (err) {
      alert('Gagal menghapus guru: ' + err.message);
    }
  };

  // ==================== CRUD DOKUMEN GURU ====================
  const openAddDoc = () => {
    setEditingDoc(null);
    setSelectedFile(null);
    setDocForm({
      category: DOC_CATEGORIES[0],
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
      category: doc.category,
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

          const { data: pubData } = supabase.storage
            .from('pkkm-pdfs')
            .getPublicUrl(filePath);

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

      const payload = {
        teacher_id: selectedTeacher.id,
        category: docForm.category,
        title: docForm.title.trim(),
        semester: docForm.semester,
        academic_year: docForm.academic_year.trim(),
        file_type: docForm.file_type,
        file_url: finalUrl.trim(),
        file_name: finalFileName,
        notes: docForm.notes.trim()
      };

      if (editingDoc) {
        const { error } = await supabase
          .from('teacher_docs')
          .update(payload)
          .eq('id', editingDoc.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('teacher_docs')
          .insert([{ ...payload, evaluations: [] }]);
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
      const evals = Array.isArray(item.evaluations) ? item.evaluations : [];

      if (evals.length === 0) {
        rows.push([no++, tName, item.category, item.title, `${item.semester} ${item.academic_year}`, '-', 'Belum Dinilai', '-']);
      } else {
        evals.forEach((ev, idx) => {
          rows.push([
            idx === 0 ? no++ : '',
            idx === 0 ? tName : '',
            idx === 0 ? item.category : '',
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
      head: [['No', 'Nama Guru', 'Jenis Administrasi', 'Judul Dokumen', 'Semester/TA', 'Pengawas', 'Predikat', 'Catatan Evaluasi']],
      body: rows,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2.5, valign: 'top' },
      headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255], halign: 'center' }
    });

    const suffix = selectedTeacher ? selectedTeacher.name.replace(/[^a-zA-Z0-9]/g, '_') : 'Semua_Guru';
    doc.save(`Rekap_Administrasi_Guru_${suffix}_${assessmentYear}.pdf`);
  };

  // ==================== KOMPONEN AVATAR GURU ====================
  const TeacherAvatar = ({ teacher, size = 'md' }) => {
    const dim = size === 'lg' ? 'w-16 h-16' : 'w-14 h-14';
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
        <div className="flex items-center gap-3">
          {selectedTeacher && (
            <button
              onClick={() => {
                setSelectedTeacher(null);
                setSearchQuery('');
                setFilterCategory('ALL');
              }}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition shrink-0"
              title="Kembali ke Daftar Guru"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
              <GraduationCap className="w-4 h-4" />
              <span>Administrasi Pembelajaran Guru</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-800">
              {selectedTeacher ? selectedTeacher.name : `Daftar Guru (${teachers.length} Orang)`}
            </h2>
            {selectedTeacher && (
              <p className="text-xs text-slate-500">
                {selectedTeacher.subject_or_class || 'Guru Madrasah'}
                {selectedTeacher.nip ? ` • NIP: ${selectedTeacher.nip}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          {role === 'admin' && selectedTeacher && (
            <button
              onClick={openAddDoc}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Dokumen
            </button>
          )}
        </div>
      </div>

      {/* Bar Pencarian & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              selectedTeacher
                ? 'Cari judul dokumen atau jenis administrasi...'
                : 'Cari nama guru, NIP, atau mapel/kelas...'
            }
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        {selectedTeacher && (
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">Semua Jenis Administrasi</option>
            {DOC_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        )}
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
                ? 'Klik tombol "+ Tambah Guru" untuk mulai menambahkan profil guru beserta foto dan dokumen administrasinya.'
                : 'Belum ada data guru yang ditambahkan oleh Admin Madrasah.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTeachers.map((teacher) => {
              const docCount = teacherDocs.filter((d) => d.teacher_id === teacher.id).length;
              return (
                <div
                  key={teacher.id}
                  onClick={() => {
                    setSelectedTeacher(teacher);
                    setSearchQuery('');
                    setFilterCategory('ALL');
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
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 rounded-full text-[11px] font-bold">
                      {docCount} Dokumen
                    </span>

                    {role === 'admin' && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => openEditTeacher(teacher, e)}
                          className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg"
                          title="Edit Profil & Foto Guru"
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
        /* ==================== TAMPILAN 2: DAFTAR DOKUMEN GURU ==================== */
        currentTeacherDocs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">Belum Ada Dokumen Administrasi</h3>
            <p className="text-xs text-slate-500 mt-1">
              {role === 'admin'
                ? `Klik tombol "+ Tambah Dokumen" untuk mengunggah perangkat pembelajaran milik ${selectedTeacher.name}.`
                : `${selectedTeacher.name} belum memiliki dokumen pada kategori ini.`}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {currentTeacherDocs.map((doc) => {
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
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[11px] font-semibold rounded-md">
                            {doc.category}
                          </span>
                          <span className="text-[11px] text-slate-400 font-medium">
                            • Semester {doc.semester} ({doc.academic_year})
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

                      {role === 'admin' && (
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

                  {role === 'admin' && docEvals.length > 0 && (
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
                            <p className="text-xs text-slate-600">{ev.comment || <span className="italic text-slate-400">Tanpa catatan</span>}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ==================== MODAL TAMBAH/EDIT GURU & FOTO PROFIL ==================== */}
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
              <div className="flex flex-col items-center gap-2 pb-2">
                <div className="relative">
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
                </div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / NUPTK (Opsional)</label>
                <input
                  type="text"
                  value={teacherForm.nip}
                  onChange={(e) => setTeacherForm({ ...teacherForm, nip: e.target.value })}
                  placeholder="19800101..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                />
              </div>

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

      {/* ==================== MODAL TAMBAH/EDIT DOKUMEN GURU ==================== */}
      {showDocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">{editingDoc ? 'Edit Dokumen Guru' : 'Tambah Dokumen Guru'}</h3>
              <button onClick={() => setShowDocModal(false)} className="text-emerald-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDoc} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Administrasi Pembelajaran</label>
                <select
                  value={docForm.category}
                  onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold"
                >
                  {DOC_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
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
