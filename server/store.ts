import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AkunPengguna,
  AppSettings,
  DataHaid,
  Guru,
  Hari,
  JadwalPelajaran,
  Kelas,
  MataPelajaran,
  PresensiQR,
  SesiScanJadwal,
  Siswa,
  StatusAsrama,
  Tendik,
  WaliAsrama,
  WaliAsuh,
} from '../src/types';

export interface StoredDocument {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  diskName: string;
}

export interface DatabaseSchema {
  settings: AppSettings;
  akun: AkunPengguna[];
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
  documents: StoredDocument[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'srt_dihatiku_db.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(String(input), 'utf8').digest('hex');
}

export function timingSafeHashEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a.toLowerCase(), 'utf8');
  const bufB = Buffer.from(b.toLowerCase(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getCurrentHari(): Hari {
  const day = new Date().getDay();
  const map: Record<number, Hari> = {
    0: 'Senin',
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
  };
  return map[day] || 'Senin';
}

function buildSeedDatabase(): DatabaseSchema {
  const today = getTodayISO();
  const currentHari = getCurrentHari();
  const twoDaysAgo = addDaysISO(-2);
  const yesterday = addDaysISO(-1);
  const tomorrow = addDaysISO(1);
  const inThreeDays = addDaysISO(3);
  const fourDaysAgo = addDaysISO(-4);

  const guru: Guru[] = [
    {
      id: 'gr-1',
      nip: '198604122011011004',
      nama: 'Teuku Zulfikar, S.Pd.',
      jenisKelamin: 'L',
      jenjang: 'SRMA',
      mapelUtama: 'Matematika',
      noHp: '081269001122',
      email: 'zulfikar@srt2lsm.sch.id',
      alamat: 'Jl. Merdeka Barat No. 14, Lhokseumawe',
      photoUrl: '/src/assets/images/avatar_guru_pria_1798686453930.jpg',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'gr-2',
      nip: '198908212014022003',
      nama: 'Cut Marlina, S.Pd., M.Pd.',
      jenisKelamin: 'P',
      jenjang: 'SRMP',
      mapelUtama: 'Bahasa Indonesia',
      noHp: '081370112233',
      email: 'marlina@srt2lsm.sch.id',
      alamat: 'Jl. Darussalam No. 8, Banda Sakti',
      photoUrl: '/src/assets/images/avatar_guru_wanita_1798686455976.jpg',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'gr-3',
      nip: '199103052019031008',
      nama: 'Fakhrurrazi, S.Si.',
      jenisKelamin: 'L',
      jenjang: 'SRMA',
      mapelUtama: 'Fisika & IPA',
      noHp: '085260223344',
      email: 'fakhrurrazi@srt2lsm.sch.id',
      alamat: 'Kp. Jawa Lama, Lhokseumawe',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'gr-4',
      nip: '199211172020122011',
      nama: 'Rahmawati, S.Pd.I.',
      jenisKelamin: 'P',
      jenjang: 'SRD',
      mapelUtama: 'Pendidikan Agama & Guru Kelas',
      noHp: '082165334455',
      email: 'rahmawati@srt2lsm.sch.id',
      alamat: 'Desa Uteun Kot, Muara Dua',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'gr-5',
      nip: '198807192015041002',
      nama: 'Hendra Saputra, S.Pd.',
      jenisKelamin: 'L',
      jenjang: 'SRMP',
      mapelUtama: 'Bahasa Inggris',
      noHp: '085373445566',
      email: 'hendra@srt2lsm.sch.id',
      alamat: 'Cunda, Muara Dua, Lhokseumawe',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'gr-6',
      nip: '199402102022032009',
      nama: 'Nurul Hikmah, S.Pd.',
      jenisKelamin: 'P',
      jenjang: 'SRD',
      mapelUtama: 'Matematika & Tematik Dasar',
      noHp: '081260556677',
      email: 'nurul@srt2lsm.sch.id',
      alamat: 'Batuphat Timur, Muara Satu',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
  ];

  const waliAsuh: WaliAsuh[] = [
    {
      id: 'wa-1',
      nipId: 'WA-001',
      nama: 'Ustadz Muhammad Nasir',
      jenisKelamin: 'L',
      jenjangBinaan: 'SRMP',
      kelompokAsuh: 'Kelompok Al-Fatih Putra',
      noHp: '081269110011',
      email: 'nasir.wa@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'wa-2',
      nipId: 'WA-002',
      nama: 'Ustadzah Dewi Sartika',
      jenisKelamin: 'P',
      jenjangBinaan: 'SRMA',
      kelompokAsuh: 'Kelompok Khadijah Putri',
      noHp: '081370220022',
      email: 'dewi.wa@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'wa-3',
      nipId: 'WA-003',
      nama: 'Ibu Salma Yanti',
      jenisKelamin: 'P',
      jenjangBinaan: 'SRD',
      kelompokAsuh: 'Kelompok Tunas Harapan',
      noHp: '082274330033',
      email: 'salma.wa@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
  ];

  const waliAsrama: WaliAsrama[] = [
    {
      id: 'wm-1',
      nipId: 'WM-001',
      nama: 'Bapak Armansyah',
      jenisKelamin: 'L',
      gedungAsrama: 'Gedung Sultan Malikussaleh (A)',
      jenisAsrama: 'Putra',
      noHp: '085260440044',
      email: 'armansyah.wm@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'wm-2',
      nipId: 'WM-002',
      nama: 'Bapak Rizwan Efendi',
      jenisKelamin: 'L',
      gedungAsrama: 'Gedung Sultan Malikussaleh (B)',
      jenisAsrama: 'Putra',
      noHp: '085371550055',
      email: 'rizwan.wm@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'wm-3',
      nipId: 'WM-003',
      nama: 'Ibu Cut Ainal Mardiah',
      jenisKelamin: 'P',
      gedungAsrama: 'Gedung Cut Meutia (A)',
      jenisAsrama: 'Putri',
      noHp: '081269660066',
      email: 'ainal.wm@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'wm-4',
      nipId: 'WM-004',
      nama: 'Ibu Linda Kusuma',
      jenisKelamin: 'P',
      gedungAsrama: 'Gedung Cut Meutia (B)',
      jenisAsrama: 'Putri',
      noHp: '081360770077',
      email: 'linda.wm@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
  ];

  const tendik: Tendik[] = [
    {
      id: 'td-1',
      nipId: 'TD-001',
      nama: 'Rudi Hartono, A.Md.',
      jenisKelamin: 'L',
      jabatan: 'Kepala Tata Usaha',
      unitKerja: 'Administrasi & Dapodik',
      noHp: '081264880088',
      email: 'rudi.tu@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'td-2',
      nipId: 'TD-002',
      nama: 'Ns. Fitriani, S.Kep.',
      jenisKelamin: 'P',
      jabatan: 'Petugas Kesehatan / UKS',
      unitKerja: 'Klinik Asrama & Sekolah',
      noHp: '085277990099',
      email: 'fitri.uks@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
    {
      id: 'td-3',
      nipId: 'TD-003',
      nama: 'Sulaiman Ali',
      jenisKelamin: 'L',
      jabatan: 'Koordinator Keamanan & Logistik',
      unitKerja: 'Keamanan Terpadu',
      noHp: '082166112200',
      email: 'sulaiman@srt2lsm.sch.id',
      photoUrl: '',
      photoZoom: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
    },
  ];

  const kelas: Kelas[] = [
    { id: 'kl-srd4', namaKelas: 'SRD 4A', jenjang: 'SRD', tingkat: 4, ruang: 'R.101', waliKelasId: 'gr-4' },
    { id: 'kl-srd6', namaKelas: 'SRD 6A', jenjang: 'SRD', tingkat: 6, ruang: 'R.103', waliKelasId: 'gr-6' },
    { id: 'kl-srmp7', namaKelas: 'SRMP 7A', jenjang: 'SRMP', tingkat: 7, ruang: 'R.201', waliKelasId: 'gr-2' },
    { id: 'kl-srmp8', namaKelas: 'SRMP 8A', jenjang: 'SRMP', tingkat: 8, ruang: 'R.202', waliKelasId: 'gr-5' },
    { id: 'kl-srma10', namaKelas: 'SRMA 10A', jenjang: 'SRMA', tingkat: 10, ruang: 'R.301', waliKelasId: 'gr-1' },
    { id: 'kl-srma11', namaKelas: 'SRMA 11 IPA', jenjang: 'SRMA', tingkat: 11, ruang: 'R.302', waliKelasId: 'gr-3' },
  ];

  const siswa: Siswa[] = [
    {
      id: 'sw-1',
      nis: '2026001',
      nisn: '0151234001',
      nama: 'Aulia Ramadhan',
      jenisKelamin: 'L',
      jenjang: 'SRD',
      kelasId: 'kl-srd4',
      noHp: '081260100001',
      noHpOrtu: '081269100001',
      namaOrtu: 'Bapak Syahrul',
      alamat: 'Blang Pulo, Muara Satu',
      kamarAsrama: 'Putra A-101',
      waliAsuhIds: ['wa-1', 'wa-3'],
      waliAsramaIds: ['wm-1', 'wm-2'],
      qrCode: 'SRT2-SW-001',
    },
    {
      id: 'sw-2',
      nis: '2026002',
      nisn: '0151234002',
      nama: 'Cut Nabila Safira',
      jenisKelamin: 'P',
      jenjang: 'SRD',
      kelasId: 'kl-srd4',
      noHp: '081260100002',
      noHpOrtu: '081370100002',
      namaOrtu: 'Ibu Maryam',
      alamat: 'Meunasah Mesjid, Muara Dua',
      kamarAsrama: 'Putri A-102',
      waliAsuhIds: ['wa-3'],
      waliAsramaIds: ['wm-3', 'wm-4'],
      qrCode: 'SRT2-SW-002',
    },
    {
      id: 'sw-3',
      nis: '2026003',
      nisn: '0131234003',
      nama: 'M. Farhan Pratama',
      jenisKelamin: 'L',
      jenjang: 'SRD',
      kelasId: 'kl-srd6',
      noHp: '081260100003',
      noHpOrtu: '085260100003',
      namaOrtu: 'Bapak Iskandar',
      alamat: 'Tumpok Teungoh, Banda Sakti',
      kamarAsrama: 'Putra A-103',
      waliAsuhIds: ['wa-1', 'wa-3'],
      waliAsramaIds: ['wm-1'],
      qrCode: 'SRT2-SW-003',
    },
    {
      id: 'sw-4',
      nis: '2026004',
      nisn: '0121234004',
      nama: 'Teuku Muhammad Rizki',
      jenisKelamin: 'L',
      jenjang: 'SRMP',
      kelasId: 'kl-srmp7',
      noHp: '081260100004',
      noHpOrtu: '082274100004',
      namaOrtu: 'Teuku Abdullah',
      alamat: 'Lancok, Syamtalira Bayu',
      kamarAsrama: 'Putra B-201',
      waliAsuhIds: ['wa-1', 'wa-2'],
      waliAsramaIds: ['wm-1', 'wm-2'],
      qrCode: 'SRT2-SW-004',
    },
    {
      id: 'sw-5',
      nis: '2026005',
      nisn: '0121234005',
      nama: 'Siti Aisyah Putri',
      jenisKelamin: 'P',
      jenjang: 'SRMP',
      kelasId: 'kl-srmp7',
      noHp: '081260100005',
      noHpOrtu: '081269100005',
      namaOrtu: 'Ibu Nurhayati',
      alamat: 'Kuta Blang, Banda Sakti',
      kamarAsrama: 'Putri A-204',
      waliAsuhIds: ['wa-2', 'wa-3'],
      waliAsramaIds: ['wm-3', 'wm-4'],
      qrCode: 'SRT2-SW-005',
    },
    {
      id: 'sw-6',
      nis: '2026006',
      nisn: '0111234006',
      nama: 'Zaki Mubarak',
      jenisKelamin: 'L',
      jenjang: 'SRMP',
      kelasId: 'kl-srmp8',
      noHp: '081260100006',
      noHpOrtu: '085371100006',
      namaOrtu: 'Bapak Hasanuddin',
      alamat: 'Ujung Blang, Banda Sakti',
      kamarAsrama: 'Putra B-205',
      waliAsuhIds: ['wa-1'],
      waliAsramaIds: ['wm-2'],
      qrCode: 'SRT2-SW-006',
    },
    {
      id: 'sw-7',
      nis: '2026007',
      nisn: '0111234007',
      nama: 'Intan Permata Sari',
      jenisKelamin: 'P',
      jenjang: 'SRMP',
      kelasId: 'kl-srmp8',
      noHp: '081260100007',
      noHpOrtu: '081360100007',
      namaOrtu: 'Ibu Halimah',
      alamat: 'Panggoi, Muara Dua',
      kamarAsrama: 'Putri B-206',
      waliAsuhIds: ['wa-2'],
      waliAsramaIds: ['wm-3', 'wm-4'],
      qrCode: 'SRT2-SW-007',
    },
    {
      id: 'sw-8',
      nis: '2026008',
      nisn: '0091234008',
      nama: 'Rayhan Al-Fathir',
      jenisKelamin: 'L',
      jenjang: 'SRMA',
      kelasId: 'kl-srma10',
      noHp: '081260100008',
      noHpOrtu: '081264100008',
      namaOrtu: 'Bapak Mustafa Kamal',
      alamat: 'Keude Aceh, Banda Sakti',
      kamarAsrama: 'Putra B-301',
      waliAsuhIds: ['wa-1', 'wa-2'],
      waliAsramaIds: ['wm-1', 'wm-2'],
      qrCode: 'SRT2-SW-008',
    },
    {
      id: 'sw-9',
      nis: '2026009',
      nisn: '0091234009',
      nama: 'Nadia Safitri',
      jenisKelamin: 'P',
      jenjang: 'SRMA',
      kelasId: 'kl-srma10',
      noHp: '081260100009',
      noHpOrtu: '085277100009',
      namaOrtu: 'Ibu Zainab',
      alamat: 'Blang Mangat, Lhokseumawe',
      kamarAsrama: 'Putri B-302',
      waliAsuhIds: ['wa-2', 'wa-3'],
      waliAsramaIds: ['wm-3', 'wm-4'],
      qrCode: 'SRT2-SW-009',
    },
    {
      id: 'sw-10',
      nis: '2026010',
      nisn: '0081234010',
      nama: 'Fauzan Hakim',
      jenisKelamin: 'L',
      jenjang: 'SRMA',
      kelasId: 'kl-srma11',
      noHp: '081260100010',
      noHpOrtu: '082166100010',
      namaOrtu: 'Bapak Lukman',
      alamat: 'Paloh, Muara Satu',
      kamarAsrama: 'Putra B-304',
      waliAsuhIds: ['wa-1'],
      waliAsramaIds: ['wm-1', 'wm-2'],
      qrCode: 'SRT2-SW-010',
    },
    {
      id: 'sw-11',
      nis: '2026011',
      nisn: '0081234011',
      nama: 'Cut Syifa Maulida',
      jenisKelamin: 'P',
      jenjang: 'SRMA',
      kelasId: 'kl-srma11',
      noHp: '081260100011',
      noHpOrtu: '081269100011',
      namaOrtu: 'Teuku Darmawan',
      alamat: 'Mon Geudong, Banda Sakti',
      kamarAsrama: 'Putri B-305',
      waliAsuhIds: ['wa-2'],
      waliAsramaIds: ['wm-3'],
      qrCode: 'SRT2-SW-011',
    },
    {
      id: 'sw-12',
      nis: '2026012',
      nisn: '0131234012',
      nama: 'Zahra Humaira',
      jenisKelamin: 'P',
      jenjang: 'SRD',
      kelasId: 'kl-srd6',
      noHp: '081260100012',
      noHpOrtu: '081370100012',
      namaOrtu: 'Ibu Aminah',
      alamat: 'Mns. Rayeuk, Muara Dua',
      kamarAsrama: 'Putri A-105',
      waliAsuhIds: ['wa-3'],
      waliAsramaIds: ['wm-3', 'wm-4'],
      qrCode: 'SRT2-SW-012',
    },
  ];

  // Mata Pelajaran tailored per jenjang & tingkat with distinct JP
  const mapel: MataPelajaran[] = [
    { id: 'mp-1', kodeMapel: 'SD4-MTK', namaMapel: 'Matematika Dasar', jenjang: 'SRD', tingkat: 4, jumlahJP: 5, kelompok: 'Wajib' },
    { id: 'mp-2', kodeMapel: 'SD4-PAI', namaMapel: 'Pendidikan Agama & Budi Pekerti', jenjang: 'SRD', tingkat: 4, jumlahJP: 4, kelompok: 'Wajib' },
    { id: 'mp-3', kodeMapel: 'SD6-MTK', namaMapel: 'Matematika', jenjang: 'SRD', tingkat: 6, jumlahJP: 6, kelompok: 'Wajib' },
    { id: 'mp-4', kodeMapel: 'SMP7-BIND', namaMapel: 'Bahasa Indonesia', jenjang: 'SRMP', tingkat: 7, jumlahJP: 5, kelompok: 'Wajib' },
    { id: 'mp-5', kodeMapel: 'SMP7-ING', namaMapel: 'Bahasa Inggris', jenjang: 'SRMP', tingkat: 7, jumlahJP: 4, kelompok: 'Wajib' },
    { id: 'mp-6', kodeMapel: 'SMP8-ING', namaMapel: 'Bahasa Inggris', jenjang: 'SRMP', tingkat: 8, jumlahJP: 4, kelompok: 'Wajib' },
    { id: 'mp-7', kodeMapel: 'SMP8-IPA', namaMapel: 'Ilmu Pengetahuan Alam', jenjang: 'SRMP', tingkat: 8, jumlahJP: 5, kelompok: 'Wajib' },
    { id: 'mp-8', kodeMapel: 'SMA10-MTK', namaMapel: 'Matematika', jenjang: 'SRMA', tingkat: 10, jumlahJP: 4, kelompok: 'Wajib' },
    { id: 'mp-9', kodeMapel: 'SMA10-FIS', namaMapel: 'Fisika', jenjang: 'SRMA', tingkat: 10, jumlahJP: 3, kelompok: 'Pilihan' },
    { id: 'mp-10', kodeMapel: 'SMA11-FIS', namaMapel: 'Fisika Lanjutan', jenjang: 'SRMA', tingkat: 11, jumlahJP: 5, kelompok: 'Pilihan' },
    { id: 'mp-11', kodeMapel: 'SMA11-MTK', namaMapel: 'Matematika Tingkat Lanjut', jenjang: 'SRMA', tingkat: 11, jumlahJP: 4, kelompok: 'Wajib' },
  ];

  // Schedules for TODAY so Laporan Live Presensi is immediately populated!
  const jadwal: JadwalPelajaran[] = [
    { id: 'jd-1', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '08:50', kelasId: 'kl-srd4', mapelId: 'mp-2', guruId: 'gr-4', ruang: 'R.101' },
    { id: 'jd-2', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '08:50', kelasId: 'kl-srd6', mapelId: 'mp-3', guruId: 'gr-6', ruang: 'R.103' },
    { id: 'jd-3', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '08:50', kelasId: 'kl-srmp7', mapelId: 'mp-4', guruId: 'gr-2', ruang: 'R.201' },
    { id: 'jd-4', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '08:50', kelasId: 'kl-srma10', mapelId: 'mp-8', guruId: 'gr-1', ruang: 'R.301' },
    { id: 'jd-5', hari: currentHari, jamKe: '3-4', waktuMulai: '09:05', waktuSelesai: '10:25', kelasId: 'kl-srmp8', mapelId: 'mp-6', guruId: 'gr-5', ruang: 'R.202' },
    { id: 'jd-6', hari: currentHari, jamKe: '3-4', waktuMulai: '09:05', waktuSelesai: '10:25', kelasId: 'kl-srma11', mapelId: 'mp-10', guruId: 'gr-3', ruang: 'Lab Fisika' },
    { id: 'jd-7', hari: currentHari, jamKe: '5-6', waktuMulai: '10:40', waktuSelesai: '12:00', kelasId: 'kl-srmp7', mapelId: 'mp-5', guruId: 'gr-5', ruang: 'R.201' },
    { id: 'jd-8', hari: currentHari, jamKe: '5-6', waktuMulai: '10:40', waktuSelesai: '12:00', kelasId: 'kl-srma10', mapelId: 'mp-9', guruId: 'gr-3', ruang: 'R.301' },
  ];

  // Some sessions already scanned, others NOT yet scanned!
  const presensiQR: PresensiQR[] = [
    { id: 'pr-1', tanggal: today, jadwalId: 'jd-1', siswaId: 'sw-1', status: 'Hadir', waktuScan: '07:34:12', scannedByUserId: 'seed', scannedByNama: 'Rahmawati, S.Pd.I.' },
    { id: 'pr-2', tanggal: today, jadwalId: 'jd-1', siswaId: 'sw-2', status: 'Hadir', waktuScan: '07:34:45', scannedByUserId: 'seed', scannedByNama: 'Rahmawati, S.Pd.I.' },
    { id: 'pr-3', tanggal: today, jadwalId: 'jd-3', siswaId: 'sw-4', status: 'Hadir', waktuScan: '07:36:08', scannedByUserId: 'seed', scannedByNama: 'Cut Marlina, S.Pd., M.Pd.' },
    { id: 'pr-4', tanggal: today, jadwalId: 'jd-3', siswaId: 'sw-5', status: 'Hadir', waktuScan: '07:36:22', scannedByUserId: 'seed', scannedByNama: 'Cut Marlina, S.Pd., M.Pd.' },
    { id: 'pr-5', tanggal: today, jadwalId: 'jd-4', siswaId: 'sw-8', status: 'Hadir', waktuScan: '07:35:03', scannedByUserId: 'seed', scannedByNama: 'Teuku Zulfikar, S.Pd.' },
    { id: 'pr-6', tanggal: today, jadwalId: 'jd-4', siswaId: 'sw-9', status: 'Hadir', waktuScan: '07:35:40', scannedByUserId: 'seed', scannedByNama: 'Teuku Zulfikar, S.Pd.' },
  ];

  const sesiScan: SesiScanJadwal[] = [
    { id: 'sc-1', tanggal: today, jadwalId: 'jd-1', sudahScan: true, waktuScanPertama: '07:34:12', guruUserId: 'seed', guruNama: 'Rahmawati, S.Pd.I.', totalSiswaScan: 2 },
    { id: 'sc-2', tanggal: today, jadwalId: 'jd-3', sudahScan: true, waktuScanPertama: '07:36:08', guruUserId: 'seed', guruNama: 'Cut Marlina, S.Pd., M.Pd.', totalSiswaScan: 2 },
    { id: 'sc-3', tanggal: today, jadwalId: 'jd-4', sudahScan: true, waktuScanPertama: '07:35:03', guruUserId: 'seed', guruNama: 'Teuku Zulfikar, S.Pd.', totalSiswaScan: 2 },
  ];

  const statusAsrama: StatusAsrama[] = [
    {
      id: 'sa-1',
      siswaId: 'sw-6',
      tanggal: fourDaysAgo,
      status: 'Pulang',
      tanggalMulai: fourDaysAgo,
      tanggalSelesai: yesterday,
      catatan: 'Izin acara keluarga di Banda Aceh.',
      suratNamaFile: 'Surat_Izin_Pulang_Zaki.pdf',
      sudahKembali: false,
      updatedByUserId: 'seed',
      updatedByNama: 'Bapak Rizwan Efendi',
      updatedAt: `${fourDaysAgo}T09:15:00.000Z`,
    },
    {
      id: 'sa-2',
      siswaId: 'sw-10',
      tanggal: twoDaysAgo,
      status: 'Sakit (Pulang ke Rumah)',
      tanggalMulai: twoDaysAgo,
      tanggalSelesai: today,
      catatan: 'Kontrol rawat jalan pasca demam berdarah ringan di RSUD.',
      suratNamaFile: 'Surat_Kontrol_Dokter_Fauzan.pdf',
      sudahKembali: false,
      updatedByUserId: 'seed',
      updatedByNama: 'Bapak Armansyah',
      updatedAt: `${twoDaysAgo}T13:40:00.000Z`,
    },
    {
      id: 'sa-3',
      siswaId: 'sw-7',
      tanggal: today,
      status: 'Sakit di Asrama',
      catatan: 'Suhu tubuh 37.9°C, keluhan pusing dan flu ringan.',
      tindakLanjutWali: 'Sudah diperiksa petugas UKS, diberikan paracetamol & vitamin C, kompres hangat, dan dipantau setiap 3 jam di kamar istirahat Putri B.',
      sudahKembali: false,
      updatedByUserId: 'seed',
      updatedByNama: 'Ibu Cut Ainal Mardiah',
      updatedAt: `${today}T06:45:00.000Z`,
    },
    {
      id: 'sa-4',
      siswaId: 'sw-3',
      tanggal: yesterday,
      status: 'Sakit (Pulang ke Rumah)',
      tanggalMulai: yesterday,
      tanggalSelesai: inThreeDays,
      catatan: 'Pemulihan flu & kontrol dokter spesialis anak.',
      suratNamaFile: 'Surat_Dokter_Farhan.jpg',
      sudahKembali: false,
      updatedByUserId: 'seed',
      updatedByNama: 'Ibu Salma Yanti',
      updatedAt: `${yesterday}T10:10:00.000Z`,
    },
    {
      id: 'sa-5',
      siswaId: 'sw-12',
      tanggal: today,
      status: 'Pulang',
      tanggalMulai: today,
      tanggalSelesai: tomorrow,
      catatan: 'Izin menjenguk nenek di Krueng Geukueh.',
      suratNamaFile: 'Surat_Izin_Zahra.pdf',
      sudahKembali: false,
      updatedByUserId: 'seed',
      updatedByNama: 'Ibu Linda Kusuma',
      updatedAt: `${today}T07:20:00.000Z`,
    },
  ];

  const dataHaid: DataHaid[] = [
    {
      id: 'hd-1',
      siswaId: 'sw-5',
      tanggalMulai: twoDaysAgo,
      status: 'Sedang Haid',
      catatan: 'Hari ke-3, kondisi nyaman dan tetap mengikuti pelajaran.',
      updatedByUserId: 'seed',
      updatedByNama: 'Ibu Cut Ainal Mardiah',
      updatedAt: `${twoDaysAgo}T08:00:00.000Z`,
    },
    {
      id: 'hd-2',
      siswaId: 'sw-9',
      tanggalMulai: yesterday,
      status: 'Sedang Haid',
      catatan: 'Hari ke-2, sedikit nyeri perut, diberi minuman hangat & izin istirahat sebentar.',
      updatedByUserId: 'seed',
      updatedByNama: 'Ustadzah Dewi Sartika',
      updatedAt: `${yesterday}T19:30:00.000Z`,
    },
  ];

  const db: DatabaseSchema = {
    settings: {
      schoolName: 'SRT 2 Kota Lhokseumawe',
      loginSchoolName: 'Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe',
      tahunAjaran: '2026/2027',
      semester: 'Genap',
      appsScriptWebhookUrl: '',
    },
    akun: [],
    siswa,
    guru,
    waliAsuh,
    waliAsrama,
    tendik,
    kelas,
    mapel,
    jadwal,
    presensiQR,
    sesiScan,
    statusAsrama,
    dataHaid,
    documents: [],
  };
  ensurePermanentAdmin(db);
  return db;
}

export const PERMANENT_ADMIN_ID = 'ak-admin-permanent';
export const PERMANENT_ADMIN_USERNAME = 'Kurniaandoko';
export const PERMANENT_ADMIN_HASH =
  '8413fc7c1504eb3f6cdb7a105dd22691538410f8c31fe316f0b00cc33832a8de';

function getPermanentAdminHash(): string {
  const envPwd = process.env.ADMIN_PASSWORD;
  if (envPwd && envPwd.length >= 6) {
    return sha256Hex(envPwd);
  }
  return PERMANENT_ADMIN_HASH;
}

export function ensurePermanentAdmin(db: DatabaseSchema): boolean {
  const targetHash = getPermanentAdminHash();
  const idx = db.akun.findIndex(
    (a) => a.id === PERMANENT_ADMIN_ID || a.username.toLowerCase() === PERMANENT_ADMIN_USERNAME.toLowerCase()
  );
  if (idx === -1) {
    db.akun.unshift({
      id: PERMANENT_ADMIN_ID,
      username: PERMANENT_ADMIN_USERNAME,
      passwordHash: targetHash,
      namaLengkap: 'Administrator SRT 2',
      role: 'Admin',
      aktif: true,
      createdAt: new Date().toISOString(),
    });
    return true;
  }
  const cur = db.akun[idx];
  const needsUpdate =
    cur.id !== PERMANENT_ADMIN_ID ||
    cur.username !== PERMANENT_ADMIN_USERNAME ||
    cur.role !== 'Admin' ||
    !cur.aktif ||
    cur.passwordHash !== targetHash;
  if (needsUpdate) {
    db.akun[idx] = {
      ...cur,
      id: PERMANENT_ADMIN_ID,
      username: PERMANENT_ADMIN_USERNAME,
      role: 'Admin',
      aktif: true,
      passwordHash: targetHash,
    };
    return true;
  }
  return false;
}

let cachedDb: DatabaseSchema | null = null;

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      cachedDb = JSON.parse(raw) as DatabaseSchema;
      if (!cachedDb.documents) cachedDb.documents = [];
      if (!Array.isArray(cachedDb.akun)) cachedDb.akun = [];
      if (ensurePermanentAdmin(cachedDb)) {
        saveDb(cachedDb);
      }
      return cachedDb;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  cachedDb = buildSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDirs();
  cachedDb = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}
