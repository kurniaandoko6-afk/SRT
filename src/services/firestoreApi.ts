import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../firebase';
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
import { getTodayISO } from '../utils/whatsapp';

const DEFAULT_SETTINGS: AppSettings = {
  schoolName: 'SRT 2 Kota Lhokseumawe',
  loginSchoolName: 'Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe',
  tahunAjaran: '2026/2027',
  semester: 'Genap',
  appsScriptWebhookUrl: '',
};

const VALID_ROLES: UserRole[] = ['Admin', 'Guru', 'Wali Asuh', 'Wali Asrama', 'Tendik'];
const EMAIL_RE = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function safeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function str(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function sanitizePhotoPayload(raw: Record<string, unknown>) {
  const rawUrl = typeof raw.photoUrl === 'string' ? raw.photoUrl.trim() : '';
  const okUrl =
    !rawUrl ||
    rawUrl.startsWith('/src/assets/images/') ||
    rawUrl.startsWith('/assets/aistudio/') ||
    rawUrl.startsWith('data:image/jpeg;base64,') ||
    rawUrl.startsWith('data:image/png;base64,') ||
    rawUrl.startsWith('data:image/webp;base64,') ||
    rawUrl.startsWith('https://') ||
    rawUrl.startsWith('http://');
  const photoUrl = okUrl && rawUrl.length <= 200000 ? rawUrl : '';
  return {
    photoUrl,
    photoZoom: clampNum(raw.photoZoom, 1, 3, 1),
    photoOffsetX: clampNum(raw.photoOffsetX, -50, 50, 0),
    photoOffsetY: clampNum(raw.photoOffsetY, -50, 50, 0),
  };
}

function toStringList(raw: unknown, maxLen = 10): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => String(x || '').trim())
    .filter(Boolean)
    .slice(0, maxLen);
}

function docToAkun(id: string, data: Record<string, unknown>): AkunPengguna {
  const email = normalizeEmail(String(data.email || id));
  return {
    id: email,
    email,
    username: email,
    namaLengkap: str(data.namaLengkap, 120),
    role: VALID_ROLES.includes(data.role as UserRole) ? (data.role as UserRole) : 'Guru',
    refId: typeof data.refId === 'string' && data.refId ? data.refId : undefined,
    aktif: Boolean(data.aktif),
    photoUrl: typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : undefined,
    createdAt: tsToIso(data.createdAt),
  };
}

let activeSession: SessionUser | null = null;
const verifyInFlight = new Map<string, Promise<SessionUser>>();

export function setCurrentSessionUser(user: SessionUser | null) {
  activeSession = user;
}

export function getCurrentSessionUser(): SessionUser | null {
  return activeSession;
}

export function parseReadableError(err: unknown, fallback = 'Terjadi kesalahan.'): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return `Akses database ditolak pada "${parsed.path || 'data'}". Pastikan akun Google Anda sudah terdaftar, aktif, dan aturan Firebase sudah diperbarui.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

async function runVerifyRegisteredGoogleUser(user: User): Promise<SessionUser> {
  const email = normalizeEmail(user.email || '');
  if (!email) {
    throw new Error('Akun Google tidak memiliki alamat email yang valid.');
  }
  if (!user.emailVerified) {
    throw new Error('Akun Google Anda belum terverifikasi. Gunakan akun Google resmi yang terverifikasi.');
  }

  // Pastikan token autentikasi terbaru sudah terpasang sebelum membaca Firestore
  await user.getIdToken();

  const ref = doc(db, 'akunPengguna', email);
  const isRootAdmin = email === BOOTSTRAP_ADMIN_EMAIL;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      if (!data.aktif && !isRootAdmin) {
        const err = new Error(
          `Akun Google (${email}) saat ini dinonaktifkan oleh Administrator.`
        ) as Error & { code?: string };
        err.code = 'INACTIVE';
        throw err;
      }
      if (isRootAdmin && (data.role !== 'Admin' || data.aktif !== true)) {
        await updateDoc(ref, {
          role: 'Admin',
          aktif: true,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      const role: UserRole = isRootAdmin
        ? 'Admin'
        : VALID_ROLES.includes(data.role as UserRole)
        ? (data.role as UserRole)
        : 'Guru';
      const rawName = str(data.namaLengkap || user.displayName || email, 120);
      const session: SessionUser = {
        id: email,
        email,
        username: email,
        namaLengkap: rawName.length >= 2 ? rawName : 'Administrator SRT 2',
        role,
        refId: typeof data.refId === 'string' ? data.refId : undefined,
        photoUrl: user.photoURL || (typeof data.photoUrl === 'string' ? data.photoUrl : undefined),
      };
      activeSession = session;
      return session;
    }

    if (isRootAdmin) {
      const rawName = str(user.displayName || 'Administrator SRT 2', 120);
      const displayName = rawName.length >= 2 ? rawName : 'Administrator SRT 2';
      try {
        await setDoc(ref, {
          email,
          namaLengkap: displayName,
          role: 'Admin',
          aktif: true,
          photoUrl: str(user.photoURL || '', 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (writeErr) {
        // Jika gagal karena penulisan paralel, cek apakah dokumen sudah terbuat
        const retrySnap = await getDoc(ref).catch(() => null);
        if (!retrySnap || !retrySnap.exists()) {
          throw writeErr;
        }
      }
      const session: SessionUser = {
        id: email,
        email,
        username: email,
        namaLengkap: displayName,
        role: 'Admin',
        photoUrl: user.photoURL || undefined,
      };
      activeSession = session;
      return session;
    }

    const err = new Error(
      `Akun Google "${email}" belum didaftarkan oleh Administrator SRT 2 Kota Lhokseumawe.`
    ) as Error & { code?: string };
    err.code = 'NOT_REGISTERED';
    throw err;
  } catch (err) {
    if (
      err instanceof Error &&
      'code' in err &&
      ((err as { code?: string }).code === 'NOT_REGISTERED' ||
        (err as { code?: string }).code === 'INACTIVE')
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, `akunPengguna/${email}`);
  }
}

export function verifyRegisteredGoogleUser(user: User): Promise<SessionUser> {
  const key = normalizeEmail(user.email || user.uid);
  const existing = verifyInFlight.get(key);
  if (existing) return existing;
  const promise = runVerifyRegisteredGoogleUser(user).finally(() => {
    verifyInFlight.delete(key);
  });
  verifyInFlight.set(key, promise);
  return promise;
}

async function listCollection<T>(colName: string, maxRows = 300): Promise<T[]> {
  try {
    const snap = await getDocs(query(collection(db, colName), limit(maxRows)));
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const mapped: Record<string, unknown> = { ...raw, id: d.id };
      if ('updatedAt' in raw) mapped.updatedAt = tsToIso(raw.updatedAt);
      if ('createdAt' in raw) mapped.createdAt = tsToIso(raw.createdAt);
      if ('uploadedAt' in raw) mapped.uploadedAt = tsToIso(raw.uploadedAt);
      return mapped as unknown as T;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

export async function loadBootstrapData(user: SessionUser): Promise<BootstrapPayload> {
  const settingsRef = doc(db, 'settings', 'main');
  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  try {
    const snap = await getDoc(settingsRef);
    if (snap.exists()) {
      const raw = snap.data() as Record<string, unknown>;
      settings = {
        schoolName: str(raw.schoolName || DEFAULT_SETTINGS.schoolName, 160),
        loginSchoolName: str(raw.loginSchoolName || DEFAULT_SETTINGS.loginSchoolName, 200),
        tahunAjaran: str(raw.tahunAjaran || DEFAULT_SETTINGS.tahunAjaran, 30),
        semester: raw.semester === 'Ganjil' ? 'Ganjil' : 'Genap',
        appsScriptWebhookUrl: str(raw.appsScriptWebhookUrl || '', 500),
        lastSyncedAt: typeof raw.lastSyncedAt === 'string' ? raw.lastSyncedAt : undefined,
      };
    } else if (user.role === 'Admin') {
      await setDoc(settingsRef, {
        ...DEFAULT_SETTINGS,
        seeded: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/main');
  }

  const [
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
  ] = await Promise.all([
    listCollection<Siswa>('siswa', 500),
    listCollection<Guru>('guru', 200),
    listCollection<WaliAsuh>('waliAsuh', 200),
    listCollection<WaliAsrama>('waliAsrama', 200),
    listCollection<Tendik>('tendik', 200),
    listCollection<Kelas>('kelas', 100),
    listCollection<MataPelajaran>('mapel', 200),
    listCollection<JadwalPelajaran>('jadwal', 400),
    listCollection<PresensiQR>('presensiQR', 500),
    listCollection<SesiScanJadwal>('sesiScan', 300),
    listCollection<StatusAsrama>('statusAsrama', 300),
    listCollection<DataHaid>('dataHaid', 300),
  ]);

  let akun: AkunPengguna[] = [];
  if (user.role === 'Admin') {
    try {
      const snap = await getDocs(query(collection(db, 'akunPengguna'), limit(200)));
      akun = snap.docs
        .map((d) => docToAkun(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (a.email || a.username).localeCompare(b.email || b.username));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'akunPengguna');
    }
  }

  return {
    user,
    settings,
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
    akun,
  };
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

export async function seedInitialSchoolData(): Promise<void> {
  const user = activeSession;
  if (!user || user.role !== 'Admin') {
    throw new Error('Hanya Admin yang dapat mengisi data awal contoh.');
  }

  const settingsRef = doc(db, 'settings', 'main');
  const existingSettings = await getDoc(settingsRef);
  if (existingSettings.exists() && existingSettings.data()?.seeded === true) {
    throw new Error('Data awal contoh sudah pernah dimuat.');
  }

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  const today = getTodayISO();
  const currentHari = getCurrentHari();

  const guruList = [
    { id: 'gr-1', nip: '198604122011011004', nama: 'Teuku Zulfikar, S.Pd.', jenisKelamin: 'L', jenjang: 'SRMA', mapelUtama: 'Matematika', noHp: '081269001122', email: 'zulfikar@srt2lsm.sch.id', alamat: 'Jl. Merdeka Barat, Lhokseumawe', photoUrl: '/src/assets/images/avatar_guru_pria_1798686453930.jpg', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'gr-2', nip: '198908212014022003', nama: 'Cut Marlina, S.Pd., M.Pd.', jenisKelamin: 'P', jenjang: 'SRMP', mapelUtama: 'Bahasa Indonesia', noHp: '081370112233', email: 'marlina@srt2lsm.sch.id', alamat: 'Jl. Darussalam, Banda Sakti', photoUrl: '/src/assets/images/avatar_guru_wanita_1798686455976.jpg', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'gr-3', nip: '199211172020122011', nama: 'Rahmawati, S.Pd.I.', jenisKelamin: 'P', jenjang: 'SRD', mapelUtama: 'Pendidikan Agama & Tematik', noHp: '082165334455', email: 'rahmawati@srt2lsm.sch.id', alamat: 'Uteun Kot, Muara Dua', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
  ];
  guruList.forEach((g) => batch.set(doc(db, 'guru', g.id), { ...g, updatedAt: nowTs }));

  const waList = [
    { id: 'wa-1', nipId: 'WA-001', nama: 'Ustadz Muhammad Nasir', jenisKelamin: 'L', jenjangBinaan: 'SRMP', kelompokAsuh: 'Kelompok Al-Fatih Putra', noHp: '081269110011', email: 'nasir@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'wa-2', nipId: 'WA-002', nama: 'Ustadzah Dewi Sartika', jenisKelamin: 'P', jenjangBinaan: 'SRMA', kelompokAsuh: 'Kelompok Khadijah Putri', noHp: '081370220022', email: 'dewi@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'wa-3', nipId: 'WA-003', nama: 'Ibu Salma Yanti', jenisKelamin: 'P', jenjangBinaan: 'SRD', kelompokAsuh: 'Kelompok Tunas Harapan', noHp: '082274330033', email: 'salma@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
  ];
  waList.forEach((w) => batch.set(doc(db, 'waliAsuh', w.id), { ...w, updatedAt: nowTs }));

  const wmList = [
    { id: 'wm-1', nipId: 'WM-001', nama: 'Bapak Armansyah', jenisKelamin: 'L', gedungAsrama: 'Gedung Sultan Malikussaleh (A)', jenisAsrama: 'Putra', noHp: '085260440044', email: 'armansyah@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'wm-2', nipId: 'WM-002', nama: 'Bapak Rizwan Efendi', jenisKelamin: 'L', gedungAsrama: 'Gedung Sultan Malikussaleh (B)', jenisAsrama: 'Putra', noHp: '085371550055', email: 'rizwan@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'wm-3', nipId: 'WM-003', nama: 'Ibu Cut Ainal Mardiah', jenisKelamin: 'P', gedungAsrama: 'Gedung Cut Meutia (A)', jenisAsrama: 'Putri', noHp: '081269660066', email: 'ainal@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
  ];
  wmList.forEach((w) => batch.set(doc(db, 'waliAsrama', w.id), { ...w, updatedAt: nowTs }));

  const tdList = [
    { id: 'td-1', nipId: 'TD-001', nama: 'Rudi Hartono, A.Md.', jenisKelamin: 'L', jabatan: 'Kepala Tata Usaha', unitKerja: 'Administrasi', noHp: '081264880088', email: 'rudi@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'td-2', nipId: 'TD-002', nama: 'Ns. Fitriani, S.Kep.', jenisKelamin: 'P', jabatan: 'Petugas UKS / Kesehatan', unitKerja: 'Klinik Asrama', noHp: '085277990099', email: 'fitri@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
  ];
  tdList.forEach((t) => batch.set(doc(db, 'tendik', t.id), { ...t, updatedAt: nowTs }));

  const kelasList = [
    { id: 'kl-srd4', namaKelas: 'SRD 4A', jenjang: 'SRD', tingkat: 4, ruang: 'R.101', waliKelasId: 'gr-3' },
    { id: 'kl-srmp7', namaKelas: 'SRMP 7A', jenjang: 'SRMP', tingkat: 7, ruang: 'R.201', waliKelasId: 'gr-2' },
    { id: 'kl-srma10', namaKelas: 'SRMA 10A', jenjang: 'SRMA', tingkat: 10, ruang: 'R.301', waliKelasId: 'gr-1' },
  ];
  kelasList.forEach((k) => batch.set(doc(db, 'kelas', k.id), { ...k, updatedAt: nowTs }));

  const mapelList = [
    { id: 'mp-1', kodeMapel: 'TEM-4', namaMapel: 'Tematik & Literasi', jenjang: 'SRD', tingkat: 4, jumlahJP: 6, kelompok: 'Wajib' },
    { id: 'mp-2', kodeMapel: 'BIN-7', namaMapel: 'Bahasa Indonesia', jenjang: 'SRMP', tingkat: 7, jumlahJP: 5, kelompok: 'Wajib' },
    { id: 'mp-3', kodeMapel: 'MTK-10', namaMapel: 'Matematika', jenjang: 'SRMA', tingkat: 10, jumlahJP: 4, kelompok: 'Wajib' },
  ];
  mapelList.forEach((m) => batch.set(doc(db, 'mapel', m.id), { ...m, updatedAt: nowTs }));

  const jadwalList = [
    { id: 'jd-1', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '09:00', kelasId: 'kl-srd4', mapelId: 'mp-1', guruId: 'gr-3', ruang: 'R.101' },
    { id: 'jd-2', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '09:00', kelasId: 'kl-srmp7', mapelId: 'mp-2', guruId: 'gr-2', ruang: 'R.201' },
    { id: 'jd-3', hari: currentHari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '09:00', kelasId: 'kl-srma10', mapelId: 'mp-3', guruId: 'gr-1', ruang: 'R.301' },
  ];
  jadwalList.forEach((j) => batch.set(doc(db, 'jadwal', j.id), { ...j, updatedAt: nowTs }));

  const siswaList = [
    { id: 'sw-1', nis: 'SRD-2601', nisn: '0154001001', nama: 'Aisyah Humaira', jenisKelamin: 'P', jenjang: 'SRD', kelasId: 'kl-srd4', noHp: '081269010101', noHpOrtu: '081269010102', namaOrtu: 'Bapak Syahrul', alamat: 'Muara Dua, Lhokseumawe', kamarAsrama: 'Cut Meutia A-01', waliAsuhIds: ['wa-3'], waliAsramaIds: ['wm-3'], qrCode: 'SRT2-SRD-2601', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'sw-2', nis: 'SRMP-2601', nisn: '0124002001', nama: 'Muhammad Farhan', jenisKelamin: 'L', jenjang: 'SRMP', kelasId: 'kl-srmp7', noHp: '081370020201', noHpOrtu: '081370020202', namaOrtu: 'Bapak Ismail', alamat: 'Banda Sakti, Lhokseumawe', kamarAsrama: 'Sultan Malikussaleh A-04', waliAsuhIds: ['wa-1'], waliAsramaIds: ['wm-1', 'wm-2'], qrCode: 'SRT2-SRMP-2601', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    { id: 'sw-3', nis: 'SRMA-2601', nisn: '0094003001', nama: 'Cut Sarah Nadira', jenisKelamin: 'P', jenjang: 'SRMA', kelasId: 'kl-srma10', noHp: '082165030301', noHpOrtu: '082165030302', namaOrtu: 'Ibu Mariani', alamat: 'Blang Mangat, Lhokseumawe', kamarAsrama: 'Cut Meutia A-05', waliAsuhIds: ['wa-2', 'wa-3'], waliAsramaIds: ['wm-3'], qrCode: 'SRT2-SRMA-2601', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
  ];
  siswaList.forEach((s) => batch.set(doc(db, 'siswa', s.id), { ...s, updatedAt: nowTs }));

  batch.set(doc(db, 'statusAsrama', 'sa-1'), {
    id: 'sa-1',
    siswaId: 'sw-3',
    tanggal: today,
    status: 'Sakit di Asrama',
    catatan: 'Demam ringan, istirahat di UKS.',
    tindakLanjutWali: 'Diberi paracetamol oleh petugas UKS, kompres hangat, dan dipantau setiap 4 jam.',
    sudahKembali: false,
    updatedByUserId: user.email,
    updatedByNama: user.namaLengkap,
    updatedAt: nowTs,
  });

  batch.set(
    settingsRef,
    {
      ...DEFAULT_SETTINGS,
      seeded: true,
      updatedAt: nowTs,
    },
    { merge: true }
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialSchoolData');
  }
}

function requireRole(...roles: UserRole[]): SessionUser {
  if (!activeSession || !auth.currentUser) {
    throw new Error('Sesi berakhir. Silakan masuk kembali dengan akun Google.');
  }
  if (!roles.includes(activeSession.role)) {
    throw new Error('Akses ditolak untuk peran Anda.');
  }
  return activeSession;
}

function buildMasterPayload(colName: string, id: string, body: Record<string, unknown>) {
  const now = serverTimestamp();
  switch (colName) {
    case 'siswa':
      return {
        id,
        nis: str(body.nis, 40),
        nisn: str(body.nisn, 40),
        nama: str(body.nama, 160),
        jenisKelamin: body.jenisKelamin === 'P' ? 'P' : 'L',
        jenjang: ['SRD', 'SRMP', 'SRMA'].includes(String(body.jenjang)) ? body.jenjang : 'SRD',
        kelasId: str(body.kelasId, 80),
        noHp: str(body.noHp, 30),
        noHpOrtu: str(body.noHpOrtu, 30),
        namaOrtu: str(body.namaOrtu, 160),
        alamat: str(body.alamat, 400),
        kamarAsrama: str(body.kamarAsrama, 120),
        waliAsuhIds: toStringList(body.waliAsuhIds, 10),
        waliAsramaIds: toStringList(body.waliAsramaIds, 10),
        qrCode: str(body.qrCode || `SRT2-${body.nis || id}`, 120),
        ...sanitizePhotoPayload(body),
        updatedAt: now,
      };
    case 'guru':
      return {
        id,
        nip: str(body.nip, 40),
        nama: str(body.nama, 160),
        jenisKelamin: body.jenisKelamin === 'P' ? 'P' : 'L',
        jenjang: ['SRD', 'SRMP', 'SRMA', 'Semua'].includes(String(body.jenjang))
          ? body.jenjang
          : 'Semua',
        mapelUtama: str(body.mapelUtama, 120),
        noHp: str(body.noHp, 30),
        email: str(body.email, 160),
        alamat: str(body.alamat, 400),
        ...sanitizePhotoPayload(body),
        updatedAt: now,
      };
    case 'waliAsuh':
      return {
        id,
        nipId: str(body.nipId, 40),
        nama: str(body.nama, 160),
        jenisKelamin: body.jenisKelamin === 'P' ? 'P' : 'L',
        jenjangBinaan: ['SRD', 'SRMP', 'SRMA', 'Semua'].includes(String(body.jenjangBinaan))
          ? body.jenjangBinaan
          : 'Semua',
        kelompokAsuh: str(body.kelompokAsuh, 120),
        noHp: str(body.noHp, 30),
        email: str(body.email, 160),
        ...sanitizePhotoPayload(body),
        updatedAt: now,
      };
    case 'waliAsrama':
      return {
        id,
        nipId: str(body.nipId, 40),
        nama: str(body.nama, 160),
        jenisKelamin: body.jenisKelamin === 'P' ? 'P' : 'L',
        gedungAsrama: str(body.gedungAsrama, 120),
        jenisAsrama: body.jenisAsrama === 'Putri' ? 'Putri' : 'Putra',
        noHp: str(body.noHp, 30),
        email: str(body.email, 160),
        ...sanitizePhotoPayload(body),
        updatedAt: now,
      };
    case 'tendik':
      return {
        id,
        nipId: str(body.nipId, 40),
        nama: str(body.nama, 160),
        jenisKelamin: body.jenisKelamin === 'P' ? 'P' : 'L',
        jabatan: str(body.jabatan, 120),
        unitKerja: str(body.unitKerja, 120),
        noHp: str(body.noHp, 30),
        email: str(body.email, 160),
        ...sanitizePhotoPayload(body),
        updatedAt: now,
      };
    case 'kelas':
      return {
        id,
        namaKelas: str(body.namaKelas, 80),
        jenjang: ['SRD', 'SRMP', 'SRMA'].includes(String(body.jenjang)) ? body.jenjang : 'SRD',
        tingkat: clampNum(body.tingkat, 1, 12, 1),
        ruang: str(body.ruang, 60),
        waliKelasId: str(body.waliKelasId, 80),
        updatedAt: now,
      };
    case 'mapel':
      return {
        id,
        kodeMapel: str(body.kodeMapel, 40),
        namaMapel: str(body.namaMapel, 120),
        jenjang: ['SRD', 'SRMP', 'SRMA'].includes(String(body.jenjang)) ? body.jenjang : 'SRD',
        tingkat: clampNum(body.tingkat, 1, 12, 1),
        jumlahJP: clampNum(body.jumlahJP, 1, 20, 2),
        kelompok: ['Wajib', 'Pilihan', 'Keasramaan'].includes(String(body.kelompok))
          ? body.kelompok
          : 'Wajib',
        updatedAt: now,
      };
    case 'jadwal':
      return {
        id,
        hari: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].includes(String(body.hari))
          ? body.hari
          : 'Senin',
        jamKe: str(body.jamKe, 30),
        waktuMulai: str(body.waktuMulai, 10),
        waktuSelesai: str(body.waktuSelesai, 10),
        kelasId: str(body.kelasId, 80),
        mapelId: str(body.mapelId, 80),
        guruId: str(body.guruId, 80),
        ruang: str(body.ruang, 60),
        updatedAt: now,
      };
    default:
      throw new Error(`Koleksi tidak dikenal: ${colName}`);
  }
}

const ROUTE_COLLECTION_MAP: Record<string, { col: string; prefix: string }> = {
  siswa: { col: 'siswa', prefix: 'sw' },
  guru: { col: 'guru', prefix: 'gr' },
  'wali-asuh': { col: 'waliAsuh', prefix: 'wa' },
  'wali-asrama': { col: 'waliAsrama', prefix: 'wm' },
  tendik: { col: 'tendik', prefix: 'td' },
  kelas: { col: 'kelas', prefix: 'kl' },
  mapel: { col: 'mapel', prefix: 'mp' },
  jadwal: { col: 'jadwal', prefix: 'jd' },
};

export async function dispatchFirestoreApi<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body: Record<string, unknown> = options.body
    ? JSON.parse(String(options.body))
    : {};

  // 1. Bootstrap
  if (url === '/api/bootstrap' && method === 'GET') {
    if (!activeSession) throw new Error('Sesi tidak aktif.');
    return (await loadBootstrapData(activeSession)) as unknown as T;
  }

  // 2. Apps Script Files (fallback to server route if available)
  if (url === '/api/apps-script/files' && method === 'GET') {
    const res = await fetch('/api/apps-script/files');
    if (res.ok) return (await res.json()) as T;
    return {
      codeGs: '// Berkas lengkap tersedia di repositori pada folder /appsscript/Code.gs',
      indexHtml: '<!-- Berkas lengkap tersedia di repositori pada folder /appsscript/Index.html -->',
    } as unknown as T;
  }

  // 3. Master CRUD
  const parts = url.split('?')[0].split('/').filter(Boolean); // ['api', ...]
  if (parts[0] === 'api' && parts[1] && ROUTE_COLLECTION_MAP[parts[1]]) {
    const { col, prefix } = ROUTE_COLLECTION_MAP[parts[1]];
    requireRole('Admin');
    if (method === 'POST' && parts.length === 2) {
      const id = safeId(prefix);
      const payload = buildMasterPayload(col, id, body);
      try {
        await setDoc(doc(db, col, id), payload);
        return { ...payload, updatedAt: new Date().toISOString() } as unknown as T;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${col}/${id}`);
      }
    }
    if (method === 'PUT' && parts.length === 3) {
      const id = parts[2];
      const payload = buildMasterPayload(col, id, body);
      try {
        await setDoc(doc(db, col, id), payload);
        return { ...payload, updatedAt: new Date().toISOString() } as unknown as T;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `${col}/${id}`);
      }
    }
    if (method === 'DELETE' && parts.length === 3) {
      const id = parts[2];
      try {
        await deleteDoc(doc(db, col, id));
        return { ok: true } as unknown as T;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
      }
    }
  }

  // 4. Presensi QR Scan
  if (url === '/api/presensi-qr/scan' && method === 'POST') {
    const user = requireRole('Admin', 'Guru');
    const jadwalId = str(body.jadwalId, 80);
    const tanggal = str(body.tanggal || getTodayISO(), 20);
    const qrRaw = str(body.qrCode || '', 120).toUpperCase();
    const siswaIdInput = str(body.siswaId || '', 80);
    const status = ['Hadir', 'Sakit', 'Izin', 'Alpa'].includes(String(body.status))
      ? String(body.status)
      : 'Hadir';

    const jadwalSnap = await getDoc(doc(db, 'jadwal', jadwalId));
    if (!jadwalSnap.exists()) throw new Error('Jadwal pelajaran tidak ditemukan.');
    const jadwalData = jadwalSnap.data() as JadwalPelajaran;

    const allSiswa = await listCollection<Siswa>('siswa', 500);
    const student = allSiswa.find((s) =>
      siswaIdInput
        ? s.id === siswaIdInput
        : s.qrCode.toUpperCase() === qrRaw || s.nis.toUpperCase() === qrRaw
    );
    if (!student) throw new Error('Kode QR / NIS siswa tidak ditemukan.');
    if (student.kelasId !== jadwalData.kelasId) {
      throw new Error(`Siswa "${student.nama}" bukan anggota kelas jadwal ini.`);
    }

    const nowTime = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const presensiId = `${tanggal}_${jadwalId}_${student.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const sesiId = `${tanggal}_${jadwalId}`.replace(/[^a-zA-Z0-9_-]/g, '_');

    try {
      await setDoc(doc(db, 'presensiQR', presensiId), {
        id: presensiId,
        tanggal,
        jadwalId,
        siswaId: student.id,
        status,
        waktuScan: nowTime,
        scannedByUserId: user.email,
        scannedByNama: user.namaLengkap,
        updatedAt: serverTimestamp(),
      });

      const allPresensi = await listCollection<PresensiQR>('presensiQR', 500);
      const totalSiswaScan = allPresensi.filter(
        (p) => p.tanggal === tanggal && p.jadwalId === jadwalId
      ).length;

      const sesiRef = doc(db, 'sesiScan', sesiId);
      const sesiSnap = await getDoc(sesiRef);
      if (sesiSnap.exists()) {
        await updateDoc(sesiRef, {
          sudahScan: true,
          waktuScanPertama: str(sesiSnap.data()?.waktuScanPertama || nowTime, 30),
          guruUserId: user.email,
          guruNama: user.namaLengkap,
          totalSiswaScan,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(sesiRef, {
          id: sesiId,
          tanggal,
          jadwalId,
          sudahScan: true,
          waktuScanPertama: nowTime,
          guruUserId: user.email,
          guruNama: user.namaLengkap,
          totalSiswaScan,
          updatedAt: serverTimestamp(),
        });
      }

      return { ok: true, siswa: student, status, waktuScan: nowTime } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `presensiQR/${presensiId}`);
    }
  }

  // 5. Upload & Get Documents (Surat Izin / Kontrol Dokter)
  if (url === '/api/documents' && method === 'POST') {
    const user = requireRole('Admin', 'Wali Asuh', 'Wali Asrama');
    const filename = str(body.filename || 'surat_izin', 200);
    const mimeType = str(body.mimeType || '', 80);
    const dataUrl = String(body.dataUrl || '');
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      throw new Error('Format surat harus PDF, JPG, PNG, atau WEBP.');
    }
    const base64Part = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
    const sizeBytes = Math.floor((base64Part.length * 3) / 4);
    if (sizeBytes <= 0 || sizeBytes > 665600 || dataUrl.length > 900000) {
      throw new Error('Ukuran surat maksimal 650 KB agar dapat tersimpan di cloud database.');
    }
    const id = safeId('doc');
    try {
      await setDoc(doc(db, 'documents', id), {
        id,
        filename,
        mimeType,
        sizeBytes,
        dataUrl,
        uploadedBy: user.email,
        uploadedAt: serverTimestamp(),
      });
      return { id, filename, mimeType, sizeBytes } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `documents/${id}`);
    }
  }

  if (parts[0] === 'api' && parts[1] === 'documents' && parts.length === 3 && method === 'GET') {
    const id = parts[2];
    try {
      const snap = await getDoc(doc(db, 'documents', id));
      if (!snap.exists()) throw new Error('Berkas surat tidak ditemukan.');
      const d = snap.data() as Record<string, unknown>;
      return {
        id: d.id,
        filename: d.filename,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        dataUrl: d.dataUrl,
      } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `documents/${id}`);
    }
  }

  // 6. Status Asrama
  if (url === '/api/status-asrama' && method === 'POST') {
    const user = requireRole('Admin', 'Wali Asuh', 'Wali Asrama');
    const status = str(body.status, 40);
    const siswaId = str(body.siswaId, 80);
    if (!siswaId) throw new Error('Pilih siswa terlebih dahulu.');
    if (
      (status === 'Pulang' || status === 'Sakit (Pulang ke Rumah)') &&
      (!body.suratDocumentId || !body.tanggalMulai || !body.tanggalSelesai)
    ) {
      throw new Error(
        'Untuk status Pulang / Sakit (Pulang ke Rumah), wajib upload surat izin/kontrol dokter dan isi rentang tanggal.'
      );
    }
    if (status === 'Sakit di Asrama' && !str(body.tindakLanjutWali, 1000)) {
      throw new Error('Untuk siswa Sakit di Asrama, wajib mengisi langkah tindak lanjut wali asuh.');
    }
    const id = safeId('sa');
    try {
      await setDoc(doc(db, 'statusAsrama', id), {
        id,
        siswaId,
        tanggal: str(body.tanggal || getTodayISO(), 20),
        status,
        tanggalMulai: str(body.tanggalMulai, 20),
        tanggalSelesai: str(body.tanggalSelesai, 20),
        catatan: str(body.catatan, 1000),
        tindakLanjutWali: str(body.tindakLanjutWali, 1000),
        suratDocumentId: str(body.suratDocumentId, 80),
        suratNamaFile: str(body.suratNamaFile, 200),
        sudahKembali: status === 'Di Asrama',
        tanggalKembaliAktual: '',
        updatedByUserId: user.email,
        updatedByNama: user.namaLengkap,
        updatedAt: serverTimestamp(),
      });
      return { id, ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `statusAsrama/${id}`);
    }
  }

  if (
    parts[0] === 'api' &&
    parts[1] === 'status-asrama' &&
    parts.length === 4 &&
    parts[3] === 'kembali' &&
    method === 'PUT'
  ) {
    const user = requireRole('Admin', 'Wali Asuh', 'Wali Asrama');
    const id = parts[2];
    try {
      await updateDoc(doc(db, 'statusAsrama', id), {
        sudahKembali: true,
        tanggalKembaliAktual: getTodayISO(),
        updatedByUserId: user.email,
        updatedByNama: user.namaLengkap,
        updatedAt: serverTimestamp(),
      });
      return { ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `statusAsrama/${id}`);
    }
  }

  if (
    parts[0] === 'api' &&
    parts[1] === 'status-asrama' &&
    parts.length === 4 &&
    parts[3] === 'tindak-lanjut' &&
    method === 'PUT'
  ) {
    const user = requireRole('Admin', 'Wali Asuh', 'Wali Asrama');
    const id = parts[2];
    const tindakLanjutWali = str(body.tindakLanjutWali, 1000);
    if (!tindakLanjutWali) throw new Error('Tindak lanjut wali asuh wajib diisi.');
    try {
      await updateDoc(doc(db, 'statusAsrama', id), {
        tindakLanjutWali,
        updatedByUserId: user.email,
        updatedByNama: user.namaLengkap,
        updatedAt: serverTimestamp(),
      });
      return { ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `statusAsrama/${id}`);
    }
  }

  // 7. Data Haid (khusus siswi perempuan)
  if (url === '/api/data-haid' && method === 'POST') {
    const user = requireRole('Admin', 'Wali Asuh', 'Wali Asrama');
    const siswaId = str(body.siswaId, 80);
    const sSnap = await getDoc(doc(db, 'siswa', siswaId));
    if (!sSnap.exists()) throw new Error('Siswa tidak ditemukan.');
    if (sSnap.data()?.jenisKelamin !== 'P') {
      throw new Error('Data haid hanya dapat dicatat untuk siswi perempuan.');
    }
    const id = safeId('hd');
    try {
      await setDoc(doc(db, 'dataHaid', id), {
        id,
        siswaId,
        tanggalMulai: str(body.tanggalMulai || getTodayISO(), 20),
        tanggalSelesai: str(body.tanggalSelesai, 20),
        status: body.status === 'Selesai' ? 'Selesai' : 'Sedang Haid',
        catatan: str(body.catatan, 600),
        updatedByUserId: user.email,
        updatedByNama: user.namaLengkap,
        updatedAt: serverTimestamp(),
      });
      return { id, ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `dataHaid/${id}`);
    }
  }

  if (parts[0] === 'api' && parts[1] === 'data-haid' && parts.length === 3 && method === 'PUT') {
    const user = requireRole('Admin', 'Wali Asuh', 'Wali Asrama');
    const id = parts[2];
    try {
      await updateDoc(doc(db, 'dataHaid', id), {
        status: body.status === 'Selesai' ? 'Selesai' : 'Sedang Haid',
        tanggalSelesai: str(body.tanggalSelesai || getTodayISO(), 20),
        catatan: str(body.catatan, 600),
        updatedByUserId: user.email,
        updatedByNama: user.namaLengkap,
        updatedAt: serverTimestamp(),
      });
      return { ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dataHaid/${id}`);
    }
  }

  // 8. Akun Google Terdaftar (Admin only)
  if (url === '/api/akun' && method === 'POST') {
    requireRole('Admin');
    const email = normalizeEmail(String(body.email || body.username || ''));
    if (!EMAIL_RE.test(email)) {
      throw new Error('Masukkan alamat email Google yang valid.');
    }
    const namaLengkap = str(body.namaLengkap, 120);
    if (namaLengkap.length < 2) {
      throw new Error('Nama lengkap minimal 2 karakter.');
    }
    const role: UserRole = VALID_ROLES.includes(body.role as UserRole)
      ? (body.role as UserRole)
      : 'Guru';
    try {
      const ref = doc(db, 'akunPengguna', email);
      const exists = await getDoc(ref);
      if (exists.exists()) {
        throw new Error(`Email Google "${email}" sudah terdaftar.`);
      }
      await setDoc(ref, {
        email,
        namaLengkap,
        role,
        aktif: true,
        photoUrl: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: email,
        email,
        username: email,
        namaLengkap,
        role,
        aktif: true,
        createdAt: new Date().toISOString(),
      } as unknown as T;
    } catch (err) {
      if (err instanceof Error && err.message.includes('sudah terdaftar')) throw err;
      handleFirestoreError(err, OperationType.CREATE, `akunPengguna/${email}`);
    }
  }

  if (parts[0] === 'api' && parts[1] === 'akun' && parts.length === 3 && method === 'PUT') {
    requireRole('Admin');
    const email = normalizeEmail(decodeURIComponent(parts[2]));
    if (email === BOOTSTRAP_ADMIN_EMAIL && (body.aktif === false || (body.role && body.role !== 'Admin'))) {
      throw new Error('Akun Admin utama (kurniaandoko6@gmail.com) tidak dapat dinonaktifkan atau diturunkan perannya.');
    }
    const ref = doc(db, 'akunPengguna', email);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Akun tidak ditemukan.');
    const cur = snap.data() as Record<string, unknown>;
    try {
      await updateDoc(ref, {
        namaLengkap: str(body.namaLengkap ?? cur.namaLengkap, 120),
        role: VALID_ROLES.includes(body.role as UserRole) ? body.role : cur.role,
        aktif: typeof body.aktif === 'boolean' ? body.aktif : Boolean(cur.aktif),
        updatedAt: serverTimestamp(),
      });
      return { ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `akunPengguna/${email}`);
    }
  }

  if (parts[0] === 'api' && parts[1] === 'akun' && parts.length === 3 && method === 'DELETE') {
    requireRole('Admin');
    const email = normalizeEmail(decodeURIComponent(parts[2]));
    if (email === BOOTSTRAP_ADMIN_EMAIL) {
      throw new Error('Akun Admin utama (kurniaandoko6@gmail.com) tidak dapat dihapus.');
    }
    try {
      await deleteDoc(doc(db, 'akunPengguna', email));
      return { ok: true } as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `akunPengguna/${email}`);
    }
  }

  // 9. Settings
  if (url === '/api/settings' && method === 'PUT') {
    requireRole('Admin');
    const webhook = str(body.appsScriptWebhookUrl || '', 500);
    if (webhook && !webhook.startsWith('https://script.google.com/')) {
      throw new Error('URL Web App Apps Script harus diawali https://script.google.com/...');
    }
    const ref = doc(db, 'settings', 'main');
    const curSnap = await getDoc(ref);
    const cur = curSnap.exists() ? (curSnap.data() as Record<string, unknown>) : {};
    const nextSettings = {
      schoolName: str(cur.schoolName || DEFAULT_SETTINGS.schoolName, 160),
      loginSchoolName: str(cur.loginSchoolName || DEFAULT_SETTINGS.loginSchoolName, 200),
      tahunAjaran: str(body.tahunAjaran || cur.tahunAjaran || DEFAULT_SETTINGS.tahunAjaran, 30),
      semester: body.semester === 'Ganjil' ? 'Ganjil' : 'Genap',
      appsScriptWebhookUrl: webhook,
      seeded: Boolean(cur.seeded),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(ref, nextSettings, { merge: true });
      return nextSettings as unknown as T;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/main');
    }
  }

  // 10. Sync to Apps Script Webhook (if configured)
  if (url === '/api/apps-script/sync' && method === 'POST') {
    const user = requireRole('Admin');
    const payload = await loadBootstrapData(user);
    const webhook = payload.settings.appsScriptWebhookUrl;
    if (!webhook || !webhook.startsWith('https://script.google.com/')) {
      throw new Error('Atur URL Web App Google Apps Script terlebih dahulu.');
    }
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'syncAll',
        data: {
          AkunPengguna: payload.akun,
          Siswa: payload.siswa,
          Guru: payload.guru,
          WaliAsuh: payload.waliAsuh,
          WaliAsrama: payload.waliAsrama,
          Tendik: payload.tendik,
          Kelas: payload.kelas,
          MataPelajaran: payload.mapel,
          JadwalPelajaran: payload.jadwal,
          PresensiQR: payload.presensiQR,
          SesiScanJadwal: payload.sesiScan,
          StatusAsrama: payload.statusAsrama,
          DataHaid: payload.dataHaid,
        },
      }),
    });
    if (!res.ok) throw new Error(`Gagal sinkron ke Google Sheets (HTTP ${res.status}).`);
    const syncedAt = new Date().toISOString();
    await updateDoc(doc(db, 'settings', 'main'), {
      lastSyncedAt: syncedAt,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, syncedAt } as unknown as T;
  }

  throw new Error(`Endpoint tidak didukung: ${method} ${url}`);
}
