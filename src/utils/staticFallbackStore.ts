import type {
  AkunPengguna,
  AppSettings,
  BootstrapPayload,
  DataHaid,
  Guru,
  Hari,
  JadwalPelajaran,
  Kelas,
  MataPelajaran,
  PresensiQR,
  SesiScanJadwal,
  SessionUser,
  Siswa,
  StatusAsrama,
  Tendik,
  UserRole,
  WaliAsrama,
  WaliAsuh,
} from '../types';
import { getTodayISO } from './whatsapp';

export const PERMANENT_ADMIN_ID = 'ak-admin-permanent';
export const PERMANENT_ADMIN_USERNAME = 'Kurniaandoko';
const PERMANENT_ADMIN_HASH =
  '8413fc7c1504eb3f6cdb7a105dd22691538410f8c31fe316f0b00cc33832a8de';

const STORAGE_KEY = 'srt_dihatiku_local_db_v1';

interface StoredDoc {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
}

interface StaticDb {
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
  documents: StoredDoc[];
}

// Active session stays strictly in JS memory
let staticSession: SessionUser | null = null;

export function clearStaticSession() {
  staticSession = null;
}

async function sha256HexWeb(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(String(input));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function safeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

function getCurrentHari(): Hari {
  const map: Record<number, Hari> = {
    0: 'Senin',
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
  };
  return map[new Date().getDay()] || 'Senin';
}

function ensurePermanentAdmin(db: StaticDb) {
  const idx = db.akun.findIndex(
    (a) =>
      a.id === PERMANENT_ADMIN_ID ||
      a.username.toLowerCase() === PERMANENT_ADMIN_USERNAME.toLowerCase()
  );
  if (idx === -1) {
    db.akun.unshift({
      id: PERMANENT_ADMIN_ID,
      username: PERMANENT_ADMIN_USERNAME,
      passwordHash: PERMANENT_ADMIN_HASH,
      namaLengkap: 'Administrator SRT 2',
      role: 'Admin',
      aktif: true,
      createdAt: new Date().toISOString(),
    });
  } else {
    db.akun[idx] = {
      ...db.akun[idx],
      id: PERMANENT_ADMIN_ID,
      username: PERMANENT_ADMIN_USERNAME,
      role: 'Admin',
      aktif: true,
      passwordHash: PERMANENT_ADMIN_HASH,
    };
  }
}

function buildInitialStaticDb(): StaticDb {
  const today = getTodayISO();
  const hari = getCurrentHari();
  const db: StaticDb = {
    settings: {
      schoolName: 'SRT 2 Kota Lhokseumawe',
      loginSchoolName: 'Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe',
      tahunAjaran: '2026/2027',
      semester: 'Genap',
      appsScriptWebhookUrl: '',
    },
    akun: [],
    guru: [
      { id: 'gr-1', nip: '198604122011011004', nama: 'Teuku Zulfikar, S.Pd.', jenisKelamin: 'L', jenjang: 'SRMA', mapelUtama: 'Matematika', noHp: '081269001122', email: 'zulfikar@srt2lsm.sch.id', alamat: 'Jl. Merdeka Barat, Lhokseumawe', photoUrl: '/src/assets/images/avatar_guru_pria_1798686453930.jpg', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'gr-2', nip: '198908212014022003', nama: 'Cut Marlina, S.Pd., M.Pd.', jenisKelamin: 'P', jenjang: 'SRMP', mapelUtama: 'Bahasa Indonesia', noHp: '081370112233', email: 'marlina@srt2lsm.sch.id', alamat: 'Jl. Darussalam, Banda Sakti', photoUrl: '/src/assets/images/avatar_guru_wanita_1798686455976.jpg', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'gr-3', nip: '199211172020122011', nama: 'Rahmawati, S.Pd.I.', jenisKelamin: 'P', jenjang: 'SRD', mapelUtama: 'Pendidikan Agama & Tematik', noHp: '082165334455', email: 'rahmawati@srt2lsm.sch.id', alamat: 'Uteun Kot, Muara Dua', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ],
    waliAsuh: [
      { id: 'wa-1', nipId: 'WA-001', nama: 'Ustadz Muhammad Nasir', jenisKelamin: 'L', jenjangBinaan: 'SRMP', kelompokAsuh: 'Kelompok Al-Fatih Putra', noHp: '081269110011', email: 'nasir@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wa-2', nipId: 'WA-002', nama: 'Ustadzah Dewi Sartika', jenisKelamin: 'P', jenjangBinaan: 'SRMA', kelompokAsuh: 'Kelompok Khadijah Putri', noHp: '081370220022', email: 'dewi@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wa-3', nipId: 'WA-003', nama: 'Ibu Salma Yanti', jenisKelamin: 'P', jenjangBinaan: 'SRD', kelompokAsuh: 'Kelompok Tunas Harapan', noHp: '082274330033', email: 'salma@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ],
    waliAsrama: [
      { id: 'wm-1', nipId: 'WM-001', nama: 'Bapak Armansyah', jenisKelamin: 'L', gedungAsrama: 'Gedung Sultan Malikussaleh (A)', jenisAsrama: 'Putra', noHp: '085260440044', email: 'armansyah@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wm-2', nipId: 'WM-002', nama: 'Bapak Rizwan Efendi', jenisKelamin: 'L', gedungAsrama: 'Gedung Sultan Malikussaleh (B)', jenisAsrama: 'Putra', noHp: '085371550055', email: 'rizwan@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wm-3', nipId: 'WM-003', nama: 'Ibu Cut Ainal Mardiah', jenisKelamin: 'P', gedungAsrama: 'Gedung Cut Meutia (A)', jenisAsrama: 'Putri', noHp: '081269660066', email: 'ainal@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ],
    tendik: [
      { id: 'td-1', nipId: 'TD-001', nama: 'Rudi Hartono, A.Md.', jenisKelamin: 'L', jabatan: 'Kepala Tata Usaha', unitKerja: 'Administrasi', noHp: '081264880088', email: 'rudi@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'td-2', nipId: 'TD-002', nama: 'Ns. Fitriani, S.Kep.', jenisKelamin: 'P', jabatan: 'Petugas UKS / Kesehatan', unitKerja: 'Klinik Asrama', noHp: '085277990099', email: 'fitri@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ],
    kelas: [
      { id: 'kl-srd4', namaKelas: 'SRD 4A', jenjang: 'SRD', tingkat: 4, ruang: 'R.101', waliKelasId: 'gr-3' },
      { id: 'kl-srmp7', namaKelas: 'SRMP 7A', jenjang: 'SRMP', tingkat: 7, ruang: 'R.201', waliKelasId: 'gr-2' },
      { id: 'kl-srma10', namaKelas: 'SRMA 10A', jenjang: 'SRMA', tingkat: 10, ruang: 'R.301', waliKelasId: 'gr-1' },
    ],
    mapel: [
      { id: 'mp-1', kodeMapel: 'TEM-4', namaMapel: 'Tematik & Literasi', jenjang: 'SRD', tingkat: 4, jumlahJP: 6, kelompok: 'Wajib' },
      { id: 'mp-2', kodeMapel: 'BIN-7', namaMapel: 'Bahasa Indonesia', jenjang: 'SRMP', tingkat: 7, jumlahJP: 5, kelompok: 'Wajib' },
      { id: 'mp-3', kodeMapel: 'MTK-10', namaMapel: 'Matematika', jenjang: 'SRMA', tingkat: 10, jumlahJP: 4, kelompok: 'Wajib' },
    ],
    jadwal: [
      { id: 'jd-1', hari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '09:00', kelasId: 'kl-srd4', mapelId: 'mp-1', guruId: 'gr-3', ruang: 'R.101' },
      { id: 'jd-2', hari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '09:00', kelasId: 'kl-srmp7', mapelId: 'mp-2', guruId: 'gr-2', ruang: 'R.201' },
      { id: 'jd-3', hari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '09:00', kelasId: 'kl-srma10', mapelId: 'mp-3', guruId: 'gr-1', ruang: 'R.301' },
    ],
    siswa: [
      { id: 'sw-1', nis: 'SRD-2601', nisn: '0154001001', nama: 'Aisyah Humaira', jenisKelamin: 'P', jenjang: 'SRD', kelasId: 'kl-srd4', noHp: '081269010101', noHpOrtu: '081269010102', namaOrtu: 'Bapak Syahrul', alamat: 'Muara Dua, Lhokseumawe', kamarAsrama: 'Cut Meutia A-01', waliAsuhIds: ['wa-3'], waliAsramaIds: ['wm-3'], qrCode: 'SRT2-SRD-2601', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'sw-2', nis: 'SRMP-2601', nisn: '0124002001', nama: 'Muhammad Farhan', jenisKelamin: 'L', jenjang: 'SRMP', kelasId: 'kl-srmp7', noHp: '081370020201', noHpOrtu: '081370020202', namaOrtu: 'Bapak Ismail', alamat: 'Banda Sakti, Lhokseumawe', kamarAsrama: 'Sultan Malikussaleh A-04', waliAsuhIds: ['wa-1'], waliAsramaIds: ['wm-1', 'wm-2'], qrCode: 'SRT2-SRMP-2601', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'sw-3', nis: 'SRMA-2601', nisn: '0094003001', nama: 'Cut Sarah Nadira', jenisKelamin: 'P', jenjang: 'SRMA', kelasId: 'kl-srma10', noHp: '082165030301', noHpOrtu: '082165030302', namaOrtu: 'Ibu Mariani', alamat: 'Blang Mangat, Lhokseumawe', kamarAsrama: 'Cut Meutia A-05', waliAsuhIds: ['wa-2', 'wa-3'], waliAsramaIds: ['wm-3'], qrCode: 'SRT2-SRMA-2601', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ],
    presensiQR: [],
    sesiScan: [],
    statusAsrama: [
      {
        id: 'sa-1',
        siswaId: 'sw-3',
        tanggal: today,
        status: 'Sakit di Asrama',
        catatan: 'Demam ringan, istirahat di UKS.',
        tindakLanjutWali: 'Diberi paracetamol oleh petugas UKS, kompres hangat, dipantau setiap 4 jam.',
        sudahKembali: false,
        updatedByUserId: PERMANENT_ADMIN_ID,
        updatedByNama: 'Administrator SRT 2',
        updatedAt: new Date().toISOString(),
      },
    ],
    dataHaid: [],
    documents: [],
  };
  ensurePermanentAdmin(db);
  return db;
}

function loadStaticDb(): StaticDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StaticDb;
      if (!Array.isArray(parsed.akun)) parsed.akun = [];
      if (!Array.isArray(parsed.documents)) parsed.documents = [];
      ensurePermanentAdmin(parsed);
      return parsed;
    }
  } catch {
    // Fallback to initial seed
  }
  const fresh = buildInitialStaticDb();
  saveStaticDb(fresh);
  return fresh;
}

function saveStaticDb(db: StaticDb) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function buildPayload(db: StaticDb, user: SessionUser): BootstrapPayload {
  return {
    user,
    settings: db.settings,
    siswa: db.siswa,
    guru: db.guru,
    waliAsuh: db.waliAsuh,
    waliAsrama: db.waliAsrama,
    tendik: db.tendik,
    kelas: db.kelas,
    mapel: db.mapel,
    jadwal: db.jadwal,
    presensiQR: db.presensiQR,
    sesiScan: db.sesiScan,
    statusAsrama: db.statusAsrama,
    dataHaid: db.dataHaid,
    akun: user.role === 'Admin' ? db.akun : [],
  };
}

function requireStaticUser(...roles: UserRole[]): SessionUser {
  if (!staticSession) throw new Error('Sesi berakhir. Silakan login kembali.');
  if (roles.length && !roles.includes(staticSession.role)) {
    throw new Error('Akses ditolak untuk peran Anda.');
  }
  return staticSession;
}

const ROUTE_KEY_MAP: Record<string, keyof Pick<StaticDb, 'siswa' | 'guru' | 'waliAsuh' | 'waliAsrama' | 'tendik' | 'kelas' | 'mapel' | 'jadwal'>> = {
  siswa: 'siswa',
  guru: 'guru',
  'wali-asuh': 'waliAsuh',
  'wali-asrama': 'waliAsrama',
  tendik: 'tendik',
  kelas: 'kelas',
  mapel: 'mapel',
  jadwal: 'jadwal',
};

export async function dispatchStaticApi<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body: Record<string, unknown> = options.body
    ? JSON.parse(String(options.body))
    : {};
  const db = loadStaticDb();
  const parts = url.split('?')[0].split('/').filter(Boolean);

  if (url === '/api/auth/status' && method === 'GET') {
    return {
      needsSetup: false,
      loginSchoolName: db.settings.loginSchoolName,
      schoolName: db.settings.schoolName,
    } as unknown as T;
  }

  if (url === '/api/auth/login' && method === 'POST') {
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!username || !password) {
      throw new Error('Username dan password wajib diisi.');
    }
    const account = db.akun.find((a) => a.username.toLowerCase() === username);
    if (!account) {
      throw new Error('Username atau password salah.');
    }
    if (!account.aktif) {
      throw new Error('Akun Anda sedang dinonaktifkan oleh Administrator.');
    }
    const incomingHash = await sha256HexWeb(password);
    if (!account.passwordHash || incomingHash !== account.passwordHash.toLowerCase()) {
      throw new Error('Username atau password salah.');
    }
    const user: SessionUser = {
      id: account.id,
      username: account.username,
      namaLengkap: account.namaLengkap,
      role: account.role,
      refId: account.refId,
    };
    staticSession = user;
    return {
      token: `local-${safeId('tok')}`,
      user,
      data: buildPayload(db, user),
    } as unknown as T;
  }

  if (url === '/api/bootstrap' && method === 'GET') {
    const user = requireStaticUser();
    return buildPayload(db, user) as unknown as T;
  }

  // Master CRUD
  if (parts[0] === 'api' && parts[1] && ROUTE_KEY_MAP[parts[1]]) {
    requireStaticUser('Admin');
    const key = ROUTE_KEY_MAP[parts[1]];
    const list = db[key] as unknown as Array<Record<string, unknown> & { id: string }>;
    if (method === 'POST' && parts.length === 2) {
      const id = safeId(parts[1].slice(0, 2));
      const item = { ...body, id } as Record<string, unknown> & { id: string };
      if (key === 'siswa' && !item.qrCode) {
        item.qrCode = `SRT2-${String(item.nis || id)}`;
      }
      list.push(item);
      saveStaticDb(db);
      return item as unknown as T;
    }
    if (method === 'PUT' && parts.length === 3) {
      const idx = list.findIndex((x) => x.id === parts[2]);
      if (idx === -1) throw new Error('Data tidak ditemukan.');
      list[idx] = { ...list[idx], ...body, id: parts[2] };
      saveStaticDb(db);
      return list[idx] as unknown as T;
    }
    if (method === 'DELETE' && parts.length === 3) {
      db[key] = list.filter((x) => x.id !== parts[2]) as never;
      saveStaticDb(db);
      return { ok: true } as unknown as T;
    }
  }

  // Presensi QR
  if (url === '/api/presensi-qr/scan' && method === 'POST') {
    const user = requireStaticUser('Admin', 'Guru');
    const jadwalId = String(body.jadwalId || '');
    const tanggal = String(body.tanggal || getTodayISO());
    const qrRaw = String(body.qrCode || '').trim().toUpperCase();
    const siswaIdInput = String(body.siswaId || '');
    const status = (['Hadir', 'Sakit', 'Izin', 'Alpa'].includes(String(body.status))
      ? String(body.status)
      : 'Hadir') as PresensiQR['status'];
    const jd = db.jadwal.find((j) => j.id === jadwalId);
    if (!jd) throw new Error('Jadwal tidak ditemukan.');
    const student = db.siswa.find((s) =>
      siswaIdInput
        ? s.id === siswaIdInput
        : s.qrCode.toUpperCase() === qrRaw || s.nis.toUpperCase() === qrRaw
    );
    if (!student) throw new Error('Kode QR / NIS siswa tidak ditemukan.');
    if (student.kelasId !== jd.kelasId) {
      throw new Error(`Siswa "${student.nama}" bukan anggota kelas jadwal ini.`);
    }
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const existingIdx = db.presensiQR.findIndex(
      (p) => p.tanggal === tanggal && p.jadwalId === jadwalId && p.siswaId === student.id
    );
    const rec: PresensiQR = {
      id: existingIdx >= 0 ? db.presensiQR[existingIdx].id : safeId('pr'),
      tanggal,
      jadwalId,
      siswaId: student.id,
      status,
      waktuScan: nowTime,
      scannedByUserId: user.id,
      scannedByNama: user.namaLengkap,
    };
    if (existingIdx >= 0) db.presensiQR[existingIdx] = rec;
    else db.presensiQR.push(rec);

    const total = db.presensiQR.filter((p) => p.tanggal === tanggal && p.jadwalId === jadwalId).length;
    const sesiIdx = db.sesiScan.findIndex((s) => s.tanggal === tanggal && s.jadwalId === jadwalId);
    if (sesiIdx >= 0) {
      db.sesiScan[sesiIdx] = { ...db.sesiScan[sesiIdx], sudahScan: true, totalSiswaScan: total };
    } else {
      db.sesiScan.push({
        id: safeId('ss'),
        tanggal,
        jadwalId,
        sudahScan: true,
        waktuScanPertama: nowTime,
        guruUserId: user.id,
        guruNama: user.namaLengkap,
        totalSiswaScan: total,
      });
    }
    saveStaticDb(db);
    return { ok: true, siswa: student, status, waktuScan: nowTime } as unknown as T;
  }

  // Documents
  if (url === '/api/documents' && method === 'POST') {
    requireStaticUser('Admin', 'Wali Asuh', 'Wali Asrama');
    const id = safeId('doc');
    const docItem: StoredDoc = {
      id,
      filename: String(body.filename || 'surat_izin'),
      mimeType: String(body.mimeType || 'image/jpeg'),
      sizeBytes: String(body.dataUrl || '').length,
      dataUrl: String(body.dataUrl || ''),
    };
    db.documents.push(docItem);
    saveStaticDb(db);
    return { id, filename: docItem.filename } as unknown as T;
  }

  if (parts[0] === 'api' && parts[1] === 'documents' && parts.length === 3 && method === 'GET') {
    const found = db.documents.find((d) => d.id === parts[2]);
    if (!found) throw new Error('Berkas surat tidak ditemukan.');
    return found as unknown as T;
  }

  // Status Asrama
  if (url === '/api/status-asrama' && method === 'POST') {
    const user = requireStaticUser('Admin', 'Wali Asuh', 'Wali Asrama');
    const status = String(body.status || '') as StatusAsrama['status'];
    if (
      (status === 'Pulang' || status === 'Sakit (Pulang ke Rumah)') &&
      (!body.suratDocumentId || !body.tanggalMulai || !body.tanggalSelesai)
    ) {
      throw new Error('Wajib upload surat izin/kontrol dokter dan isi rentang tanggal.');
    }
    if (status === 'Sakit di Asrama' && !String(body.tindakLanjutWali || '').trim()) {
      throw new Error('Wajib mengisi langkah tindak lanjut wali asuh.');
    }
    const item: StatusAsrama = {
      id: safeId('sa'),
      siswaId: String(body.siswaId || ''),
      tanggal: String(body.tanggal || getTodayISO()),
      status,
      tanggalMulai: body.tanggalMulai ? String(body.tanggalMulai) : undefined,
      tanggalSelesai: body.tanggalSelesai ? String(body.tanggalSelesai) : undefined,
      catatan: body.catatan ? String(body.catatan) : undefined,
      tindakLanjutWali: body.tindakLanjutWali ? String(body.tindakLanjutWali) : undefined,
      suratDocumentId: body.suratDocumentId ? String(body.suratDocumentId) : undefined,
      suratNamaFile: body.suratNamaFile ? String(body.suratNamaFile) : undefined,
      sudahKembali: status === 'Di Asrama',
      updatedByUserId: user.id,
      updatedByNama: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    db.statusAsrama.push(item);
    saveStaticDb(db);
    return item as unknown as T;
  }

  if (parts[0] === 'api' && parts[1] === 'status-asrama' && parts.length === 4 && method === 'PUT') {
    const user = requireStaticUser('Admin', 'Wali Asuh', 'Wali Asrama');
    const idx = db.statusAsrama.findIndex((r) => r.id === parts[2]);
    if (idx === -1) throw new Error('Data status asrama tidak ditemukan.');
    if (parts[3] === 'kembali') {
      db.statusAsrama[idx] = {
        ...db.statusAsrama[idx],
        sudahKembali: true,
        tanggalKembaliAktual: getTodayISO(),
        updatedByUserId: user.id,
        updatedByNama: user.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
    } else if (parts[3] === 'tindak-lanjut') {
      db.statusAsrama[idx] = {
        ...db.statusAsrama[idx],
        tindakLanjutWali: String(body.tindakLanjutWali || ''),
        updatedByUserId: user.id,
        updatedByNama: user.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
    }
    saveStaticDb(db);
    return { ok: true } as unknown as T;
  }

  // Data Haid
  if (url === '/api/data-haid' && method === 'POST') {
    const user = requireStaticUser('Admin', 'Wali Asuh', 'Wali Asrama');
    const siswaId = String(body.siswaId || '');
    const st = db.siswa.find((s) => s.id === siswaId);
    if (!st || st.jenisKelamin !== 'P') {
      throw new Error('Data haid hanya untuk siswi perempuan.');
    }
    const item: DataHaid = {
      id: safeId('hd'),
      siswaId,
      tanggalMulai: String(body.tanggalMulai || getTodayISO()),
      status: body.status === 'Selesai' ? 'Selesai' : 'Sedang Haid',
      catatan: body.catatan ? String(body.catatan) : undefined,
      updatedByUserId: user.id,
      updatedByNama: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    db.dataHaid.push(item);
    saveStaticDb(db);
    return item as unknown as T;
  }

  if (parts[0] === 'api' && parts[1] === 'data-haid' && parts.length === 3 && method === 'PUT') {
    const user = requireStaticUser('Admin', 'Wali Asuh', 'Wali Asrama');
    const idx = db.dataHaid.findIndex((h) => h.id === parts[2]);
    if (idx === -1) throw new Error('Data haid tidak ditemukan.');
    db.dataHaid[idx] = {
      ...db.dataHaid[idx],
      status: body.status === 'Selesai' ? 'Selesai' : 'Sedang Haid',
      tanggalSelesai: String(body.tanggalSelesai || getTodayISO()),
      catatan: body.catatan ? String(body.catatan) : db.dataHaid[idx].catatan,
      updatedByUserId: user.id,
      updatedByNama: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    saveStaticDb(db);
    return { ok: true } as unknown as T;
  }

  // Akun Pengguna
  if (url === '/api/akun' && method === 'POST') {
    requireStaticUser('Admin');
    const username = String(body.username || '').trim();
    const namaLengkap = String(body.namaLengkap || '').trim();
    const password = String(body.password || '');
    const role = String(body.role || 'Guru') as UserRole;
    if (username.length < 3) throw new Error('Username minimal 3 karakter.');
    if (password.length < 6) throw new Error('Password minimal 6 karakter.');
    if (!namaLengkap) throw new Error('Nama lengkap wajib diisi.');
    if (db.akun.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
      throw new Error('Username sudah terdaftar.');
    }
    const item: AkunPengguna = {
      id: safeId('ak'),
      username,
      passwordHash: await sha256HexWeb(password),
      namaLengkap,
      role,
      aktif: true,
      createdAt: new Date().toISOString(),
    };
    db.akun.push(item);
    saveStaticDb(db);
    return item as unknown as T;
  }

  if (parts[0] === 'api' && parts[1] === 'akun' && parts.length === 3 && method === 'PUT') {
    requireStaticUser('Admin');
    const idx = db.akun.findIndex((a) => a.id === parts[2]);
    if (idx === -1) throw new Error('Akun tidak ditemukan.');
    const cur = db.akun[idx];
    const isPerm =
      cur.id === PERMANENT_ADMIN_ID ||
      cur.username.toLowerCase() === PERMANENT_ADMIN_USERNAME.toLowerCase();
    if (isPerm && (body.aktif === false || (body.role && body.role !== 'Admin'))) {
      throw new Error('Akun Admin permanen Kurniaandoko tidak dapat dinonaktifkan atau diubah perannya.');
    }
    const nextHash =
      typeof body.password === 'string' && body.password.length >= 6
        ? await sha256HexWeb(body.password)
        : cur.passwordHash;
    db.akun[idx] = {
      ...cur,
      namaLengkap: body.namaLengkap ? String(body.namaLengkap) : cur.namaLengkap,
      role: isPerm ? 'Admin' : ((body.role as UserRole) || cur.role),
      aktif: isPerm ? true : typeof body.aktif === 'boolean' ? body.aktif : cur.aktif,
      passwordHash: nextHash,
    };
    saveStaticDb(db);
    return db.akun[idx] as unknown as T;
  }

  if (parts[0] === 'api' && parts[1] === 'akun' && parts.length === 3 && method === 'DELETE') {
    const user = requireStaticUser('Admin');
    const target = db.akun.find((a) => a.id === parts[2]);
    if (
      target &&
      (target.id === PERMANENT_ADMIN_ID ||
        target.username.toLowerCase() === PERMANENT_ADMIN_USERNAME.toLowerCase())
    ) {
      throw new Error('Akun Admin permanen Kurniaandoko tidak dapat dihapus.');
    }
    if (parts[2] === user.id) {
      throw new Error('Tidak dapat menghapus akun yang sedang digunakan.');
    }
    db.akun = db.akun.filter((a) => a.id !== parts[2]);
    saveStaticDb(db);
    return { ok: true } as unknown as T;
  }

  // Settings & Sync
  if (url === '/api/settings' && method === 'PUT') {
    requireStaticUser('Admin');
    const webhook = String(body.appsScriptWebhookUrl || '').trim();
    if (webhook && !webhook.startsWith('https://script.google.com/')) {
      throw new Error('URL Web App Apps Script harus diawali https://script.google.com/...');
    }
    db.settings = {
      ...db.settings,
      tahunAjaran: String(body.tahunAjaran || db.settings.tahunAjaran),
      semester: body.semester === 'Ganjil' ? 'Ganjil' : 'Genap',
      appsScriptWebhookUrl: webhook,
    };
    saveStaticDb(db);
    return db.settings as unknown as T;
  }

  if (url === '/api/apps-script/files' && method === 'GET') {
    return {
      codeGs: '// Berkas lengkap tersedia di repositori pada folder /appsscript/Code.gs',
      indexHtml: '<!-- Berkas lengkap tersedia di repositori pada folder /appsscript/Index.html -->',
    } as unknown as T;
  }

  if (url === '/api/apps-script/sync' && method === 'POST') {
    requireStaticUser('Admin');
    const webhook = db.settings.appsScriptWebhookUrl;
    if (!webhook || !webhook.startsWith('https://script.google.com/')) {
      throw new Error('Atur URL Web App Google Apps Script terlebih dahulu.');
    }
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'syncAll',
        data: {
          AkunPengguna: db.akun,
          Siswa: db.siswa,
          Guru: db.guru,
          WaliAsuh: db.waliAsuh,
          WaliAsrama: db.waliAsrama,
          Tendik: db.tendik,
          Kelas: db.kelas,
          MataPelajaran: db.mapel,
          JadwalPelajaran: db.jadwal,
          PresensiQR: db.presensiQR,
          SesiScanJadwal: db.sesiScan,
          StatusAsrama: db.statusAsrama,
          DataHaid: db.dataHaid,
        },
      }),
    });
    if (!res.ok) throw new Error(`Gagal sinkron ke Google Sheets (HTTP ${res.status}).`);
    db.settings.lastSyncedAt = new Date().toISOString();
    saveStaticDb(db);
    return { ok: true, syncedAt: db.settings.lastSyncedAt } as unknown as T;
  }

  throw new Error(`Endpoint tidak didukung: ${method} ${url}`);
}
