/**
 * =====================================================================
 * SRT-DiHatiKu — Google Apps Script Backend (Code.gs)
 * Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe (SRT 2 Kota Lhokseumawe)
 * =====================================================================
 *
 * CARA PASANG:
 * 1. Buka Google Sheets baru di https://sheets.new
 * 2. Klik menu Ekstensi > Apps Script.
 * 3. Hapus semua isi di file Code.gs, lalu tempel seluruh kode ini.
 * 4. Klik tombol (+) di sebelah "Files" > HTML > beri nama persis: Index
 * 5. Hapus isi Index.html, lalu tempel seluruh isi file Index.html.
 * 6. Pilih fungsi "setupSheets" di toolbar atas, lalu klik "Run" (Jalankan)
 *    sekali saja dan izinkan akses Google Sheets & Google Drive.
 * 7. Klik Deploy > New deployment > pilih "Web app".
 *    - Execute as : Me (Saya)
 *    - Who has access : Anyone (Siapa saja)
 * 8. Klik Deploy dan buka Web App URL yang muncul!
 */

const SCHOOL_NAME = 'SRT 2 Kota Lhokseumawe';
const LOGIN_SCHOOL_NAME = 'Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe';
const DRIVE_FOLDER_NAME = 'SRT-DiHatiKu_Surat_Izin';
const SESSION_TTL_SECONDS = 21600; // 6 jam

const SHEET_SCHEMA = {
  AkunPengguna: ['id', 'username', 'passwordHash', 'namaLengkap', 'role', 'refId', 'aktif', 'createdAt'],
  Siswa: ['id', 'nis', 'nisn', 'nama', 'jenisKelamin', 'jenjang', 'kelasId', 'noHp', 'noHpOrtu', 'namaOrtu', 'alamat', 'kamarAsrama', 'waliAsuhIds', 'waliAsramaIds', 'qrCode', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  Guru: ['id', 'nip', 'nama', 'jenisKelamin', 'jenjang', 'mapelUtama', 'tugasTambahan', 'tugasTambahanDetail', 'noHp', 'email', 'alamat', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  WaliAsuh: ['id', 'nipId', 'nama', 'jenisKelamin', 'jenjangBinaan', 'kelompokAsuh', 'noHp', 'email', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  WaliAsrama: ['id', 'nipId', 'nama', 'jenisKelamin', 'gedungAsrama', 'jenisAsrama', 'noHp', 'email', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  Tendik: ['id', 'nipId', 'nama', 'jenisKelamin', 'jabatan', 'unitKerja', 'noHp', 'email', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  Kelas: ['id', 'namaKelas', 'jenjang', 'tingkat', 'ruang', 'waliKelasId'],
  MataPelajaran: ['id', 'kodeMapel', 'namaMapel', 'jenjang', 'tingkat', 'jumlahJP', 'kelompok'],
  JadwalPelajaran: ['id', 'hari', 'jamKe', 'waktuMulai', 'waktuSelesai', 'kelasId', 'mapelId', 'guruId', 'ruang'],
  PresensiQR: ['id', 'tanggal', 'jadwalId', 'siswaId', 'status', 'waktuScan', 'scannedByUserId', 'scannedByNama'],
  SesiScanJadwal: ['id', 'tanggal', 'jadwalId', 'sudahScan', 'waktuScanPertama', 'guruUserId', 'guruNama', 'totalSiswaScan'],
  StatusAsrama: ['id', 'siswaId', 'tanggal', 'status', 'tanggalMulai', 'tanggalSelesai', 'catatan', 'tindakLanjutWali', 'suratFileId', 'suratFileUrl', 'suratNamaFile', 'sudahKembali', 'tanggalKembaliAktual', 'updatedByUserId', 'updatedByNama', 'updatedAt'],
  DataHaid: ['id', 'siswaId', 'tanggalMulai', 'tanggalSelesai', 'status', 'catatan', 'updatedByUserId', 'updatedByNama', 'updatedAt'],
};

const MULTI_FIELDS = {
  waliAsuhIds: true,
  waliAsramaIds: true,
};

const BOOL_FIELDS = {
  aktif: true,
  sudahScan: true,
  sudahKembali: true,
};

const NUM_FIELDS = {
  tingkat: true,
  jumlahJP: true,
  totalSiswaScan: true,
  photoZoom: true,
  photoOffsetX: true,
  photoOffsetY: true,
};

// ── WEB APP ENTRY ─────────────────────────────────────────────────────
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('SRT-DiHatiKu — ' + SCHOOL_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ── SHEET SETUP & SEED DATA ───────────────────────────────────────────
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMA).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const headers = SHEET_SCHEMA[name];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0B2545')
        .setFontColor('#FFFFFF');
      sh.setFrozenRows(1);
    } else {
      migrateTabSchema_(sh, name);
    }
  });

  // Isi data awal contoh jika tab Siswa masih kosong
  if (readTable_('Guru').length === 0) {
    writeTableObjects_('Guru', [
      { id: 'gr-1', nip: '198604122011011004', nama: 'Teuku Zulfikar, S.Pd.', jenisKelamin: 'L', jenjang: 'SRMA', mapelUtama: 'Matematika', tugasTambahan: 'Wakil Kepala Sekolah', tugasTambahanDetail: 'Kurikulum - SRMA', noHp: '081269001122', email: 'zulfikar@srt2lsm.sch.id', alamat: 'Jl. Merdeka Barat, Lhokseumawe', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'gr-2', nip: '198908212014022003', nama: 'Cut Marlina, S.Pd., M.Pd.', jenisKelamin: 'P', jenjang: 'SRMP', mapelUtama: 'Bahasa Indonesia', tugasTambahan: 'Kepala Perpustakaan', tugasTambahanDetail: '', noHp: '081370112233', email: 'marlina@srt2lsm.sch.id', alamat: 'Jl. Darussalam, Banda Sakti', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'gr-3', nip: '199211172020122011', nama: 'Rahmawati, S.Pd.I.', jenisKelamin: 'P', jenjang: 'SRD', mapelUtama: 'Pendidikan Agama & Tematik', tugasTambahan: 'Tidak Ada', tugasTambahanDetail: '', noHp: '082165334455', email: 'rahmawati@srt2lsm.sch.id', alamat: 'Uteun Kot, Muara Dua', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ]);
  }
  if (readTable_('WaliAsuh').length === 0) {
    writeTableObjects_('WaliAsuh', [
      { id: 'wa-1', nipId: 'WA-001', nama: 'Ustadz Muhammad Nasir', jenisKelamin: 'L', jenjangBinaan: 'SRMP', kelompokAsuh: 'Kelompok Al-Fatih Putra', noHp: '081269110011', email: 'nasir@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wa-2', nipId: 'WA-002', nama: 'Ustadzah Dewi Sartika', jenisKelamin: 'P', jenjangBinaan: 'SRMA', kelompokAsuh: 'Kelompok Khadijah Putri', noHp: '081370220022', email: 'dewi@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wa-3', nipId: 'WA-003', nama: 'Ibu Salma Yanti', jenisKelamin: 'P', jenjangBinaan: 'SRD', kelompokAsuh: 'Kelompok Tunas Harapan', noHp: '082274330033', email: 'salma@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ]);
  }
  if (readTable_('WaliAsrama').length === 0) {
    writeTableObjects_('WaliAsrama', [
      { id: 'wm-1', nipId: 'WM-001', nama: 'Bapak Armansyah', jenisKelamin: 'L', gedungAsrama: 'Gedung Sultan Malikussaleh (A)', jenisAsrama: 'Putra', noHp: '085260440044', email: 'armansyah@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wm-2', nipId: 'WM-002', nama: 'Bapak Rizwan Efendi', jenisKelamin: 'L', gedungAsrama: 'Gedung Sultan Malikussaleh (B)', jenisAsrama: 'Putra', noHp: '085371550055', email: 'rizwan@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'wm-3', nipId: 'WM-003', nama: 'Ibu Cut Ainal Mardiah', jenisKelamin: 'P', gedungAsrama: 'Gedung Cut Meutia (A)', jenisAsrama: 'Putri', noHp: '081269660066', email: 'ainal@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ]);
  }
  if (readTable_('Tendik').length === 0) {
    writeTableObjects_('Tendik', [
      { id: 'td-1', nipId: 'TD-001', nama: 'Rudi Hartono, A.Md.', jenisKelamin: 'L', jabatan: 'Kepala Tata Usaha', unitKerja: 'Administrasi', noHp: '081264880088', email: 'rudi@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'td-2', nipId: 'TD-002', nama: 'Ns. Fitriani, S.Kep.', jenisKelamin: 'P', jabatan: 'Petugas UKS / Kesehatan', unitKerja: 'Klinik Asrama', noHp: '085277990099', email: 'fitri@srt2lsm.sch.id', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ]);
  }
  if (readTable_('Kelas').length === 0) {
    writeTableObjects_('Kelas', [
      { id: 'kl-srd4', namaKelas: 'SRD 4A', jenjang: 'SRD', tingkat: 4, ruang: 'R.101', waliKelasId: 'gr-3' },
      { id: 'kl-srmp7', namaKelas: 'SRMP 7A', jenjang: 'SRMP', tingkat: 7, ruang: 'R.201', waliKelasId: 'gr-2' },
      { id: 'kl-srma10', namaKelas: 'SRMA 10A', jenjang: 'SRMA', tingkat: 10, ruang: 'R.301', waliKelasId: 'gr-1' },
    ]);
  }
  if (readTable_('Siswa').length === 0) {
    writeTableObjects_('Siswa', [
      { id: 'sw-1', nis: '2026001', nisn: '0151234001', nama: 'Aulia Ramadhan', jenisKelamin: 'L', jenjang: 'SRD', kelasId: 'kl-srd4', noHp: '081260100001', noHpOrtu: '081269100001', namaOrtu: 'Bapak Syahrul', alamat: 'Blang Pulo', kamarAsrama: 'Putra A-101', waliAsuhIds: ['wa-1', 'wa-3'], waliAsramaIds: ['wm-1', 'wm-2'], qrCode: 'SRT2-SW-001', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'sw-2', nis: '2026002', nisn: '0121234002', nama: 'Siti Aisyah Putri', jenisKelamin: 'P', jenjang: 'SRMP', kelasId: 'kl-srmp7', noHp: '081260100002', noHpOrtu: '081370100002', namaOrtu: 'Ibu Nurhayati', alamat: 'Kuta Blang', kamarAsrama: 'Putri A-204', waliAsuhIds: ['wa-2', 'wa-3'], waliAsramaIds: ['wm-3'], qrCode: 'SRT2-SW-002', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'sw-3', nis: '2026003', nisn: '0091234003', nama: 'Rayhan Al-Fathir', jenisKelamin: 'L', jenjang: 'SRMA', kelasId: 'kl-srma10', noHp: '081260100003', noHpOrtu: '081264100003', namaOrtu: 'Bapak Mustafa', alamat: 'Keude Aceh', kamarAsrama: 'Putra B-301', waliAsuhIds: ['wa-1', 'wa-2'], waliAsramaIds: ['wm-1', 'wm-2'], qrCode: 'SRT2-SW-003', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
      { id: 'sw-4', nis: '2026004', nisn: '0091234004', nama: 'Nadia Safitri', jenisKelamin: 'P', jenjang: 'SRMA', kelasId: 'kl-srma10', noHp: '081260100004', noHpOrtu: '085277100004', namaOrtu: 'Ibu Zainab', alamat: 'Blang Mangat', kamarAsrama: 'Putri B-302', waliAsuhIds: ['wa-2'], waliAsramaIds: ['wm-3'], qrCode: 'SRT2-SW-004', photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 },
    ]);
  }
  if (readTable_('MataPelajaran').length === 0) {
    writeTableObjects_('MataPelajaran', [
      { id: 'mp-1', kodeMapel: 'SD4-PAI', namaMapel: 'Pendidikan Agama & Budi Pekerti', jenjang: 'SRD', tingkat: 4, jumlahJP: 4, kelompok: 'Wajib' },
      { id: 'mp-2', kodeMapel: 'SMP7-BIND', namaMapel: 'Bahasa Indonesia', jenjang: 'SRMP', tingkat: 7, jumlahJP: 5, kelompok: 'Wajib' },
      { id: 'mp-3', kodeMapel: 'SMA10-MTK', namaMapel: 'Matematika', jenjang: 'SRMA', tingkat: 10, jumlahJP: 4, kelompok: 'Wajib' },
    ]);
  }
  if (readTable_('JadwalPelajaran').length === 0) {
    const hari = getTodayHari_();
    writeTableObjects_('JadwalPelajaran', [
      { id: 'jd-1', hari: hari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '08:50', kelasId: 'kl-srd4', mapelId: 'mp-1', guruId: 'gr-3', ruang: 'R.101' },
      { id: 'jd-2', hari: hari, jamKe: '1-2', waktuMulai: '07:30', waktuSelesai: '08:50', kelasId: 'kl-srmp7', mapelId: 'mp-2', guruId: 'gr-2', ruang: 'R.201' },
      { id: 'jd-3', hari: hari, jamKe: '3-4', waktuMulai: '09:05', waktuSelesai: '10:25', kelasId: 'kl-srma10', mapelId: 'mp-3', guruId: 'gr-1', ruang: 'R.301' },
    ]);
  }
  // Pastikan akun Admin permanen Kurniaandoko selalu tersedia di tab AkunPengguna
  const permanentHash = '8413fc7c1504eb3f6cdb7a105dd22691538410f8c31fe316f0b00cc33832a8de';
  const akunRows = readTable_('AkunPengguna');
  const hasPermAdmin = akunRows.some(function (a) {
    return a.id === 'ak-admin-permanent' || String(a.username || '').toLowerCase() === 'kurniaandoko';
  });
  if (!hasPermAdmin) {
    appendRowObject_('AkunPengguna', {
      id: 'ak-admin-permanent',
      username: 'Kurniaandoko',
      passwordHash: permanentHash,
      namaLengkap: 'Administrator SRT 2',
      role: 'Admin',
      refId: '',
      aktif: true,
      createdAt: new Date().toISOString(),
    });
  }
  return { ok: true, message: 'Semua 13 tab Google Sheets SRT-DiHatiKu berhasil disiapkan.' };
}

// ── HASH & AUTH HELPERS ───────────────────────────────────────────────
function sha256Hex(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    const hex = (b < 0 ? b + 256 : b).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function getTodayISO_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
}

function getTimeNow_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'HH:mm:ss');
}

function getTodayHari_() {
  const days = ['Senin', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[new Date().getDay()] || 'Senin';
}

function genId_(prefix) {
  return prefix + '-' + Utilities.getUuid().slice(0, 8);
}

function createSession_(user) {
  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify(user), SESSION_TTL_SECONDS);
  return token;
}

function requireSession_(token, allowedRoles) {
  if (!token) throw new Error('Sesi tidak valid. Silakan login kembali.');
  const raw = CacheService.getScriptCache().get('sess_' + token);
  if (!raw) throw new Error('Sesi telah berakhir. Silakan login kembali.');
  const user = JSON.parse(raw);
  if (allowedRoles && allowedRoles.length > 0 && allowedRoles.indexOf(user.role) === -1) {
    throw new Error('Akses ditolak untuk peran ' + user.role + '.');
  }
  return user;
}

// ── AUTH ENDPOINTS ────────────────────────────────────────────────────
function getAuthStatus() {
  ensureTabExists_('AkunPengguna');
  const akun = readTable_('AkunPengguna');
  return {
    needsSetup: akun.length === 0,
    schoolName: SCHOOL_NAME,
    loginSchoolName: LOGIN_SCHOOL_NAME,
  };
}

function setupFirstAdmin(username, namaLengkap, password, createRoleAccounts) {
  ensureTabExists_('AkunPengguna');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const existing = readTable_('AkunPengguna');
    if (existing.length > 0) {
      throw new Error('Akun awal sudah diaktifkan. Silakan login.');
    }
    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanName = String(namaLengkap || 'Administrator SRT 2').trim();
    const cleanPwd = String(password || '');
    if (cleanUser.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUser)) {
      throw new Error('Username minimal 3 karakter (huruf, angka, titik, atau strip).');
    }
    if (cleanPwd.length < 6) {
      throw new Error('Password minimal 6 karakter.');
    }
    const hash = sha256Hex(cleanPwd);
    const now = new Date().toISOString();
    const adminRec = {
      id: genId_('ak'),
      username: cleanUser,
      passwordHash: hash,
      namaLengkap: cleanName,
      role: 'Admin',
      refId: '',
      aktif: true,
      createdAt: now,
    };
    appendRowObject_('AkunPengguna', adminRec);

    if (createRoleAccounts) {
      const defaults = [
        { username: 'guru', namaLengkap: 'Teuku Zulfikar, S.Pd.', role: 'Guru', refId: 'gr-1' },
        { username: 'waliasuh', namaLengkap: 'Ustadzah Dewi Sartika', role: 'Wali Asuh', refId: 'wa-2' },
        { username: 'waliasrama', namaLengkap: 'Ibu Cut Ainal Mardiah', role: 'Wali Asrama', refId: 'wm-3' },
        { username: 'tendik', namaLengkap: 'Rudi Hartono, A.Md.', role: 'Tendik', refId: 'td-1' },
      ];
      defaults.forEach(function (d) {
        if (d.username !== cleanUser) {
          appendRowObject_('AkunPengguna', {
            id: genId_('ak'),
            username: d.username,
            passwordHash: hash,
            namaLengkap: d.namaLengkap,
            role: d.role,
            refId: d.refId,
            aktif: true,
            createdAt: now,
          });
        }
      });
    }

    const sessionUser = { id: adminRec.id, username: adminRec.username, namaLengkap: adminRec.namaLengkap, role: adminRec.role };
    const token = createSession_(sessionUser);
    return { token: token, user: sessionUser };
  } finally {
    lock.releaseLock();
  }
}

function loginUser(username, password) {
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanPwd = String(password || '');
  if (!cleanUser || !cleanPwd) throw new Error('Username dan password wajib diisi.');

  const rows = readTable_('AkunPengguna');
  const found = rows.find(function (a) {
    return String(a.username || '').trim().toLowerCase() === cleanUser;
  });
  if (!found) throw new Error('Username atau password salah.');
  if (!found.aktif) throw new Error('Akun Anda sedang dinonaktifkan oleh Admin.');

  const incomingHash = sha256Hex(cleanPwd).toLowerCase();
  if (String(found.passwordHash || '').toLowerCase() !== incomingHash) {
    throw new Error('Username atau password salah.');
  }
  const sessionUser = { id: found.id, username: found.username, namaLengkap: found.namaLengkap, role: found.role, refId: found.refId };
  const token = createSession_(sessionUser);
  return { token: token, user: sessionUser };
}

function logoutUser(token) {
  if (token) CacheService.getScriptCache().remove('sess_' + token);
  return { ok: true };
}

// ── READ ALL DATA ─────────────────────────────────────────────────────
function getAllData(token) {
  const user = requireSession_(token);
  const akunRows = readTable_('AkunPengguna');
  return {
    user: user,
    schoolName: SCHOOL_NAME,
    loginSchoolName: LOGIN_SCHOOL_NAME,
    today: getTodayISO_(),
    hariIni: getTodayHari_(),
    siswa: readTable_('Siswa'),
    guru: readTable_('Guru'),
    waliAsuh: readTable_('WaliAsuh'),
    waliAsrama: readTable_('WaliAsrama'),
    tendik: readTable_('Tendik'),
    kelas: readTable_('Kelas'),
    mapel: readTable_('MataPelajaran'),
    jadwal: readTable_('JadwalPelajaran'),
    presensiQR: readTable_('PresensiQR'),
    sesiScan: readTable_('SesiScanJadwal'),
    statusAsrama: readTable_('StatusAsrama'),
    dataHaid: readTable_('DataHaid'),
    akun: user.role === 'Admin'
      ? akunRows
      : akunRows.filter(function (a) { return a.id === user.id; }).map(function (a) {
          return { id: a.id, username: a.username, namaLengkap: a.namaLengkap, role: a.role, aktif: a.aktif, createdAt: a.createdAt };
        }),
  };
}

// ── MASTER CRUD ───────────────────────────────────────────────────────
function saveRecord(token, tabName, item) {
  const allowedTabs = ['Siswa', 'Guru', 'WaliAsuh', 'WaliAsrama', 'Tendik', 'Kelas', 'MataPelajaran', 'JadwalPelajaran'];
  if (allowedTabs.indexOf(tabName) === -1) throw new Error('Tab tidak diizinkan.');
  requireSession_(token, ['Admin', 'Tendik']);

  const obj = Object.assign({}, item || {});
  if (tabName === 'Siswa') {
    if (!obj.qrCode) obj.qrCode = 'SRT2-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    if (!Array.isArray(obj.waliAsuhIds)) obj.waliAsuhIds = [];
    if (!Array.isArray(obj.waliAsramaIds)) obj.waliAsramaIds = [];
  }
  if (tabName === 'MataPelajaran') {
    obj.tingkat = Number(obj.tingkat) || 1;
    obj.jumlahJP = Math.max(1, Number(obj.jumlahJP) || 2);
  }
  if (tabName === 'Kelas') {
    obj.tingkat = Number(obj.tingkat) || 1;
  }

  if (obj.id) {
    updateRowObject_(tabName, obj.id, obj);
    return obj;
  }
  const prefixMap = { Siswa: 'sw', Guru: 'gr', WaliAsuh: 'wa', WaliAsrama: 'wm', Tendik: 'td', Kelas: 'kl', MataPelajaran: 'mp', JadwalPelajaran: 'jd' };
  obj.id = genId_(prefixMap[tabName] || 'id');
  appendRowObject_(tabName, obj);
  return obj;
}

function deleteRecord(token, tabName, id) {
  const allowedTabs = ['Siswa', 'Guru', 'WaliAsuh', 'WaliAsrama', 'Tendik', 'Kelas', 'MataPelajaran', 'JadwalPelajaran'];
  if (allowedTabs.indexOf(tabName) === -1) throw new Error('Tab tidak diizinkan.');
  requireSession_(token, ['Admin', 'Tendik']);
  deleteRowById_(tabName, id);
  return { ok: true };
}

// ── PRESENSI QR & LIVE SCAN SESSIONS ──────────────────────────────────
function scanPresensiQR(token, tanggal, jadwalId, code, status) {
  const user = requireSession_(token, ['Admin', 'Guru']);
  const siswaList = readTable_('Siswa');
  const q = String(code || '').trim().toLowerCase();
  const sw = siswaList.find(function (s) {
    return String(s.id).toLowerCase() === q ||
      String(s.qrCode).toLowerCase() === q ||
      String(s.nisn).toLowerCase() === q ||
      String(s.nis).toLowerCase() === q;
  });
  if (!sw) throw new Error('Kode QR "' + code + '" tidak cocok dengan data siswa mana pun.');

  const tgl = tanggal || getTodayISO_();
  const nowTime = getTimeNow_();
  const presList = readTable_('PresensiQR');
  const existing = presList.find(function (p) {
    return p.tanggal === tgl && p.jadwalId === jadwalId && p.siswaId === sw.id;
  });

  if (existing) {
    updateRowObject_('PresensiQR', existing.id, Object.assign({}, existing, {
      status: status || 'Hadir',
      waktuScan: nowTime,
      scannedByUserId: user.id,
      scannedByNama: user.namaLengkap,
    }));
  } else {
    appendRowObject_('PresensiQR', {
      id: genId_('pr'),
      tanggal: tgl,
      jadwalId: jadwalId,
      siswaId: sw.id,
      status: status || 'Hadir',
      waktuScan: nowTime,
      scannedByUserId: user.id,
      scannedByNama: user.namaLengkap,
    });
  }

  // Perbarui SesiScanJadwal agar Laporan Live Presensi otomatis "Sudah Scan Barcode"
  const totalForSession = readTable_('PresensiQR').filter(function (p) {
    return p.tanggal === tgl && p.jadwalId === jadwalId;
  }).length;
  const sesiList = readTable_('SesiScanJadwal');
  const existingSesi = sesiList.find(function (sc) {
    return sc.tanggal === tgl && sc.jadwalId === jadwalId;
  });
  if (existingSesi) {
    updateRowObject_('SesiScanJadwal', existingSesi.id, Object.assign({}, existingSesi, {
      sudahScan: true,
      totalSiswaScan: totalForSession,
    }));
  } else {
    appendRowObject_('SesiScanJadwal', {
      id: genId_('sc'),
      tanggal: tgl,
      jadwalId: jadwalId,
      sudahScan: true,
      waktuScanPertama: nowTime,
      guruUserId: user.id,
      guruNama: user.namaLengkap,
      totalSiswaScan: totalForSession,
    });
  }

  return { ok: true, siswaNama: sw.nama, waktuScan: nowTime };
}

// ── UPLOAD SURAT KE GOOGLE DRIVE ──────────────────────────────────────
function uploadSuratDrive(token, filename, dataUrl) {
  requireSession_(token, ['Admin', 'Wali Asuh', 'Wali Asrama']);
  const m = String(dataUrl || '').match(/^data:(application\/pdf|image\/jpeg|image\/png|image\/webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new Error('Format file surat harus PDF, JPG, PNG, atau WEBP.');

  const mime = m[1];
  const decoded = Utilities.base64Decode(m[2]);
  if (decoded.length > 6 * 1024 * 1024) throw new Error('Ukuran file surat maksimal 6 MB.');

  const safeName = String(filename || 'surat_izin').replace(/[^a-zA-Z0-9._-]/g, '_');
  const blob = Utilities.newBlob(decoded, mime, safeName);

  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(DRIVE_FOLDER_NAME);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { fileId: file.getId(), fileUrl: file.getUrl(), filename: safeName };
}

// ── STATUS ASRAMA & DATA HAID ─────────────────────────────────────────
function saveStatusAsrama(token, item) {
  const user = requireSession_(token, ['Admin', 'Wali Asuh', 'Wali Asrama']);
  const status = String(item.status || '');
  const needsLetter = status === 'Pulang' || status === 'Sakit (Pulang ke Rumah)';
  if (needsLetter && (!item.tanggalMulai || !item.tanggalSelesai)) {
    throw new Error('Rentang tanggal izin pulang wajib diisi.');
  }
  if (needsLetter && !item.suratFileUrl) {
    throw new Error(status === 'Pulang' ? 'Wajib upload surat izin pulang.' : 'Wajib upload surat izin atau surat keterangan kontrol dokter.');
  }
  if (status === 'Sakit di Asrama' && !String(item.tindakLanjutWali || '').trim()) {
    throw new Error('Keterangan langkah tindak lanjut dari wali asuh wajib diisi.');
  }
  const rec = {
    id: genId_('sa'),
    siswaId: String(item.siswaId),
    tanggal: String(item.tanggal || getTodayISO_()),
    status: status,
    tanggalMulai: needsLetter ? String(item.tanggalMulai) : '',
    tanggalSelesai: needsLetter ? String(item.tanggalSelesai) : '',
    catatan: String(item.catatan || '').trim(),
    tindakLanjutWali: status === 'Sakit di Asrama' ? String(item.tindakLanjutWali || '').trim() : '',
    suratFileId: needsLetter ? String(item.suratFileId || '') : '',
    suratFileUrl: needsLetter ? String(item.suratFileUrl || '') : '',
    suratNamaFile: needsLetter ? String(item.suratNamaFile || '') : '',
    sudahKembali: status === 'Di Asrama',
    tanggalKembaliAktual: '',
    updatedByUserId: user.id,
    updatedByNama: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  appendRowObject_('StatusAsrama', rec);
  return rec;
}

function markStudentReturned(token, recordId) {
  const user = requireSession_(token, ['Admin', 'Wali Asuh', 'Wali Asrama']);
  const rows = readTable_('StatusAsrama');
  const target = rows.find(function (r) { return r.id === recordId; });
  if (!target) throw new Error('Catatan tidak ditemukan.');
  const today = getTodayISO_();
  updateRowObject_('StatusAsrama', recordId, Object.assign({}, target, {
    sudahKembali: true,
    tanggalKembaliAktual: today,
    updatedByUserId: user.id,
    updatedByNama: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  }));
  appendRowObject_('StatusAsrama', {
    id: genId_('sa'),
    siswaId: target.siswaId,
    tanggal: today,
    status: 'Di Asrama',
    tanggalMulai: '',
    tanggalSelesai: '',
    catatan: 'Telah kembali ke asrama dari status ' + target.status + '.',
    tindakLanjutWali: '',
    suratFileId: '',
    suratFileUrl: '',
    suratNamaFile: '',
    sudahKembali: true,
    tanggalKembaliAktual: today,
    updatedByUserId: user.id,
    updatedByNama: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  });
  return { ok: true };
}

function updateTindakLanjut(token, recordId, text) {
  const user = requireSession_(token, ['Admin', 'Wali Asuh', 'Wali Asrama']);
  const rows = readTable_('StatusAsrama');
  const target = rows.find(function (r) { return r.id === recordId; });
  if (!target) throw new Error('Catatan tidak ditemukan.');
  updateRowObject_('StatusAsrama', recordId, Object.assign({}, target, {
    tindakLanjutWali: String(text || '').trim(),
    updatedByUserId: user.id,
    updatedByNama: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  }));
  return { ok: true };
}

function saveDataHaid(token, item) {
  const user = requireSession_(token, ['Admin', 'Wali Asuh', 'Wali Asrama']);
  const siswa = readTable_('Siswa').find(function (s) { return s.id === item.siswaId; });
  if (!siswa || siswa.jenisKelamin !== 'P') {
    throw new Error('Data haid hanya berlaku untuk siswi perempuan.');
  }
  const rec = {
    id: genId_('hd'),
    siswaId: String(item.siswaId),
    tanggalMulai: String(item.tanggalMulai || getTodayISO_()),
    tanggalSelesai: String(item.tanggalSelesai || ''),
    status: item.status || 'Sedang Haid',
    catatan: String(item.catatan || '').trim(),
    updatedByUserId: user.id,
    updatedByNama: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  };
  appendRowObject_('DataHaid', rec);
  return rec;
}

function finishDataHaid(token, id) {
  const user = requireSession_(token, ['Admin', 'Wali Asuh', 'Wali Asrama']);
  const target = readTable_('DataHaid').find(function (h) { return h.id === id; });
  if (!target) throw new Error('Data haid tidak ditemukan.');
  updateRowObject_('DataHaid', id, Object.assign({}, target, {
    status: 'Selesai',
    tanggalSelesai: getTodayISO_(),
    updatedByUserId: user.id,
    updatedByNama: user.namaLengkap,
    updatedAt: new Date().toISOString(),
  }));
  return { ok: true };
}

// ── MANAJEMEN AKUN PENGGUNA (ADMIN ONLY) ──────────────────────────────
function saveAkun(token, item) {
  requireSession_(token, ['Admin']);
  const cleanUser = String(item.username || '').trim().toLowerCase();
  const cleanName = String(item.namaLengkap || '').trim();
  const cleanPwd = String(item.password || '');
  if (cleanUser.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUser)) {
    throw new Error('Username minimal 3 karakter (hanya huruf, angka, titik, garis bawah, atau strip, tanpa spasi).');
  }
  if (!cleanName) throw new Error('Nama lengkap wajib diisi.');
  if (cleanPwd.length < 6) throw new Error('Password minimal 6 karakter.');
  const existing = readTable_('AkunPengguna').find(function (a) {
    return String(a.username).trim().toLowerCase() === cleanUser;
  });
  if (existing) throw new Error('Username sudah terdaftar.');
  const rec = {
    id: genId_('ak'),
    username: cleanUser,
    passwordHash: sha256Hex(cleanPwd),
    namaLengkap: cleanName,
    role: item.role || 'Guru',
    refId: item.refId ? String(item.refId) : '',
    aktif: true,
    createdAt: new Date().toISOString(),
  };
  appendRowObject_('AkunPengguna', rec);
  return rec;
}

function updateAkun(token, id, patch) {
  requireSession_(token, ['Admin']);
  const rows = readTable_('AkunPengguna');
  const target = rows.find(function (a) { return a.id === id; });
  if (!target) throw new Error('Akun tidak ditemukan.');
  const isPerm = target.id === 'ak-admin-permanent' || String(target.username || '').toLowerCase() === 'kurniaandoko';
  const validRoles = ['Admin', 'Guru', 'Wali Asuh', 'Wali Asrama', 'Tendik'];
  if (isPerm && (patch.aktif === false || (patch.role && patch.role !== 'Admin'))) {
    throw new Error('Akun Admin permanen Kurniaandoko tidak dapat dinonaktifkan atau diubah perannya.');
  }
  const newPwd = typeof patch.password === 'string' ? patch.password : '';
  if (newPwd.length > 0 && newPwd.length < 6) {
    throw new Error('Password baru minimal 6 karakter.');
  }
  const nextRole = (patch.role && validRoles.indexOf(patch.role) !== -1) ? patch.role : target.role;
  const updated = Object.assign({}, target, {
    namaLengkap: patch.namaLengkap ? String(patch.namaLengkap).trim() : target.namaLengkap,
    role: isPerm ? 'Admin' : nextRole,
    refId: typeof patch.refId === 'string' ? patch.refId : target.refId,
    aktif: isPerm ? true : (typeof patch.aktif === 'boolean' ? patch.aktif : target.aktif),
    passwordHash: newPwd.length >= 6 ? sha256Hex(newPwd) : target.passwordHash,
  });
  updateRowObject_('AkunPengguna', id, updated);
  return updated;
}

function toggleAkunActive(token, id) {
  const user = requireSession_(token, ['Admin']);
  if (user.id === id) throw new Error('Tidak dapat menonaktifkan akun sendiri.');
  const target = readTable_('AkunPengguna').find(function (a) { return a.id === id; });
  if (!target) throw new Error('Akun tidak ditemukan.');
  if (target.id === 'ak-admin-permanent' || String(target.username || '').toLowerCase() === 'kurniaandoko') {
    throw new Error('Akun Admin permanen Kurniaandoko tidak dapat dinonaktifkan.');
  }
  updateRowObject_('AkunPengguna', id, Object.assign({}, target, { aktif: !target.aktif }));
  return { ok: true };
}

function deleteAkun(token, id) {
  const user = requireSession_(token, ['Admin']);
  if (user.id === id) throw new Error('Tidak dapat menghapus akun sendiri.');
  const target = readTable_('AkunPengguna').find(function (a) { return a.id === id; });
  if (target && (target.id === 'ak-admin-permanent' || String(target.username || '').toLowerCase() === 'kurniaandoko')) {
    throw new Error('Akun Admin permanen Kurniaandoko tidak dapat dihapus.');
  }
  deleteRowById_('AkunPengguna', id);
  return { ok: true };
}

// ── OPTIONAL WEBHOOK SYNC (dari versi web Node.js) ────────────────────
function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (payload.action === 'login') {
      return jsonOut_(loginUser(payload.username, payload.password));
    }
    if (payload.action === 'syncAll' && payload.data) {
      let skippedPhotos = 0;
      Object.keys(SHEET_SCHEMA).forEach(function (tab) {
        if (Array.isArray(payload.data[tab])) {
          ensureTabExists_(tab);
          const safeItems = payload.data[tab].map(function (item) {
            if (!item || typeof item !== 'object') return item;
            const copy = Object.assign({}, item);
            if (typeof copy.photoUrl === 'string' && copy.photoUrl.length > 48000) {
              copy.photoUrl = '';
              skippedPhotos++;
            }
            return copy;
          });
          writeTableObjects_(tab, safeItems);
        }
      });
      return jsonOut_({ ok: true, syncedAt: new Date().toISOString(), skippedPhotos: skippedPhotos });
    }
    return jsonOut_({ ok: false, error: 'Aksi tidak dikenal.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err.message || err) });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ── INTERNAL SHEET HELPERS ────────────────────────────────────────────
function migrateTabSchema_(sh, tabName) {
  const targetHeaders = SHEET_SCHEMA[tabName];
  const lastCol = sh.getLastColumn();
  if (lastCol === 0) return;
  const currentHeaders = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  const sameOrder = currentHeaders.length === targetHeaders.length &&
    targetHeaders.every(function (h, i) { return currentHeaders[i] === h; });
  if (sameOrder) return;

  const lastRow = sh.getLastRow();
  const dataObjs = [];
  if (lastRow >= 2) {
    const rawRows = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
    rawRows.forEach(function (row) {
      if (row[0] === '') return;
      const obj = {};
      currentHeaders.forEach(function (h, idx) { obj[h] = row[idx]; });
      dataObjs.push(obj);
    });
  }
  sh.clearContents();
  const newRows = [targetHeaders].concat(dataObjs.map(function (obj) {
    return targetHeaders.map(function (h) {
      return obj[h] === undefined || obj[h] === null ? '' : obj[h];
    });
  }));
  sh.getRange(1, 1, newRows.length, targetHeaders.length).setValues(newRows);
  sh.getRange(1, 1, 1, targetHeaders.length).setFontWeight('bold').setBackground('#0B2545').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
}

function ensureTabExists_(tabName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(tabName);
  if (!sh) {
    sh = ss.insertSheet(tabName);
    const headers = SHEET_SCHEMA[tabName];
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0B2545').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  } else {
    migrateTabSchema_(sh, tabName);
  }
  return sh;
}

function readTable_(tabName) {
  const sh = ensureTabExists_(tabName);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const headers = SHEET_SCHEMA[tabName];
  const values = sh.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values.filter(function (r) { return r[0] !== ''; }).map(function (row) {
    const obj = {};
    headers.forEach(function (h, idx) {
      const v = row[idx];
      if (MULTI_FIELDS[h]) {
        obj[h] = v ? String(v).split(';').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      } else if (BOOL_FIELDS[h]) {
        obj[h] = String(v).toLowerCase() === 'true' || v === true;
      } else if (NUM_FIELDS[h]) {
        obj[h] = v === '' || v === null || v === undefined ? (h === 'photoZoom' ? 1 : 0) : Number(v);
      } else {
        obj[h] = v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd') : String(v == null ? '' : v);
      }
    });
    return obj;
  });
}

function toRow_(tabName, obj) {
  return SHEET_SCHEMA[tabName].map(function (h) {
    const v = obj[h];
    if (MULTI_FIELDS[h]) return Array.isArray(v) ? v.join(';') : String(v || '');
    if (v === undefined || v === null) return '';
    if (typeof v === 'string' && v.length > 48000) return v.slice(0, 48000);
    return v;
  });
}

function appendRowObject_(tabName, obj) {
  const sh = ensureTabExists_(tabName);
  sh.appendRow(toRow_(tabName, obj));
}

function updateRowObject_(tabName, id, obj) {
  const sh = ensureTabExists_(tabName);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) throw new Error('Data tidak ditemukan.');
  const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.getRange(i + 2, 1, 1, SHEET_SCHEMA[tabName].length).setValues([toRow_(tabName, obj)]);
      return;
    }
  }
  throw new Error('Data tidak ditemukan.');
}

function deleteRowById_(tabName, id) {
  const sh = ensureTabExists_(tabName);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return;
  const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.deleteRow(i + 2);
      return;
    }
  }
}

function writeTableObjects_(tabName, items) {
  const sh = ensureTabExists_(tabName);
  const headers = SHEET_SCHEMA[tabName];
  sh.clearContents();
  const rows = [headers].concat(items.map(function (item) { return toRow_(tabName, item); }));
  sh.getRange(1, 1, rows.length, headers.length).setValues(rows);
  sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0B2545').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
}
