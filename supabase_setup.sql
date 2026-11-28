-- ============================================================================
-- SKRIP SQL DATABASE & STORAGE SUPABASE UNTUK E-PKKM MI SALAFIYAH WARENG
-- Jalankan seluruh skrip ini di menu SQL Editor pada Dashboard Supabase Anda.
-- ============================================================================

-- 1. Tabel Pengaturan Aplikasi (PIN, Mode Tahunan/4 Tahunan, Daftar Komponen)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  madrasah_name TEXT NOT NULL DEFAULT 'MI Salafiyah Wareng',
  assessment_year TEXT NOT NULL DEFAULT '2026',
  mode TEXT NOT NULL DEFAULT 'tahunan', -- 'tahunan' atau 'empat_tahunan'
  admin_pin TEXT NOT NULL DEFAULT '123456',
  supervisor_pin TEXT NOT NULL DEFAULT '654321',
  supervisor_active BOOLEAN NOT NULL DEFAULT TRUE,
  components JSONB NOT NULL DEFAULT '[
    {"id": 1, "code": "K1", "name": "Usaha Pengembangan Madrasah", "targetCount": 7},
    {"id": 2, "code": "K2", "name": "Pelaksanaan Tugas Manajerial", "targetCount": 10},
    {"id": 3, "code": "K3", "name": "Pengembangan Kewirausahaan", "targetCount": 5},
    {"id": 4, "code": "K4", "name": "Supervisi kepada Guru dan Tenaga Kependidikan", "targetCount": 4},
    {"id": 5, "code": "K5", "name": "Hasil Kinerja Kepala Madrasah", "targetCount": 4}
  ]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT single_row CHECK (id = 1)
);

-- Masukkan data awal pengaturan jika belum ada
INSERT INTO public.app_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. Tabel Dokumen PKKM (PDF & Tautan Eksternal GDrive/Video)
CREATE TABLE IF NOT EXISTS public.pkkm_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  component_id INTEGER NOT NULL,
  indicator_code TEXT NOT NULL,
  title TEXT NOT NULL,
  evidence_type TEXT NOT NULL DEFAULT 'pdf', -- 'pdf' atau 'link'
  file_path TEXT, -- path file di bucket Supabase Storage
  file_url TEXT NOT NULL, -- URL publik PDF atau link GDrive/YouTube
  file_size TEXT DEFAULT '-',
  assessment_year TEXT NOT NULL DEFAULT '2026',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index untuk mempercepat pencarian dan pengurutan per komponen
CREATE INDEX IF NOT EXISTS idx_pkkm_docs_component ON public.pkkm_documents(component_id, indicator_code);

-- 3. Mengaktifkan Row Level Security (RLS)
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pkkm_documents ENABLE ROW LEVEL SECURITY;

-- Kebijakan Akses Tabel (Aplikasi memvalidasi PIN di antarmuka & server)
DROP POLICY IF EXISTS "Allow read app_settings" ON public.app_settings;
CREATE POLICY "Allow read app_settings" ON public.app_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow update app_settings" ON public.app_settings;
CREATE POLICY "Allow update app_settings" ON public.app_settings FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow all pkkm_documents" ON public.pkkm_documents;
CREATE POLICY "Allow all pkkm_documents" ON public.pkkm_documents FOR ALL USING (true);

-- 4. Membuat Bucket Penyimpanan PDF Publik (pkkm-pdfs)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pkkm-pdfs',
  'pkkm-pdfs',
  true,
  20971520, -- Maksimal 20 MB per file
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Kebijakan Storage agar PDF dapat diunggah, dibaca pengawas, dan dihapus admin
DROP POLICY IF EXISTS "Public Read PKKM PDFs" ON storage.objects;
CREATE POLICY "Public Read PKKM PDFs"
ON storage.objects FOR SELECT
USING (bucket_id = 'pkkm-pdfs');

DROP POLICY IF EXISTS "Allow Upload PKKM PDFs" ON storage.objects;
CREATE POLICY "Allow Upload PKKM PDFs"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'pkkm-pdfs');

DROP POLICY IF EXISTS "Allow Delete PKKM PDFs" ON storage.objects;
CREATE POLICY "Allow Delete PKKM PDFs"
ON storage.objects FOR DELETE
USING (bucket_id = 'pkkm-pdfs');
