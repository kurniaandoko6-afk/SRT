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
