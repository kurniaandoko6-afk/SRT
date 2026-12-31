import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { apiFetch, isStaticFallbackMode } from '../api';
import type {
  AkunPengguna,
  AppSettings,
  BootstrapPayload,
  UserRole,
} from '../types';
import {
  PERMANENT_ADMIN_ID,
  PERMANENT_ADMIN_USERNAME,
} from '../utils/staticFallbackStore';
import { downloadCsv } from '../utils/whatsapp';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';

interface AkunSheetsPageProps {
  data: BootstrapPayload;
  onRefresh: () => void;
}

export function AkunSheetsPage({ data, onRefresh }: AkunSheetsPageProps) {
  const { askConfirm, notify } = useDialog();
  const [tab, setTab] = useState<'akun' | 'script'>('akun');
  const [scriptFile, setScriptFile] = useState<'code' | 'index'>('code');
  const [scriptFiles, setScriptFiles] = useState<{ codeGs: string; indexHtml: string } | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AkunPengguna | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [form, setForm] = useState({
    username: '',
    namaLengkap: '',
    role: 'Guru' as UserRole,
    password: '',
  });
  const [webhookUrl, setWebhookUrl] = useState(data.settings.appsScriptWebhookUrl || '');
  const [tahunAjaran, setTahunAjaran] = useState(data.settings.tahunAjaran || '2026/2027');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>(data.settings.semester || 'Genap');
  const [copied, setCopied] = useState<'code' | 'index' | null>(null);
  const [syncMsg, setSyncMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showResetPwd, setShowResetPwd] = useState(false);

  const staticMode = isStaticFallbackMode();

  const staffNameById = (refId?: string): string => {
    if (!refId) return '';
    const g = data.guru.find((x) => x.id === refId);
    if (g) return `Guru: ${g.nama}`;
    const wa = data.waliAsuh.find((x) => x.id === refId);
    if (wa) return `Wali Asuh: ${wa.nama}`;
    const wm = data.waliAsrama.find((x) => x.id === refId);
    if (wm) return `Wali Asrama: ${wm.nama}`;
    const td = data.tendik.find((x) => x.id === refId);
    if (td) return `Tendik: ${td.nama}`;
    return '';
  };

  const isPermanentAdmin = (a: AkunPengguna) =>
    a.id === PERMANENT_ADMIN_ID ||
    a.username.toLowerCase() === PERMANENT_ADMIN_USERNAME.toLowerCase();

  useEffect(() => {
    if (tab !== 'script' || scriptFiles) return;
    let active = true;
    setLoadingFiles(true);
    apiFetch<{ codeGs: string; indexHtml: string }>('/api/apps-script/files')
      .then((res) => {
        if (active) setScriptFiles(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat kode Apps Script.');
        }
      })
      .finally(() => {
        if (active) setLoadingFiles(false);
      });
    return () => {
      active = false;
    };
  }, [tab, scriptFiles]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanUser = form.username.trim().toLowerCase();
    if (cleanUser.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUser)) {
      setError('Username minimal 3 karakter (hanya huruf, angka, titik, garis bawah, atau strip, tanpa spasi).');
      return;
    }
    if (form.password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/akun', {
        method: 'POST',
        body: JSON.stringify({ ...form, username: cleanUser }),
      });
      setModalOpen(false);
      setForm({ username: '', namaLengkap: '', role: 'Guru', password: '' });
      setShowPwd(false);
      notify(`Akun "${cleanUser}" berhasil didaftarkan dan siap digunakan.`, 'ok');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPwd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPassword.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/api/akun/${resetTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({ password: resetPassword }),
      });
      notify(`Password untuk "${resetTarget.username}" berhasil diperbarui.`, 'ok');
      setResetTarget(null);
      setResetPassword('');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah password.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (a: AkunPengguna) => {
    if (isPermanentAdmin(a)) return;
    try {
      await apiFetch(`/api/akun/${a.id}`, {
        method: 'PUT',
        body: JSON.stringify({ aktif: !a.aktif }),
      });
      onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengubah status akun.', 'err');
    }
  };

  const handleChangeRole = async (a: AkunPengguna, role: UserRole) => {
    if (isPermanentAdmin(a)) return;
    try {
      await apiFetch(`/api/akun/${a.id}`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      });
      notify(`Peran "${a.username}" diubah menjadi ${role}.`, 'ok');
      onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengubah peran.', 'err');
    }
  };

  const handleExportAkun = () => {
    downloadCsv(
      'AkunPengguna_SHA256.csv',
      ['id', 'username', 'passwordHash', 'namaLengkap', 'role', 'refId', 'aktif', 'createdAt'],
      data.akun.map((a) => [
        a.id,
        a.username,
        a.passwordHash || '',
        a.namaLengkap,
        a.role,
        a.refId || '',
        a.aktif,
        a.createdAt,
      ])
    );
  };

  const handleCopyCode = async (kind: 'code' | 'index') => {
    const content = kind === 'code' ? scriptFiles?.codeGs || '' : scriptFiles?.indexHtml || '';
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleDownloadFile = (kind: 'code' | 'index') => {
    const content = kind === 'code' ? scriptFiles?.codeGs || '' : scriptFiles?.indexHtml || '';
    if (!content) return;
    const filename = kind === 'code' ? 'Code.gs' : 'Index.html';
    const mime = kind === 'code' ? 'text/plain;charset=utf-8' : 'text/html;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSyncMsg('');
    try {
      await apiFetch<AppSettings>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          tahunAjaran,
          semester,
          appsScriptWebhookUrl: webhookUrl,
        }),
      });
      setSyncMsg('Pengaturan berhasil disimpan.');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    }
  };

  const handleSyncSheets = async () => {
    setError('');
    setSyncMsg('');
    const cleanUrl = webhookUrl.trim();
    if (!cleanUrl) {
      setError('Masukkan URL Web App Google Apps Script (.../exec) terlebih dahulu.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ syncedAt: string; skippedPhotos?: number }>(
        '/api/apps-script/sync',
        {
          method: 'POST',
          body: JSON.stringify({ appsScriptWebhookUrl: cleanUrl }),
        }
      );
      const photoNote =
        res.skippedPhotos && res.skippedPhotos > 0
          ? ` (${res.skippedPhotos} foto besar dilewati karena batas 50.000 karakter per sel Google Sheets; foto tetap aman di perangkat).`
          : '';
      setSyncMsg(
        `Berhasil sinkron ke Google Sheets pada ${new Date(res.syncedAt).toLocaleString('id-ID')}.${photoNote}`
      );
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal sinkronisasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Akun Pengguna &amp; Integrasi Apps Script
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola username dan password (hash SHA-256 skema tab AkunPengguna). Akun{' '}
            <span className="font-mono font-semibold text-[#0B2545]">
              {PERMANENT_ADMIN_USERNAME}
            </span>{' '}
            aktif permanen sebagai Admin.
          </p>
        </div>
        {tab === 'akun' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportAkun}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor AkunPengguna CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Akun
            </button>
          </div>
        )}
      </div>

      {staticMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 leading-relaxed">
          <strong>Penting — Mode Hosting Statis (Vercel):</strong> Akun yang dibuat di sini hanya tersimpan di penyimpanan browser perangkat ini (<strong>tidak otomatis muncul di HP atau komputer pengguna lain</strong>). Agar semua pengguna bisa login lintas perangkat dengan username &amp; password yang Anda daftarkan, pasang <strong>Code.gs &amp; Index.html</strong> di <strong>Google Apps Script</strong> (tab sebelah) dan bagikan tautan Web App-nya.
        </div>
      )}

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('akun')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            tab === 'akun' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Tab AkunPengguna (SHA-256)
        </button>
        <button
          type="button"
          onClick={() => setTab('script')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
            tab === 'script' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          Apps Script (Code.gs &amp; Index.html)
        </button>
      </div>

      {tab === 'akun' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Username</th>
                  <th className="py-3 px-4 whitespace-nowrap">Nama Lengkap</th>
                  <th className="py-3 px-4 whitespace-nowrap">Peran</th>
                  <th className="py-3 px-4 whitespace-nowrap">Hash Password (SHA-256)</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {data.akun.map((a) => {
                  const permanent = isPermanentAdmin(a);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span>{a.username}</span>
                          {permanent && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-sans font-semibold bg-[#0B2545]/10 text-[#0B2545] rounded-full">
                              <ShieldCheck className="w-3 h-3 text-[#C99A2E]" />
                              Admin Permanen
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div>
                          <p className="text-slate-900">{a.namaLengkap}</p>
                          {a.refId && staffNameById(a.refId) && (
                            <p className="text-[11px] text-slate-500">{staffNameById(a.refId)}</p>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {permanent ? (
                          <span className="text-xs font-semibold text-[#0B2545]">Admin</span>
                        ) : (
                          <select
                            value={a.role}
                            onChange={(e) => handleChangeRole(a, e.target.value as UserRole)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
                          >
                            <option value="Admin">Admin</option>
                            <option value="Guru">Guru</option>
                            <option value="Wali Asuh">Wali Asuh</option>
                            <option value="Wali Asrama">Wali Asrama</option>
                            <option value="Tendik">Tendik</option>
                          </select>
                        )}
                      </td>
                      <td
                        className="py-3 px-4 font-mono text-[11px] text-slate-500 max-w-[220px] truncate"
                        title={a.passwordHash}
                      >
                        {a.passwordHash || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={permanent}
                          onClick={() => toggleActive(a)}
                          className={`text-xs font-semibold ${
                            permanent ? 'cursor-default text-emerald-700' : 'cursor-pointer'
                          } ${a.aktif ? 'text-emerald-700' : 'text-red-700'}`}
                        >
                          {a.aktif ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!permanent && (
                            <button
                              type="button"
                              title="Reset Password"
                              onClick={() => {
                                setError('');
                                setResetPassword('');
                                setResetTarget(a);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B2545] hover:bg-slate-100 cursor-pointer"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                          )}
                          {!permanent && a.id !== data.user.id && (
                            <button
                              type="button"
                              title="Hapus Akun"
                              onClick={async () => {
                                const ok = await askConfirm(`Hapus akun "${a.username}"?`, {
                                  title: 'Hapus Akun',
                                  confirmLabel: 'Hapus',
                                  danger: true,
                                });
                                if (!ok) return;
                                await apiFetch(`/api/akun/${a.id}`, { method: 'DELETE' });
                                notify(`Akun "${a.username}" berhasil dihapus.`, 'ok');
                                onRefresh();
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Webhook Settings */}
          <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Ajaran</label>
                <input
                  type="text"
                  value={tahunAjaran}
                  onChange={(e) => setTahunAjaran(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value as 'Ganjil' | 'Genap')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  URL Web App Google Apps Script (Opsional)
                </label>
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Gunakan link berakhiran <strong>/exec</strong> dengan pengaturan Deploy: <em>Execute as: Me</em> &amp; <em>Who has access: Anyone</em>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer"
              >
                Simpan Pengaturan
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSyncSheets}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${saving ? 'animate-spin' : ''}`} />
                Sinkron Semua Tab ke Google Sheets
              </button>
            </div>
            {syncMsg && <p className="text-xs text-emerald-700">{syncMsg}</p>}
            {error && <p className="text-xs text-red-700">{error}</p>}
          </form>

          {/* Panduan Pasang */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-slate-700 space-y-1.5">
            <p className="font-display font-bold text-[#0B2545] text-sm">
              Langkah Pasang di Google Apps Script
            </p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>Buka Google Sheets baru di <span className="font-mono">sheets.new</span>, lalu klik <strong>Ekstensi &gt; Apps Script</strong>.</li>
              <li>Salin seluruh isi tab <strong>Code.gs</strong> di bawah dan tempel menggantikan isi <span className="font-mono">Code.gs</span> di editor Apps Script.</li>
              <li>Klik tombol <strong>(+) &gt; HTML</strong> di panel <em>Files</em>, beri nama persis <span className="font-mono font-semibold">Index</span>, lalu tempel isi tab <strong>Index.html</strong>.</li>
              <li>Pilih fungsi <span className="font-mono font-semibold">setupSheets</span> di toolbar atas dan klik <strong>Run</strong> (izinkan akses Sheets &amp; Drive).</li>
              <li>Klik <strong>Deploy &gt; New deployment &gt; Web app</strong> (<em>Execute as: Me</em>, <em>Who has access: Anyone</em>).</li>
            </ol>
          </div>

          {/* Code.gs & Index.html Box */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setScriptFile('code')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    scriptFile === 'code' ? 'bg-white text-[#0B2545] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Code.gs
                </button>
                <button
                  type="button"
                  onClick={() => setScriptFile('index')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    scriptFile === 'index' ? 'bg-white text-[#0B2545] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Index.html
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingFiles || !scriptFiles}
                  onClick={() => handleDownloadFile(scriptFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh {scriptFile === 'code' ? 'Code.gs' : 'Index.html'}
                </button>
                <button
                  type="button"
                  disabled={loadingFiles || !scriptFiles}
                  onClick={() => handleCopyCode(scriptFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0B2545] text-white rounded-lg hover:bg-[#10325C] disabled:opacity-50 cursor-pointer"
                >
                  {copied === scriptFile ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied === scriptFile
                    ? 'Disalin'
                    : `Salin ${scriptFile === 'code' ? 'Code.gs' : 'Index.html'}`}
                </button>
              </div>
            </div>
            <pre className="p-4 text-[11px] font-mono bg-[#071930] text-sky-100 overflow-x-auto max-h-[460px] leading-relaxed">
              {loadingFiles
                ? 'Memuat berkas Apps Script...'
                : scriptFile === 'code'
                ? scriptFiles?.codeGs || 'Berkas Code.gs belum tersedia.'
                : scriptFiles?.indexHtml || 'Berkas Index.html belum tersedia.'}
            </pre>
          </div>
        </div>
      )}

      {/* Add Account Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Akun Pengguna Baru">
        <form onSubmit={handleCreateAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Username *</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) =>
                  setForm({ ...form, username: e.target.value.replace(/\s+/g, '').toLowerCase() })
                }
                placeholder="tanpa spasi, cth: budi.santoso"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Peran *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Admin">Admin</option>
                <option value="Guru">Guru</option>
                <option value="Wali Asuh">Wali Asuh</option>
                <option value="Wali Asrama">Wali Asrama</option>
                <option value="Tendik">Tendik</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.namaLengkap}
                onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password Awal (otomatis di-hash SHA-256) *
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Tampilkan password"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Akun'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.username || ''}`}
      >
        <form onSubmit={handleResetPwd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Password Baru (minimal 6 karakter, otomatis di-hash SHA-256) *
            </label>
            <div className="relative">
              <input
                type={showResetPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() => setShowResetPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Tampilkan password"
              >
                {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
