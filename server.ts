import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type { SessionUser, UserRole } from './src/types';
import {
  loadDb,
  saveDb,
  sha256Hex,
  timingSafeHashEquals,
  UPLOAD_DIR,
  type DatabaseSchema,
} from './server/store';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface AuthedRequest extends Request {
  sessionUser?: SessionUser;
}

function signToken(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...user,
      exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): SessionUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    if (!timingSafeHashEquals(sig, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return null;
    return {
      id: String(decoded.id),
      username: String(decoded.username),
      namaLengkap: String(decoded.namaLengkap),
      role: decoded.role as UserRole,
      refId: decoded.refId ? String(decoded.refId) : undefined,
    };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak valid. Silakan login terlebih dahulu.' });
    return;
  }
  const user = verifyToken(header.slice(7).trim());
  if (!user) {
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login kembali.' });
    return;
  }
  const db = loadDb();
  const exists = db.akun.find((a) => a.id === user.id && a.aktif);
  if (!exists) {
    res.status(401).json({ error: 'Akun tidak ditemukan atau telah dinonaktifkan.' });
    return;
  }
  req.sessionUser = {
    id: exists.id,
    username: exists.username,
    namaLengkap: exists.namaLengkap,
    role: exists.role,
    refId: exists.refId,
  };
  next();
}

function requireRoles(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.sessionUser || !roles.includes(req.sessionUser.role)) {
      res.status(403).json({ error: 'Akses ditolak untuk peran Anda.' });
      return;
    }
    next();
  };
}

function sanitizePhotoUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.trim()) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  if (trimmed.startsWith('data:image/jpeg;base64,')) return trimmed;
  if (trimmed.startsWith('data:image/png;base64,')) return trimmed;
  if (trimmed.startsWith('data:image/webp;base64,')) return trimmed;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  return '';
}

function isValidAppsScriptUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'script.google.com';
  } catch {
    return false;
  }
}

function safeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function buildClientPayload(db: DatabaseSchema, user: SessionUser) {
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
    akun:
      user.role === 'Admin'
        ? db.akun
        : db.akun
            .filter((a) => a.id === user.id)
            .map(({ passwordHash: _ph, ...rest }) => rest),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ── AUTH ROUTES ──────────────────────────────────────────────
  app.get('/api/auth/status', (_req, res) => {
    const db = loadDb();
    res.json({
      needsSetup: db.akun.length === 0,
      loginSchoolName: db.settings.loginSchoolName,
      schoolName: db.settings.schoolName,
    });
  });

  // First-run atomic Admin claim (locks permanently once AkunPengguna has any account)
  app.post('/api/auth/setup', (req, res) => {
    const db = loadDb();
    if (db.akun.length > 0) {
      res.status(403).json({ error: 'Akun awal sudah diaktifkan. Silakan login.' });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const namaLengkap = String(req.body?.namaLengkap || 'Administrator SRT 2').trim();
    const password = String(req.body?.password || '');
    const createRoleAccounts = Boolean(req.body?.createRoleAccounts);

    if (username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      res.status(400).json({ error: 'Username minimal 3 karakter (huruf, angka, titik, atau strip).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const hash = sha256Hex(password);
    const now = new Date().toISOString();
    const adminAcc = {
      id: safeId('ak'),
      username,
      passwordHash: hash,
      namaLengkap,
      role: 'Admin' as UserRole,
      aktif: true,
      createdAt: now,
    };
    db.akun.push(adminAcc);

    if (createRoleAccounts) {
      const defaults: Array<{ u: string; n: string; r: UserRole; ref?: string }> = [
        { u: 'guru', n: 'Teuku Zulfikar, S.Pd.', r: 'Guru', ref: 'gr-1' },
        { u: 'waliasuh', n: 'Ustadzah Dewi Sartika', r: 'Wali Asuh', ref: 'wa-2' },
        { u: 'waliasrama', n: 'Ibu Cut Ainal Mardiah', r: 'Wali Asrama', ref: 'wm-3' },
        { u: 'tendik', n: 'Rudi Hartono, A.Md.', r: 'Tendik', ref: 'td-1' },
      ];
      for (const d of defaults) {
        if (d.u !== username) {
          db.akun.push({
            id: safeId('ak'),
            username: d.u,
            passwordHash: hash,
            namaLengkap: d.n,
            role: d.r,
            refId: d.ref,
            aktif: true,
            createdAt: now,
          });
        }
      }
    }

    saveDb(db);
    const sessionUser: SessionUser = {
      id: adminAcc.id,
      username: adminAcc.username,
      namaLengkap: adminAcc.namaLengkap,
      role: adminAcc.role,
    };
    res.json({
      token: signToken(sessionUser),
      user: sessionUser,
      data: buildClientPayload(db, sessionUser),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = loadDb();
    if (db.akun.length === 0) {
      res.status(400).json({ error: 'Belum ada akun terdaftar. Selesaikan aktivasi admin terlebih dahulu.' });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const account = db.akun.find((a) => a.username.toLowerCase() === username);
    if (!account) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }
    if (!account.aktif) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Administrator.' });
      return;
    }

    const incomingHash = sha256Hex(password);
    if (!account.passwordHash || !timingSafeHashEquals(incomingHash, account.passwordHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const sessionUser: SessionUser = {
      id: account.id,
      username: account.username,
      namaLengkap: account.namaLengkap,
      role: account.role,
      refId: account.refId,
    };
    res.json({
      token: signToken(sessionUser),
      user: sessionUser,
      data: buildClientPayload(db, sessionUser),
    });
  });

  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    res.json(buildClientPayload(db, req.sessionUser!));
  });

  // ── DOCUMENT UPLOAD & DOWNLOAD (Surat Izin / Surat Dokter) ──
  app.post(
    '/api/documents',
    requireAuth,
    requireRoles('Admin', 'Wali Asuh', 'Wali Asrama'),
    (req: AuthedRequest, res) => {
      const filename = String(req.body?.filename || 'surat_lampiran').replace(/[^a-zA-Z0-9._-]/g, '_');
      const dataUrl = String(req.body?.dataUrl || '');
      const match = dataUrl.match(/^data:(application\/pdf|image\/jpeg|image\/png|image\/webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Format file harus PDF, JPG, PNG, atau WEBP.' });
        return;
      }
      const mimeType = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 6 * 1024 * 1024) {
        res.status(400).json({ error: 'Ukuran file maksimal 6 MB.' });
        return;
      }
      const extMap: Record<string, string> = {
        'application/pdf': '.pdf',
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
      };
      const id = safeId('doc');
      const diskName = `${crypto.randomUUID()}${extMap[mimeType]}`;
      const targetPath = path.resolve(UPLOAD_DIR, diskName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Path tidak valid.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      const db = loadDb();
      const docRecord = {
        id,
        filename,
        mimeType,
        sizeBytes: buffer.length,
        uploadedAt: new Date().toISOString(),
        uploadedBy: req.sessionUser!.namaLengkap,
        diskName,
      };
      db.documents.push(docRecord);
      saveDb(db);
      res.json({ id, filename, mimeType, sizeBytes: buffer.length });
    }
  );

  app.get('/api/documents/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const doc = db.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Dokumen surat tidak ditemukan.' });
      return;
    }
    const targetPath = path.resolve(UPLOAD_DIR, doc.diskName);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'File dokumen tidak tersedia.' });
      return;
    }
    const buffer = fs.readFileSync(targetPath);
    res.json({
      id: doc.id,
      filename: doc.filename,
      mimeType: doc.mimeType,
      dataUrl: `data:${doc.mimeType};base64,${buffer.toString('base64')}`,
    });
  });

  // ── GENERIC MASTER CRUD HANDLERS ─────────────────────────────
  type CollectionKey = 'siswa' | 'guru' | 'waliAsuh' | 'waliAsrama' | 'tendik' | 'kelas' | 'mapel' | 'jadwal';

  function registerCrud(collection: CollectionKey, prefix: string, writeRoles: UserRole[]) {
    app.post(`/api/${collection}`, requireAuth, requireRoles(...writeRoles), (req: AuthedRequest, res) => {
      const db = loadDb();
      const body = req.body || {};
      const item = { ...body, id: safeId(prefix) };
      if ('photoUrl' in item) item.photoUrl = sanitizePhotoUrl(item.photoUrl);
      if (collection === 'siswa') {
        item.qrCode = item.qrCode || `SRT2-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        item.waliAsuhIds = Array.isArray(item.waliAsuhIds) ? item.waliAsuhIds : [];
        item.waliAsramaIds = Array.isArray(item.waliAsramaIds) ? item.waliAsramaIds : [];
      }
      if (collection === 'mapel') {
        item.tingkat = Number(item.tingkat) || 1;
        item.jumlahJP = Math.max(1, Number(item.jumlahJP) || 2);
      }
      if (collection === 'kelas') {
        item.tingkat = Number(item.tingkat) || 1;
      }
      (db[collection] as unknown[]).unshift(item);
      saveDb(db);
      res.status(201).json(item);
    });

    app.put(`/api/${collection}/:id`, requireAuth, requireRoles(...writeRoles), (req: AuthedRequest, res) => {
      const db = loadDb();
      const list = db[collection] as unknown as Array<{ id: string } & Record<string, unknown>>;
      const idx = list.findIndex((i) => i.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data tidak ditemukan.' });
        return;
      }
      const nextItem = { ...list[idx], ...req.body, id: list[idx].id };
      if ('photoUrl' in nextItem) nextItem.photoUrl = sanitizePhotoUrl(nextItem.photoUrl);
      if (collection === 'siswa') {
        nextItem.waliAsuhIds = Array.isArray(nextItem.waliAsuhIds) ? nextItem.waliAsuhIds : [];
        nextItem.waliAsramaIds = Array.isArray(nextItem.waliAsramaIds) ? nextItem.waliAsramaIds : [];
      }
      if (collection === 'mapel') {
        nextItem.tingkat = Number(nextItem.tingkat) || 1;
        nextItem.jumlahJP = Math.max(1, Number(nextItem.jumlahJP) || 2);
      }
      if (collection === 'kelas') {
        nextItem.tingkat = Number(nextItem.tingkat) || 1;
      }
      list[idx] = nextItem;
      saveDb(db);
      res.json(nextItem);
    });

    app.delete(`/api/${collection}/:id`, requireAuth, requireRoles(...writeRoles), (req: AuthedRequest, res) => {
      const db = loadDb();
      const list = db[collection] as Array<{ id: string }>;
      const before = list.length;
      db[collection] = list.filter((i) => i.id !== req.params.id) as never;
      if ((db[collection] as unknown[]).length === before) {
        res.status(404).json({ error: 'Data tidak ditemukan.' });
        return;
      }
      saveDb(db);
      res.json({ ok: true });
    });
  }

  registerCrud('siswa', 'sw', ['Admin', 'Tendik']);
  registerCrud('guru', 'gr', ['Admin', 'Tendik']);
  registerCrud('waliAsuh', 'wa', ['Admin', 'Tendik']);
  registerCrud('waliAsrama', 'wm', ['Admin', 'Tendik']);
  registerCrud('tendik', 'td', ['Admin', 'Tendik']);
  registerCrud('kelas', 'kl', ['Admin', 'Tendik']);
  registerCrud('mapel', 'mp', ['Admin', 'Tendik']);
  registerCrud('jadwal', 'jd', ['Admin', 'Tendik']);

  // ── PRESENSI QR & LIVE SCAN SESSIONS ─────────────────────────
  app.post(
    '/api/presensi-qr/scan',
    requireAuth,
    requireRoles('Admin', 'Guru'),
    (req: AuthedRequest, res) => {
      const db = loadDb();
      const tanggal = String(req.body?.tanggal || '');
      const jadwalId = String(req.body?.jadwalId || '');
      const qrOrSiswaId = String(req.body?.code || '').trim();
      const status = (req.body?.status || 'Hadir') as 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

      if (!tanggal || !jadwalId || !qrOrSiswaId) {
        res.status(400).json({ error: 'Tanggal, jadwal, dan kode QR siswa wajib diisi.' });
        return;
      }
      const jadwal = db.jadwal.find((j) => j.id === jadwalId);
      if (!jadwal) {
        res.status(404).json({ error: 'Jadwal pelajaran tidak ditemukan.' });
        return;
      }
      const siswa = db.siswa.find(
        (s) =>
          s.id === qrOrSiswaId ||
          s.qrCode.toLowerCase() === qrOrSiswaId.toLowerCase() ||
          s.nisn === qrOrSiswaId ||
          s.nis === qrOrSiswaId
      );
      if (!siswa) {
        res.status(404).json({ error: `Kode QR "${qrOrSiswaId}" tidak cocok dengan data siswa mana pun.` });
        return;
      }

      const nowTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });

      const existingIdx = db.presensiQR.findIndex(
        (p) => p.tanggal === tanggal && p.jadwalId === jadwalId && p.siswaId === siswa.id
      );
      let record;
      if (existingIdx >= 0) {
        db.presensiQR[existingIdx] = {
          ...db.presensiQR[existingIdx],
          status,
          waktuScan: nowTime,
          scannedByUserId: req.sessionUser!.id,
          scannedByNama: req.sessionUser!.namaLengkap,
        };
        record = db.presensiQR[existingIdx];
      } else {
        record = {
          id: safeId('pr'),
          tanggal,
          jadwalId,
          siswaId: siswa.id,
          status,
          waktuScan: nowTime,
          scannedByUserId: req.sessionUser!.id,
          scannedByNama: req.sessionUser!.namaLengkap,
        };
        db.presensiQR.unshift(record);
      }

      // Update SesiScanJadwal so Laporan Live Presensi immediately marks "Sudah Scan Barcode"
      const totalForSession = db.presensiQR.filter(
        (p) => p.tanggal === tanggal && p.jadwalId === jadwalId
      ).length;
      const sesiIdx = db.sesiScan.findIndex(
        (s) => s.tanggal === tanggal && s.jadwalId === jadwalId
      );
      let sesi;
      if (sesiIdx >= 0) {
        db.sesiScan[sesiIdx] = {
          ...db.sesiScan[sesiIdx],
          sudahScan: true,
          totalSiswaScan: totalForSession,
        };
        sesi = db.sesiScan[sesiIdx];
      } else {
        sesi = {
          id: safeId('sc'),
          tanggal,
          jadwalId,
          sudahScan: true,
          waktuScanPertama: nowTime,
          guruUserId: req.sessionUser!.id,
          guruNama: req.sessionUser!.namaLengkap,
          totalSiswaScan: totalForSession,
        };
        db.sesiScan.unshift(sesi);
      }

      saveDb(db);
      res.json({ record, siswa, sesi });
    }
  );

  // ── STATUS ASRAMA (Pulang, Sakit Pulang, Sakit di Asrama) ────
  app.post(
    '/api/status-asrama',
    requireAuth,
    requireRoles('Admin', 'Wali Asuh', 'Wali Asrama'),
    (req: AuthedRequest, res) => {
      const db = loadDb();
      const {
        siswaId,
        tanggal,
        status,
        tanggalMulai,
        tanggalSelesai,
        catatan,
        tindakLanjutWali,
        suratDocumentId,
        suratNamaFile,
      } = req.body || {};

      if (!siswaId || !status) {
        res.status(400).json({ error: 'Siswa dan status asrama wajib diisi.' });
        return;
      }
      const needsLetter = status === 'Pulang' || status === 'Sakit (Pulang ke Rumah)';
      if (needsLetter && (!tanggalMulai || !tanggalSelesai)) {
        res.status(400).json({ error: 'Rentang tanggal izin pulang wajib diisi.' });
        return;
      }
      if (needsLetter && !suratDocumentId) {
        res.status(400).json({
          error:
            status === 'Pulang'
              ? 'Wajib mengunggah surat izin pulang.'
              : 'Wajib mengunggah surat izin atau surat keterangan kontrol dari dokter.',
        });
        return;
      }
      if (status === 'Sakit di Asrama' && !String(tindakLanjutWali || '').trim()) {
        res.status(400).json({
          error: 'Keterangan langkah tindak lanjut dari wali asuh wajib diisi untuk siswa sakit di asrama.',
        });
        return;
      }

      const item = {
        id: safeId('sa'),
        siswaId: String(siswaId),
        tanggal: String(tanggal || new Date().toISOString().slice(0, 10)),
        status,
        tanggalMulai: needsLetter ? String(tanggalMulai) : undefined,
        tanggalSelesai: needsLetter ? String(tanggalSelesai) : undefined,
        catatan: String(catatan || '').trim(),
        tindakLanjutWali: status === 'Sakit di Asrama' ? String(tindakLanjutWali || '').trim() : undefined,
        suratDocumentId: needsLetter ? String(suratDocumentId) : undefined,
        suratNamaFile: needsLetter ? String(suratNamaFile || 'surat.pdf') : undefined,
        sudahKembali: status === 'Di Asrama',
        updatedByUserId: req.sessionUser!.id,
        updatedByNama: req.sessionUser!.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      db.statusAsrama.unshift(item);
      saveDb(db);
      res.status(201).json(item);
    }
  );

  app.put(
    '/api/status-asrama/:id/kembali',
    requireAuth,
    requireRoles('Admin', 'Wali Asuh', 'Wali Asrama'),
    (req: AuthedRequest, res) => {
      const db = loadDb();
      const idx = db.statusAsrama.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Catatan status asrama tidak ditemukan.' });
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      db.statusAsrama[idx] = {
        ...db.statusAsrama[idx],
        sudahKembali: true,
        tanggalKembaliAktual: today,
        updatedByUserId: req.sessionUser!.id,
        updatedByNama: req.sessionUser!.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      // Automatically record student back "Di Asrama"
      const backRecord = {
        id: safeId('sa'),
        siswaId: db.statusAsrama[idx].siswaId,
        tanggal: today,
        status: 'Di Asrama' as const,
        catatan: `Telah kembali ke asrama dari status ${db.statusAsrama[idx].status}.`,
        sudahKembali: true,
        updatedByUserId: req.sessionUser!.id,
        updatedByNama: req.sessionUser!.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      db.statusAsrama.unshift(backRecord);
      saveDb(db);
      res.json({ updated: db.statusAsrama.find((s) => s.id === req.params.id), backRecord });
    }
  );

  app.put(
    '/api/status-asrama/:id/tindak-lanjut',
    requireAuth,
    requireRoles('Admin', 'Wali Asuh', 'Wali Asrama'),
    (req: AuthedRequest, res) => {
      const db = loadDb();
      const idx = db.statusAsrama.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data tidak ditemukan.' });
        return;
      }
      db.statusAsrama[idx] = {
        ...db.statusAsrama[idx],
        tindakLanjutWali: String(req.body?.tindakLanjutWali || '').trim(),
        sudahKembali: Boolean(req.body?.sudahSembuh ? true : db.statusAsrama[idx].sudahKembali),
        updatedByUserId: req.sessionUser!.id,
        updatedByNama: req.sessionUser!.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      saveDb(db);
      res.json(db.statusAsrama[idx]);
    }
  );

  // ── DATA HAID (Khusus Siswi Perempuan) ───────────────────────
  app.post(
    '/api/data-haid',
    requireAuth,
    requireRoles('Admin', 'Wali Asuh', 'Wali Asrama'),
    (req: AuthedRequest, res) => {
      const db = loadDb();
      const siswaId = String(req.body?.siswaId || '');
      const siswa = db.siswa.find((s) => s.id === siswaId);
      if (!siswa || siswa.jenisKelamin !== 'P') {
        res.status(400).json({ error: 'Data haid hanya berlaku untuk siswi perempuan.' });
        return;
      }
      const item = {
        id: safeId('hd'),
        siswaId,
        tanggalMulai: String(req.body?.tanggalMulai || new Date().toISOString().slice(0, 10)),
        tanggalSelesai: req.body?.tanggalSelesai ? String(req.body.tanggalSelesai) : undefined,
        status: (req.body?.status || 'Sedang Haid') as 'Sedang Haid' | 'Selesai',
        catatan: String(req.body?.catatan || '').trim(),
        updatedByUserId: req.sessionUser!.id,
        updatedByNama: req.sessionUser!.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      db.dataHaid.unshift(item);
      saveDb(db);
      res.status(201).json(item);
    }
  );

  app.put(
    '/api/data-haid/:id',
    requireAuth,
    requireRoles('Admin', 'Wali Asuh', 'Wali Asrama'),
    (req: AuthedRequest, res) => {
      const db = loadDb();
      const idx = db.dataHaid.findIndex((h) => h.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data haid tidak ditemukan.' });
        return;
      }
      db.dataHaid[idx] = {
        ...db.dataHaid[idx],
        status: req.body?.status || 'Selesai',
        tanggalSelesai: req.body?.tanggalSelesai || new Date().toISOString().slice(0, 10),
        catatan: req.body?.catatan ?? db.dataHaid[idx].catatan,
        updatedByUserId: req.sessionUser!.id,
        updatedByNama: req.sessionUser!.namaLengkap,
        updatedAt: new Date().toISOString(),
      };
      saveDb(db);
      res.json(db.dataHaid[idx]);
    }
  );

  // ── AKUN PENGGUNA & APPS SCRIPT SYNC (Admin Only) ────────────
  const VALID_ROLES: UserRole[] = ['Admin', 'Guru', 'Wali Asuh', 'Wali Asrama', 'Tendik'];

  app.post('/api/akun', requireAuth, requireRoles('Admin'), (req, res) => {
    const db = loadDb();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const namaLengkap = String(req.body?.namaLengkap || '').trim();
    const role = req.body?.role as UserRole;

    if (username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      res.status(400).json({
        error: 'Username minimal 3 karakter (hanya huruf, angka, titik, garis bawah, atau strip, tanpa spasi).',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    if (!namaLengkap) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Peran akun tidak valid.' });
      return;
    }
    if (db.akun.some((a) => a.username.toLowerCase() === username)) {
      res.status(409).json({ error: `Username "${username}" sudah terdaftar.` });
      return;
    }
    const item = {
      id: safeId('ak'),
      username,
      passwordHash: sha256Hex(password),
      namaLengkap,
      role,
      refId: req.body?.refId ? String(req.body.refId) : undefined,
      aktif: true,
      createdAt: new Date().toISOString(),
    };
    db.akun.push(item);
    saveDb(db);
    res.status(201).json(item);
  });

  app.put('/api/akun/:id', requireAuth, requireRoles('Admin'), (req, res) => {
    const db = loadDb();
    const idx = db.akun.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    const current = db.akun[idx];
    const isPermanent =
      current.id === 'ak-admin-permanent' || current.username.toLowerCase() === 'kurniaandoko';
    if (isPermanent && (req.body?.aktif === false || (req.body?.role && req.body.role !== 'Admin'))) {
      res.status(400).json({
        error: 'Akun Admin permanen Kurniaandoko tidak dapat dinonaktifkan atau diubah perannya.',
      });
      return;
    }
    if (
      typeof req.body?.password === 'string' &&
      req.body.password.length > 0 &&
      req.body.password.length < 6
    ) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }
    const nextHash =
      typeof req.body?.password === 'string' && req.body.password.length >= 6
        ? sha256Hex(req.body.password)
        : current.passwordHash;
    const nextRole =
      typeof req.body?.role === 'string' && VALID_ROLES.includes(req.body.role as UserRole)
        ? (req.body.role as UserRole)
        : current.role;
    db.akun[idx] = {
      ...current,
      namaLengkap: req.body?.namaLengkap ? String(req.body.namaLengkap).trim() : current.namaLengkap,
      role: isPermanent ? 'Admin' : nextRole,
      refId: typeof req.body?.refId === 'string' ? req.body.refId || undefined : current.refId,
      aktif: isPermanent
        ? true
        : typeof req.body?.aktif === 'boolean'
        ? req.body.aktif
        : current.aktif,
      passwordHash: nextHash,
    };
    saveDb(db);
    res.json(db.akun[idx]);
  });

  app.delete('/api/akun/:id', requireAuth, requireRoles('Admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const target = db.akun.find((a) => a.id === req.params.id);
    if (
      target &&
      (target.id === 'ak-admin-permanent' || target.username.toLowerCase() === 'kurniaandoko')
    ) {
      res.status(400).json({ error: 'Akun Admin permanen Kurniaandoko tidak dapat dihapus.' });
      return;
    }
    if (req.params.id === req.sessionUser!.id) {
      res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
      return;
    }
    db.akun = db.akun.filter((a) => a.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.put('/api/settings', requireAuth, requireRoles('Admin'), (req, res) => {
    const db = loadDb();
    const webhook = String(req.body?.appsScriptWebhookUrl || '').trim();
    if (!isValidAppsScriptUrl(webhook)) {
      res.status(400).json({
        error: 'URL Web App Apps Script harus menggunakan https://script.google.com/...',
      });
      return;
    }
    db.settings = {
      ...db.settings,
      tahunAjaran: String(req.body?.tahunAjaran || db.settings.tahunAjaran),
      semester: req.body?.semester === 'Ganjil' ? 'Ganjil' : 'Genap',
      appsScriptWebhookUrl: webhook,
    };
    saveDb(db);
    res.json(db.settings);
  });

  app.get('/api/apps-script/files', requireAuth, requireRoles('Admin'), (_req, res) => {
    try {
      const baseDir = path.resolve(process.cwd(), 'appsscript');
      const codeGsPath = path.resolve(baseDir, 'Code.gs');
      const indexHtmlPath = path.resolve(baseDir, 'Index.html');
      if (
        !codeGsPath.startsWith(baseDir + path.sep) ||
        !indexHtmlPath.startsWith(baseDir + path.sep)
      ) {
        res.status(403).json({ error: 'Akses file tidak valid.' });
        return;
      }
      const codeGs = fs.existsSync(codeGsPath) ? fs.readFileSync(codeGsPath, 'utf8') : '';
      const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, 'utf8') : '';
      res.json({ codeGs, indexHtml });
    } catch {
      res.status(500).json({ error: 'Gagal membaca berkas Google Apps Script.' });
    }
  });

  app.post('/api/apps-script/sync', requireAuth, requireRoles('Admin'), async (req, res) => {
    const db = loadDb();
    const overrideUrl =
      typeof req.body?.appsScriptWebhookUrl === 'string'
        ? req.body.appsScriptWebhookUrl.trim()
        : '';
    const url = overrideUrl || db.settings.appsScriptWebhookUrl;
    if (!url || !isValidAppsScriptUrl(url)) {
      res.status(400).json({
        error: 'Atur URL Web App Google Apps Script (https://script.google.com/.../exec) terlebih dahulu.',
      });
      return;
    }
    if (url.endsWith('/dev')) {
      res.status(400).json({
        error: 'URL berakhiran /dev hanya untuk pemilik script. Gunakan URL Web App berakhiran /exec dari Deploy > Manage deployments.',
      });
      return;
    }
    if (overrideUrl && overrideUrl !== db.settings.appsScriptWebhookUrl) {
      db.settings.appsScriptWebhookUrl = overrideUrl;
      saveDb(db);
    }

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

    try {
      const response = await fetch(url, {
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
      const rawText = await response.text();
      let parsed: { ok?: boolean; error?: string; syncedAt?: string; skippedPhotos?: number } | null = null;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
      if (!response.ok) {
        res.status(502).json({
          error: parsed?.error || `Gagal sinkron ke Google Sheets (HTTP ${response.status}).`,
        });
        return;
      }
      if (!parsed) {
        if (rawText.trim().startsWith('<')) {
          res.status(502).json({
            error:
              'Apps Script meminta login Google. Ubah "Who has access" menjadi "Anyone" lalu deploy ulang sebagai New version.',
          });
          return;
        }
        res.status(502).json({
          error: 'Respons dari Google Apps Script tidak valid. Pastikan Code.gs sudah diperbarui dan di-deploy ulang.',
        });
        return;
      }
      if (parsed.ok === false) {
        res.status(502).json({ error: parsed.error || 'Apps Script menolak sinkronisasi.' });
        return;
      }
      db.settings.lastSyncedAt = parsed.syncedAt || new Date().toISOString();
      saveDb(db);
      res.json({
        ok: true,
        syncedAt: db.settings.lastSyncedAt,
        skippedPhotos: skippedPhotos + (parsed.skippedPhotos || 0),
      });
    } catch {
      res.status(502).json({ error: 'Tidak dapat menghubungi URL Google Apps Script.' });
    }
  });

  // ── VITE MIDDLEWARE / STATIC DIST ────────────────────────────
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SRT-DiHatiKu server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
