import { useState } from 'react';
import { Check, Copy, Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  AkunPengguna,
  AppSettings,
  BootstrapPayload,
  UserRole,
} from '../types';
import { APPS_SCRIPT_CODE_GS } from '../utils/appsScriptTemplate';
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
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    username: '',
    namaLengkap: '',
    role: 'Guru' as UserRole,
    password: '',
  });
  const [webhookUrl, setWebhookUrl] = useState(data.settings.appsScriptWebhookUrl || '');
  const [tahunAjaran, setTahunAjaran] = useState(data.settings.tahunAjaran || '2026/2027');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>(data.settings.semester || 'Genap');
  const [copied, setCopied] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiFetch('/api/akun', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      setForm({ username: '', namaLengkap: '', role: 'Guru', password: '' });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (a: AkunPengguna) => {
    await apiFetch(`/api/akun/${a.id}`, {
      method: 'PUT',
      body: JSON.stringify({ aktif: !a.aktif }),
    });
    onRefresh();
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

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(APPS_SCRIPT_CODE_GS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
    setSaving(true);
    try {
      const res = await apiFetch<{ syncedAt: string }>('/api/apps-script/sync', {
        method: 'POST',
      });
      setSyncMsg(`Berhasil sinkron ke Google Sheets pada ${new Date(res.syncedAt).toLocaleString('id-ID')}.`);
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
            Akun Pengguna & Integrasi Apps Script
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola kredensial SHA-256 (skema tab AkunPengguna), pembatasan peran menu, serta skrip Google Apps Script siap pakai.
          </p>
        </div>
        {tab === 'akun' && (
          <div className="flex items-center gap-2">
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
          Kode Apps Script (Code.gs) & Sinkron Sheets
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
                {data.akun.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {a.username}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{a.namaLengkap}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {a.role}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 max-w-[260px] truncate" title={a.passwordHash}>
                      {a.passwordHash || '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleActive(a)}
                        className={`text-xs font-semibold cursor-pointer ${
                          a.aktif ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {a.aktif ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {a.id !== data.user.id && (
                        <button
                          type="button"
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
                    </td>
                  </tr>
                ))}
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

          {/* Code.gs Box */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="font-display font-bold text-sm text-slate-900">
                  Kode Google Apps Script (Code.gs)
                </h2>
                <p className="text-xs text-slate-500">
                  Sudah mencakup pembuatan otomatis 13 tab Google Sheets & fungsi login SHA-256 tab AkunPengguna.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Disalin' : 'Salin Code.gs'}
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono bg-[#071930] text-sky-100 overflow-x-auto max-h-[420px] leading-relaxed">
              {APPS_SCRIPT_CODE_GS}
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
                onChange={(e) => setForm({ ...form, username: e.target.value })}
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
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimal 6 karakter"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</div>}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs border border-slate-300 rounded-lg cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg cursor-pointer">
              Simpan Akun
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
