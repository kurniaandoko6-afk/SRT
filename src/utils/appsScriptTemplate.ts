/**
 * Generates a ready-to-deploy Google Apps Script (Code.gs) matching
 * the exact SRT-DiHatiKu Google Sheets tabs and SHA-256 AkunPengguna validation.
 */
export const APPS_SCRIPT_CODE_GS = `/**
 * SRT-DiHatiKu — Backend Google Apps Script
 * SRT 2 Kota Lhokseumawe (Sekolah Rakyat Terintegrasi 2 Kota Lhokseumawe)
 *
 * CARA PASANG:
 * 1. Buat Google Spreadsheet baru.
 * 2. Klik Ekstensi > Apps Script, hapus kode lama, tempel seluruh kode ini.
 * 3. Jalankan fungsi setupSheets() satu kali untuk membuat semua tab otomatis.
 * 4. Klik Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 * 5. Salin Web App URL ke menu "Akun & Apps Script" di aplikasi SRT-DiHatiKu.
 */

const SHEET_SCHEMA = {
  AkunPengguna: ['id', 'username', 'passwordHash', 'namaLengkap', 'role', 'refId', 'aktif', 'createdAt'],
  Siswa: ['id', 'nis', 'nisn', 'nama', 'jenisKelamin', 'jenjang', 'kelasId', 'noHp', 'noHpOrtu', 'namaOrtu', 'alamat', 'kamarAsrama', 'waliAsuhIds', 'waliAsramaIds', 'qrCode', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  Guru: ['id', 'nip', 'nama', 'jenisKelamin', 'jenjang', 'mapelUtama', 'noHp', 'email', 'alamat', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  WaliAsuh: ['id', 'nipId', 'nama', 'jenisKelamin', 'jenjangBinaan', 'kelompokAsuh', 'noHp', 'email', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  WaliAsrama: ['id', 'nipId', 'nama', 'jenisKelamin', 'gedungAsrama', 'jenisAsrama', 'noHp', 'email', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  Tendik: ['id', 'nipId', 'nama', 'jenisKelamin', 'jabatan', 'unitKerja', 'noHp', 'email', 'photoUrl', 'photoZoom', 'photoOffsetX', 'photoOffsetY'],
  Kelas: ['id', 'namaKelas', 'jenjang', 'tingkat', 'ruang', 'waliKelasId'],
  MataPelajaran: ['id', 'kodeMapel', 'namaMapel', 'jenjang', 'tingkat', 'jumlahJP', 'kelompok'],
  JadwalPelajaran: ['id', 'hari', 'jamKe', 'waktuMulai', 'waktuSelesai', 'kelasId', 'mapelId', 'guruId', 'ruang'],
  PresensiQR: ['id', 'tanggal', 'jadwalId', 'siswaId', 'status', 'waktuScan', 'scannedByUserId', 'scannedByNama'],
  SesiScanJadwal: ['id', 'tanggal', 'jadwalId', 'sudahScan', 'waktuScanPertama', 'guruUserId', 'guruNama', 'totalSiswaScan'],
  StatusAsrama: ['id', 'siswaId', 'tanggal', 'status', 'tanggalMulai', 'tanggalSelesai', 'catatan', 'tindakLanjutWali', 'suratNamaFile', 'sudahKembali', 'tanggalKembaliAktual', 'updatedByUserId', 'updatedByNama', 'updatedAt'],
  DataHaid: ['id', 'siswaId', 'tanggalMulai', 'tanggalSelesai', 'status', 'catatan', 'updatedByUserId', 'updatedByNama', 'updatedAt']
};

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMA).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(SHEET_SCHEMA[name]);
      sh.getRange(1, 1, 1, SHEET_SCHEMA[name].length).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
}

function sha256Hex(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return raw.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function loginUser(username, password) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('AkunPengguna');
  if (!sh) return { ok: false, error: 'Tab AkunPengguna tidak ditemukan.' };
  const rows = sh.getDataRange().getValues();
  const headers = rows[0];
  const uIdx = headers.indexOf('username');
  const pIdx = headers.indexOf('passwordHash');
  const aIdx = headers.indexOf('aktif');
  const rIdx = headers.indexOf('role');
  const nIdx = headers.indexOf('namaLengkap');
  const hash = sha256Hex(password);

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[uIdx]).toLowerCase() === String(username).trim().toLowerCase()) {
      if (String(row[aIdx]).toLowerCase() === 'false') {
        return { ok: false, error: 'Akun dinonaktifkan.' };
      }
      if (String(row[pIdx]).toLowerCase() === hash.toLowerCase()) {
        return {
          ok: true,
          user: { username: row[uIdx], namaLengkap: row[nIdx], role: row[rIdx] }
        };
      }
      return { ok: false, error: 'Password tidak sesuai.' };
    }
  }
  return { ok: false, error: 'Username tidak ditemukan.' };
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || '{}');
    if (payload.action === 'login') {
      return jsonResponse(loginUser(payload.username, payload.password));
    }
    if (payload.action === 'syncAll' && payload.data) {
      setupSheets();
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      Object.keys(SHEET_SCHEMA).forEach(function (tab) {
        const items = payload.data[tab];
        if (!Array.isArray(items)) return;
        const sh = ss.getSheetByName(tab);
        const headers = SHEET_SCHEMA[tab];
        sh.clearContents();
        const rows = [headers].concat(items.map(function (item) {
          return headers.map(function (h) {
            const v = item[h];
            return Array.isArray(v) ? v.join(';') : (v === undefined || v === null ? '' : v);
          });
        }));
        sh.getRange(1, 1, rows.length, headers.length).setValues(rows);
        sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
        sh.setFrozenRows(1);
      });
      return jsonResponse({ ok: true, syncedAt: new Date().toISOString() });
    }
    return jsonResponse({ ok: false, error: 'Aksi tidak dikenal.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doGet() {
  return jsonResponse({ ok: true, app: 'SRT-DiHatiKu', school: 'SRT 2 Kota Lhokseumawe' });
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
