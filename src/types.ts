export type Jenjang = 'SRD' | 'SRMP' | 'SRMA';
export type UserRole = 'Admin' | 'Guru' | 'Wali Asuh' | 'Wali Asrama' | 'Tendik';
export type JenisKelamin = 'L' | 'P';
export type Hari = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export type StatusAsramaType =
  | 'Di Asrama'
  | 'Pulang'
  | 'Sakit (Pulang ke Rumah)'
  | 'Sakit di Asrama';

export interface PhotoFraming {
  photoUrl?: string;
  photoZoom?: number; // 1.0 - 3.0
  photoOffsetX?: number; // percentage -50 to 50
  photoOffsetY?: number; // percentage -50 to 50
}

export interface AkunPengguna {
  id: string;
  email?: string;
  username: string;
  passwordHash?: string;
  namaLengkap: string;
  role: UserRole;
  refId?: string;
  aktif: boolean;
  photoUrl?: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  email?: string;
  username: string;
  namaLengkap: string;
  role: UserRole;
  refId?: string;
  photoUrl?: string;
}

export interface Siswa extends PhotoFraming {
  id: string;
  nis: string;
  nisn: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  jenjang: Jenjang;
  kelasId: string;
  noHp: string;
  noHpOrtu: string;
  namaOrtu: string;
  alamat: string;
  kamarAsrama: string;
  waliAsuhIds: string[];
  waliAsramaIds: string[];
  qrCode: string;
}

export interface Guru extends PhotoFraming {
  id: string;
  nip: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  jenjang: Jenjang | 'Semua';
  mapelUtama: string;
  tugasTambahan?: string;
  tugasTambahanDetail?: string;
  noHp: string;
  email: string;
  alamat: string;
}

export interface WaliAsuh extends PhotoFraming {
  id: string;
  nipId: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  jenjangBinaan: Jenjang | 'Semua';
  kelompokAsuh: string;
  noHp: string;
  email: string;
}

export interface WaliAsrama extends PhotoFraming {
  id: string;
  nipId: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  gedungAsrama: string;
  jenisAsrama: 'Putra' | 'Putri';
  noHp: string;
  email: string;
}

export interface Tendik extends PhotoFraming {
  id: string;
  nipId: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  jabatan: string;
  unitKerja: string;
  noHp: string;
  email: string;
}

export interface Kelas {
  id: string;
  namaKelas: string;
  jenjang: Jenjang;
  tingkat: number; // 1-6 SRD, 7-9 SRMP, 10-12 SRMA
  ruang: string;
  waliKelasId: string;
}

export interface MataPelajaran {
  id: string;
  kodeMapel: string;
  namaMapel: string;
  jenjang: Jenjang;
  tingkat: number;
  jumlahJP: number;
  kelompok: 'Wajib' | 'Pilihan' | 'Keasramaan';
}

export interface JadwalPelajaran {
  id: string;
  hari: Hari;
  jamKe: string;
  waktuMulai: string;
  waktuSelesai: string;
  kelasId: string;
  mapelId: string;
  guruId: string;
  ruang: string;
}

export interface PresensiQR {
  id: string;
  tanggal: string;
  jadwalId: string;
  siswaId: string;
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';
  waktuScan: string;
  scannedByUserId: string;
  scannedByNama: string;
}

export interface SesiScanJadwal {
  id: string;
  tanggal: string;
  jadwalId: string;
  sudahScan: boolean;
  waktuScanPertama: string;
  guruUserId: string;
  guruNama: string;
  totalSiswaScan: number;
}

export interface StatusAsrama {
  id: string;
  siswaId: string;
  tanggal: string;
  status: StatusAsramaType;
  tanggalMulai?: string;
  tanggalSelesai?: string;
  catatan?: string;
  tindakLanjutWali?: string;
  suratDocumentId?: string;
  suratNamaFile?: string;
  sudahKembali: boolean;
  tanggalKembaliAktual?: string;
  updatedByUserId: string;
  updatedByNama: string;
  updatedAt: string;
}

export interface DataHaid {
  id: string;
  siswaId: string;
  tanggalMulai: string;
  tanggalSelesai?: string;
  status: 'Sedang Haid' | 'Selesai';
  catatan?: string;
  updatedByUserId: string;
  updatedByNama: string;
  updatedAt: string;
}

export interface AppSettings {
  schoolName: string;
  loginSchoolName: string;
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  appsScriptWebhookUrl: string;
  lastSyncedAt?: string;
}

export interface BootstrapPayload {
  user: SessionUser;
  settings: AppSettings;
  siswa: Siswa[];
  guru: Guru[];
  waliAsuh: WaliAsuh[];
  waliAsrama: WaliAsrama[];
  tendik: Tendik[];
  kelas: Kelas[];
  mapel: MataPelajaran[];
  jadwal: JadwalPelajaran[];
  presensiQR: PresensiQR[];
  sesiScan: SesiScanJadwal[];
  statusAsrama: StatusAsrama[];
  dataHaid: DataHaid[];
  akun: AkunPengguna[];
}

export const TINGKAT_BY_JENJANG: Record<Jenjang, number[]> = {
  SRD: [1, 2, 3, 4, 5, 6],
  SRMP: [7, 8, 9],
  SRMA: [10, 11, 12],
};

export const JENJANG_LABEL: Record<Jenjang, string> = {
  SRD: 'SRD (Dasar)',
  SRMP: 'SRMP (Menengah Pertama)',
  SRMA: 'SRMA (Menengah Atas)',
};

export const HARI_LIST: Hari[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const TUGAS_TAMBAHAN_OPTIONS = [
  'Tidak Ada',
  'Kepala Sekolah',
  'Wakil Kepala Sekolah',
  'Kepala Laboratorium',
  'Kepala Perpustakaan',
  'Kepala Bengkel / Unit Produksi',
  'Pembina OSIS / Ekstrakurikuler',
  'Koordinator P5 / Proyek',
  'Koordinator Bimbingan Konseling',
  'Lainnya',
] as const;

export const JENJANG_WAKASEK_OPTIONS: Jenjang[] = ['SRD', 'SRMP', 'SRMA'];

export const WAKASEK_BIDANG_OPTIONS = [
  'Kurikulum',
  'Kesiswaan',
  'Hubungan Masyarakat',
  'Sarana dan Prasarana',
] as const;

export const LAB_JENIS_OPTIONS = [
  'IPA',
  'Fisika',
  'Biologi',
  'Kimia',
  'Komputer',
  'Bahasa',
] as const;

export function parseWakasekDetail(
  detail?: string,
  fallbackJenjang?: string
): { bidang: string; jenjang: Jenjang } {
  const raw = (detail || '').trim();
  const parts = raw.split(/\s*-\s*/);
  let bidang = raw;
  let jenjang: Jenjang =
    fallbackJenjang === 'SRD' || fallbackJenjang === 'SRMP' || fallbackJenjang === 'SRMA'
      ? fallbackJenjang
      : 'SRMP';
  if (parts.length >= 2) {
    const maybeJenjang = parts[parts.length - 1].toUpperCase();
    if (maybeJenjang === 'SRD' || maybeJenjang === 'SRMP' || maybeJenjang === 'SRMA') {
      jenjang = maybeJenjang;
      bidang = parts.slice(0, -1).join(' - ').trim();
    }
  }
  if (!(WAKASEK_BIDANG_OPTIONS as readonly string[]).includes(bidang)) {
    bidang = 'Kurikulum';
  }
  return { bidang, jenjang };
}

export function formatTugasTambahan(
  guru: Pick<Guru, 'tugasTambahan' | 'tugasTambahanDetail'> & { jenjang?: string }
): string {
  const tugas = (guru.tugasTambahan || '').trim();
  const detail = (guru.tugasTambahanDetail || '').trim();
  if (!tugas || tugas === 'Tidak Ada') return '';
  if (tugas === 'Wakil Kepala Sekolah') {
    if (!detail) return tugas;
    const parsed = parseWakasekDetail(detail, guru.jenjang);
    const hasExplicitJenjang = /\s*-\s*(SRD|SRMP|SRMA)\s*$/i.test(detail);
    return hasExplicitJenjang
      ? `Wakil Kepala Sekolah Bidang ${parsed.bidang} (${parsed.jenjang})`
      : `Wakil Kepala Sekolah Bidang ${parsed.bidang}`;
  }
  if (tugas === 'Kepala Laboratorium') {
    return detail ? `Kepala Laboratorium ${detail}` : tugas;
  }
  if (tugas === 'Lainnya') {
    return detail || 'Tugas Tambahan Lainnya';
  }
  return detail ? `${tugas} (${detail})` : tugas;
}

export function suggestUsernameFromStaff(nama: string, fallbackId?: string): string {
  const cleaned = nama
    .toLowerCase()
    .replace(/\b(dr|drs|dra|h|hj|ir|ns|ustadz|ustadzah|bapak|ibu|s\.pd\.i?|m\.pd|s\.si|s\.kom|s\.kep|a\.md|s\.ag|s\.e|m\.si)\b\.?/gi, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const candidate =
    cleaned.length >= 2
      ? `${cleaned[0]}.${cleaned[1]}`
      : cleaned[0] || String(fallbackId || 'pengguna').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return candidate.slice(0, 24);
}

export type PageKey =
  | 'beranda'
  | 'live-sekolah'
  | 'live-presensi'
  | 'live-asrama'
  | 'pengingat'
  | 'presensi-qr'
  | 'siswa'
  | 'guru'
  | 'wali-asuh'
  | 'wali-asrama'
  | 'tendik'
  | 'kelas'
  | 'mapel-jadwal'
  | 'akun-sheets';

export const ROLE_ALLOWED_PAGES: Record<UserRole, PageKey[]> = {
  Admin: [
    'beranda',
    'live-sekolah',
    'live-presensi',
    'live-asrama',
    'pengingat',
    'presensi-qr',
    'siswa',
    'guru',
    'wali-asuh',
    'wali-asrama',
    'tendik',
    'kelas',
    'mapel-jadwal',
    'akun-sheets',
  ],
  Guru: [
    'beranda',
    'presensi-qr',
    'live-sekolah',
    'live-presensi',
    'siswa',
    'kelas',
    'mapel-jadwal',
  ],
  'Wali Asuh': [
    'beranda',
    'live-asrama',
    'pengingat',
    'live-sekolah',
    'siswa',
    'wali-asuh',
  ],
  'Wali Asrama': [
    'beranda',
    'live-asrama',
    'pengingat',
    'live-sekolah',
    'siswa',
    'wali-asrama',
  ],
  Tendik: [
    'beranda',
    'live-sekolah',
    'live-presensi',
    'live-asrama',
    'pengingat',
    'siswa',
    'guru',
    'wali-asuh',
    'wali-asrama',
    'tendik',
    'kelas',
    'mapel-jadwal',
  ],
};
