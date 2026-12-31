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

// Pure-JS SHA-256 fallback for non-HTTPS contexts where crypto.subtle is unavailable
function sha256Fallback(ascii: string): string {
  const bytes = Array.from(new TextEncoder().encode(ascii));
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const ror = (n: number, c: number) => (n >>> c) | (n << (32 - c));
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  for (let i = 3; i >= 0; i--) bytes.push((hi >>> (i * 8)) & 0xff);
  for (let i = 3; i >= 0; i--) bytes.push((lo >>> (i * 8)) & 0xff);

  const w = new Array<number>(64);
  for (let i = 0; i < bytes.length; i += 64) {
    for (let t = 0; t < 16; t++) {
      w[t] = (bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3];
    }
    for (let t = 16; t < 64; t++) {
      const s0 = ror(w[t - 15], 7) ^ ror(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = ror(w[t - 2], 17) ^ ror(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

async function sha256HexWeb(input: string): Promise<string> {
  const text = String(input);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const bytes = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256Fallback(text);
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
  waliAsuh: 'waliAsuh',
  'wali-asuh': 'waliAsuh',
  waliAsrama: 'waliAsrama',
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
    const username = String(body.username || '').trim().toLowerCase();
    const namaLengkap = String(body.namaLengkap || '').trim();
    const password = String(body.password || '');
    const role = String(body.role || 'Guru') as UserRole;
    if (username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      throw new Error('Username minimal 3 karakter (hanya huruf, angka, titik, garis bawah, atau strip, tanpa spasi).');
    }
    if (password.length < 6) throw new Error('Password minimal 6 karakter.');
    if (!namaLengkap) throw new Error('Nama lengkap wajib diisi.');
    if (!['Admin', 'Guru', 'Wali Asuh', 'Wali Asrama', 'Tendik'].includes(role)) {
      throw new Error('Peran akun tidak valid.');
    }
    if (db.akun.some((a) => a.username.toLowerCase() === username)) {
      throw new Error(`Username "${username}" sudah terdaftar.`);
    }
    const item: AkunPengguna = {
      id: safeId('ak'),
      username,
      passwordHash: await sha256HexWeb(password),
      namaLengkap,
      role,
      refId: body.refId ? String(body.refId) : undefined,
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
    if (typeof body.password === 'string' && body.password.length > 0 && body.password.length < 6) {
      throw new Error('Password baru minimal 6 karakter.');
    }
    const nextHash =
      typeof body.password === 'string' && body.password.length >= 6
        ? await sha256HexWeb(body.password)
        : cur.passwordHash;
    const nextRole =
      typeof body.role === 'string' && ['Admin', 'Guru', 'Wali Asuh', 'Wali Asrama', 'Tendik'].includes(body.role)
        ? (body.role as UserRole)
        : cur.role;
    db.akun[idx] = {
      ...cur,
      namaLengkap: body.namaLengkap ? String(body.namaLengkap).trim() : cur.namaLengkap,
      role: isPerm ? 'Admin' : nextRole,
      refId: typeof body.refId === 'string' ? body.refId || undefined : cur.refId,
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
    if (webhook && webhook.endsWith('/dev')) {
      throw new Error('Gunakan URL Web App yang berakhiran /exec (bukan /dev). Salin dari Deploy > Manage deployments.');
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
    const overrideUrl = typeof body.appsScriptWebhookUrl === 'string' ? body.appsScriptWebhookUrl.trim() : '';
    const webhook = overrideUrl || db.settings.appsScriptWebhookUrl;
    if (!webhook || !webhook.startsWith('https://script.google.com/')) {
      throw new Error('Atur URL Web App Google Apps Script (https://script.google.com/.../exec) terlebih dahulu.');
    }
    if (webhook.endsWith('/dev')) {
      throw new Error('URL berakhiran /dev hanya untuk pemilik script. Gunakan URL Web App berakhiran /exec dari Deploy > Manage deployments.');
    }
    if (overrideUrl && overrideUrl !== db.settings.appsScriptWebhookUrl) {
      db.settings.appsScriptWebhookUrl = overrideUrl;
      saveStaticDb(db);
    }

    // Google Sheets membatasi 50.000 karakter per sel; saring foto base64 besar khusus pada payload sinkronisasi
    let skippedPhotos = 0;
    const sanitizeForSheet = <X,>(list: X[]): X[] =>
      list.map((item) => {
        if (!item || typeof item !== 'object') return item;
        const rec = item as Record<string, unknown>;
        if (typeof rec.photoUrl === 'string' && rec.photoUrl.length > 45000) {
          skippedPhotos++;
          return { ...rec, photoUrl: '' } as X;
        }
        return item;
      });

    let res: Response;
    try {
      // Gunakan Content-Type text/plain agar tidak terkena blokir CORS preflight (OPTIONS) di Apps Script
      res = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: JSON.stringify({
          action: 'syncAll',
          data: {
            AkunPengguna: db.akun,
            Siswa: sanitizeForSheet(db.siswa),
            Guru: sanitizeForSheet(db.guru),
            WaliAsuh: sanitizeForSheet(db.waliAsuh),
            WaliAsrama: sanitizeForSheet(db.waliAsrama),
            Tendik: sanitizeForSheet(db.tendik),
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
    } catch {
      throw new Error(
        'Tidak dapat terhubung ke Apps Script. Pastikan URL berakhiran /exec, deployment diatur "Execute as: Me" dan "Who has access: Anyone", lalu deploy ulang sebagai versi baru.'
      );
    }

    const rawText = await res.text();
    let parsed: { ok?: boolean; error?: string; syncedAt?: string; skippedPhotos?: number } | null = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      throw new Error(parsed?.error || `Gagal sinkron ke Google Sheets (HTTP ${res.status}).`);
    }
    if (!parsed) {
      if (rawText.trim().startsWith('<')) {
        throw new Error(
          'Apps Script meminta login Google. Di Apps Script klik Deploy > Manage deployments > edit > ubah "Who has access" menjadi "Anyone", lalu pilih New version.'
        );
      }
      throw new Error('Respons dari Google Apps Script tidak valid. Pastikan Code.gs sudah diperbarui dan di-deploy ulang.');
    }
    if (parsed.ok === false) {
      throw new Error(parsed.error || 'Apps Script menolak sinkronisasi.');
    }

    db.settings.lastSyncedAt = parsed.syncedAt || new Date().toISOString();
    saveStaticDb(db);
    return {
      ok: true,
      syncedAt: db.settings.lastSyncedAt,
      skippedPhotos: skippedPhotos + (parsed.skippedPhotos || 0),
    } as unknown as T;
  }

  throw new Error(`Endpoint tidak didukung: ${method} ${url}`);
}
